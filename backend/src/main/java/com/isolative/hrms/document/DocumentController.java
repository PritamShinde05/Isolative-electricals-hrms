package com.isolative.hrms.document;

import com.isolative.hrms.audit.AuditLogService;
import com.isolative.hrms.common.exception.ResourceNotFoundException;
import com.isolative.hrms.common.response.ApiResponse;
import com.isolative.hrms.employee.Employee;
import com.isolative.hrms.employee.EmployeeRepository;
import com.isolative.hrms.security.CurrentUser;
import org.springframework.core.io.Resource;
import org.springframework.http.HttpHeaders;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.AccessDeniedException;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.multipart.MultipartFile;

import java.time.Instant;
import java.util.ArrayList;
import java.util.List;
import java.util.Objects;

@RestController
@RequestMapping("/api/documents")
public class DocumentController {
    private final DocumentRepositories.CategoryRepository categoryRepo;
    private final DocumentRepositories.DocumentRepository docRepo;
    private final EmployeeRepository employeeRepo;
    private final FileVaultService fileVaultService;
    private final AuditLogService auditLogService;
    private final CurrentUser currentUser;

    public DocumentController(DocumentRepositories.CategoryRepository categoryRepo,
                              DocumentRepositories.DocumentRepository docRepo,
                              EmployeeRepository employeeRepo,
                              FileVaultService fileVaultService,
                              AuditLogService auditLogService,
                              CurrentUser currentUser) {
        this.categoryRepo = categoryRepo;
        this.docRepo = docRepo;
        this.employeeRepo = employeeRepo;
        this.fileVaultService = fileVaultService;
        this.auditLogService = auditLogService;
        this.currentUser = currentUser;
    }

    public record DocumentDto(
            Long id, Long categoryId, String categoryName, Long employeeId, String employeeCode,
            String employeeName, String title, String originalFilename, String contentType,
            long fileSizeBytes, String visibilityScope, Instant createdAt
    ) {}

    @GetMapping("/categories")
    @Transactional(readOnly = true)
    public ApiResponse<List<DocumentCategory>> categories() {
        return ApiResponse.ok(categoryRepo.findAllByOrderByNameAsc());
    }

    @GetMapping
    @Transactional(readOnly = true)
    public ApiResponse<List<DocumentDto>> list(@RequestParam(required = false) String q,
                                               @RequestParam(required = false) Long categoryId) {
        List<Document> docs;
        if (currentUser.hasAnyRole("SUPER_ADMIN", "HR_MANAGER")) {
            docs = docRepo.findByActiveTrueOrderByCreatedAtDesc();
        } else {
            List<Document> merged = new ArrayList<>(docRepo.findByVisibilityScopeAndActiveTrueOrderByCreatedAtDesc("COMPANY_WIDE"));
            employeeRepo.findByUserId(currentUser.get().getId()).ifPresent(emp ->
                    merged.addAll(docRepo.findByEmployeeIdAndActiveTrueOrderByCreatedAtDesc(emp.getId())));
            docs = merged.stream().distinct().toList();
        }

        return ApiResponse.ok(docs.stream()
                .filter(d -> categoryId == null || d.getCategory().getId().equals(categoryId))
                .filter(d -> q == null || q.isBlank() || d.getTitle().toLowerCase().contains(q.trim().toLowerCase())
                        || d.getOriginalFilename().toLowerCase().contains(q.trim().toLowerCase()))
                .map(this::toDto)
                .toList());
    }

    @PostMapping("/upload")
    @PreAuthorize("hasAnyRole('SUPER_ADMIN','HR_MANAGER','RECRUITER')")
    @Transactional
    public ApiResponse<DocumentDto> upload(
            @RequestParam("file") MultipartFile file,
            @RequestParam Long categoryId,
            @RequestParam(required = false) Long employeeId,
            @RequestParam String title,
            @RequestParam(defaultValue = "PRIVATE") String visibilityScope
    ) {
        DocumentCategory cat = categoryRepo.findById(categoryId)
                .orElseThrow(() -> new ResourceNotFoundException("Document category not found"));
        Employee emp = employeeId != null ? employeeRepo.findById(employeeId)
                .orElseThrow(() -> new ResourceNotFoundException("Employee not found")) : null;

        var stored = fileVaultService.store(file, "documents");
        Document doc = new Document();
        doc.setCategory(cat);
        doc.setEmployee(emp);
        doc.setTitle(title.trim());
        doc.setOriginalFilename(stored.originalName());
        doc.setStoredFilename(stored.storedName());
        doc.setStorageRelativePath(stored.relativePath());
        doc.setContentType(stored.contentType());
        doc.setFileSizeBytes(stored.sizeBytes());
        doc.setVisibilityScope(visibilityScope.trim().toUpperCase());
        doc.setUploadedByUserId(currentUser.get().getId());

        Document saved = docRepo.save(doc);
        auditLogService.record(currentUser.get().getId(), currentUser.get().getUsername(),
                "DOCUMENT_UPLOADED", "DOCUMENT", String.valueOf(saved.getId()),
                "Uploaded document " + saved.getTitle() + " (" + saved.getVisibilityScope() + ")");
        return ApiResponse.ok("Document uploaded securely", toDto(saved));
    }

    @GetMapping("/{id}/download")
    @Transactional(readOnly = true)
    public ResponseEntity<Resource> download(@PathVariable Long id) {
        Document doc = docRepo.findById(id).orElseThrow(() -> new ResourceNotFoundException("Document not found"));
        if (!doc.isActive()) throw new ResourceNotFoundException("Document has been removed.");
        enforceDocumentAccess(doc);

        Resource resource = fileVaultService.loadAsResource(doc.getStorageRelativePath());
        return ResponseEntity.ok()
                .header(HttpHeaders.CONTENT_DISPOSITION, "attachment; filename=\"" + doc.getOriginalFilename() + "\"")
                .contentType(MediaType.parseMediaType(doc.getContentType()))
                .body(resource);
    }

    @DeleteMapping("/{id}")
    @PreAuthorize("hasAnyRole('SUPER_ADMIN','HR_MANAGER')")
    @Transactional
    public ApiResponse<Void> delete(@PathVariable Long id) {
        Document doc = docRepo.findById(id).orElseThrow(() -> new ResourceNotFoundException("Document not found"));
        doc.setActive(false);
        docRepo.save(doc);
        auditLogService.record(currentUser.get().getId(), currentUser.get().getUsername(),
                "DOCUMENT_DELETED", "DOCUMENT", String.valueOf(doc.getId()), "Deactivated document " + doc.getTitle());
        return ApiResponse.ok("Document removed", null);
    }

    private void enforceDocumentAccess(Document doc) {
        if (currentUser.hasAnyRole("SUPER_ADMIN", "HR_MANAGER")) return;
        if ("COMPANY_WIDE".equals(doc.getVisibilityScope())) return;
        if ("PRIVATE".equals(doc.getVisibilityScope()) && doc.getEmployee() != null && doc.getEmployee().getUser() != null
                && Objects.equals(doc.getEmployee().getUser().getId(), currentUser.get().getId())) {
            return;
        }
        throw new AccessDeniedException("You are not authorized to download this confidential document.");
    }

    private DocumentDto toDto(Document d) {
        return new DocumentDto(
                d.getId(), d.getCategory().getId(), d.getCategory().getName(),
                d.getEmployee() != null ? d.getEmployee().getId() : null,
                d.getEmployee() != null ? d.getEmployee().getEmployeeCode() : null,
                d.getEmployee() != null ? d.getEmployee().getFullName() : null,
                d.getTitle(), d.getOriginalFilename(), d.getContentType(), d.getFileSizeBytes(),
                d.getVisibilityScope(), d.getCreatedAt()
        );
    }
}
