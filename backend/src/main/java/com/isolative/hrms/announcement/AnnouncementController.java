package com.isolative.hrms.announcement;

import com.isolative.hrms.common.exception.BusinessRuleException;
import com.isolative.hrms.common.exception.ResourceNotFoundException;
import com.isolative.hrms.common.response.ApiResponse;
import com.isolative.hrms.department.DepartmentRepository;
import com.isolative.hrms.employee.Employee;
import com.isolative.hrms.employee.EmployeeRepository;
import com.isolative.hrms.security.CurrentUser;
import jakarta.validation.Valid;
import jakarta.validation.constraints.NotBlank;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.bind.annotation.*;

import java.time.Instant;
import java.util.List;

@RestController
@RequestMapping("/api")
public class AnnouncementController {
    private final AnnouncementRepositories.AnnouncementRepository annRepo;
    private final AnnouncementRepositories.HrRequestRepository hrRequestRepo;
    private final DepartmentRepository departmentRepo;
    private final EmployeeRepository employeeRepo;
    private final CurrentUser currentUser;

    public AnnouncementController(AnnouncementRepositories.AnnouncementRepository annRepo,
                                  AnnouncementRepositories.HrRequestRepository hrRequestRepo,
                                  DepartmentRepository departmentRepo,
                                  EmployeeRepository employeeRepo,
                                  CurrentUser currentUser) {
        this.annRepo = annRepo;
        this.hrRequestRepo = hrRequestRepo;
        this.departmentRepo = departmentRepo;
        this.employeeRepo = employeeRepo;
        this.currentUser = currentUser;
    }

    public record AnnouncementRequest(@NotBlank String title, @NotBlank String content, String targetRole, Long targetDepartmentId, boolean publishNow) {}
    public record AnnouncementDto(Long id, String title, String content, String targetRole, Long targetDepartmentId,
                                  String targetDepartmentName, boolean published, Instant publishedAt, Instant createdAt) {}

    public record HrReqInput(@NotBlank String category, @NotBlank String subject, @NotBlank String description) {}
    public record HrReqResolve(@NotBlank String status, @NotBlank String resolutionNotes) {}
    public record HrReqDto(Long id, Long employeeId, String employeeCode, String employeeName,
                           String category, String subject, String description, String status, String resolutionNotes, Instant createdAt) {}

    @GetMapping("/announcements")
    @Transactional(readOnly = true)
    public ApiResponse<List<AnnouncementDto>> listAnnouncements() {
        var roles = currentUser.get().getRoleCodes();
        Employee emp = employeeRepo.findByUserId(currentUser.get().getId()).orElse(null);
        boolean isAdminOrHr = currentUser.hasAnyRole("SUPER_ADMIN", "HR_MANAGER");
        List<Announcement> list = isAdminOrHr ? annRepo.findAllByOrderByCreatedAtDesc() : annRepo.findByPublishedTrueOrderByPublishedAtDesc();

        return ApiResponse.ok(list.stream()
                .filter(a -> isAdminOrHr || a.getTargetRole() == null || a.getTargetRole().isBlank() || roles.contains(a.getTargetRole()))
                .filter(a -> isAdminOrHr || a.getTargetDepartment() == null || (emp != null && emp.getDepartment() != null && emp.getDepartment().getId().equals(a.getTargetDepartment().getId())))
                .map(this::toDto)
                .toList());
    }

    @PostMapping("/announcements")
    @PreAuthorize("hasAnyRole('SUPER_ADMIN','HR_MANAGER')")
    @Transactional
    public ApiResponse<AnnouncementDto> create(@Valid @RequestBody AnnouncementRequest req) {
        Announcement a = new Announcement();
        a.setTitle(req.title().trim());
        a.setContent(req.content().trim());
        a.setTargetRole(req.targetRole() != null && !req.targetRole().isBlank() ? req.targetRole().trim().toUpperCase() : null);
        if (req.targetDepartmentId() != null) {
            a.setTargetDepartment(departmentRepo.findById(req.targetDepartmentId())
                    .orElseThrow(() -> new ResourceNotFoundException("Department not found")));
        }
        a.setPublished(req.publishNow());
        a.setPublishedAt(req.publishNow() ? Instant.now() : null);
        a.setCreatedByUserId(currentUser.get().getId());
        return ApiResponse.ok("Announcement saved", toDto(annRepo.save(a)));
    }

    @PutMapping("/announcements/{id}/publish")
    @PreAuthorize("hasAnyRole('SUPER_ADMIN','HR_MANAGER')")
    @Transactional
    public ApiResponse<AnnouncementDto> togglePublish(@PathVariable Long id, @RequestParam boolean published) {
        Announcement a = annRepo.findById(id).orElseThrow(() -> new ResourceNotFoundException("Announcement not found"));
        a.setPublished(published);
        a.setPublishedAt(published ? Instant.now() : null);
        return ApiResponse.ok("Announcement visibility updated", toDto(annRepo.save(a)));
    }

    @GetMapping("/hr-requests/my")
    @Transactional(readOnly = true)
    public ApiResponse<List<HrReqDto>> myHrRequests() {
        var emp = employeeRepo.findByUserId(currentUser.get().getId()).orElse(null);
        if (emp == null) return ApiResponse.ok(List.of());
        return ApiResponse.ok(hrRequestRepo.findByEmployeeIdOrderByCreatedAtDesc(emp.getId()).stream().map(this::toHrDto).toList());
    }

    @GetMapping("/hr-requests")
    @PreAuthorize("hasAnyRole('SUPER_ADMIN','HR_MANAGER')")
    @Transactional(readOnly = true)
    public ApiResponse<List<HrReqDto>> allHrRequests() {
        return ApiResponse.ok(hrRequestRepo.findAllByOrderByCreatedAtDesc().stream().map(this::toHrDto).toList());
    }

    @PostMapping("/hr-requests")
    @Transactional
    public ApiResponse<HrReqDto> submitHrRequest(@Valid @RequestBody HrReqInput req) {
        Employee emp = employeeRepo.findByUserId(currentUser.get().getId())
                .orElseThrow(() -> new BusinessRuleException("No employee record linked to your account."));
        HrRequest hr = new HrRequest();
        hr.setEmployee(emp);
        hr.setCategory(req.category().trim().toUpperCase());
        hr.setSubject(req.subject().trim());
        hr.setDescription(req.description().trim());
        hr.setStatus("OPEN");
        return ApiResponse.ok("HR request submitted", toHrDto(hrRequestRepo.save(hr)));
    }

    @PutMapping("/hr-requests/{id}/resolve")
    @PreAuthorize("hasAnyRole('SUPER_ADMIN','HR_MANAGER')")
    @Transactional
    public ApiResponse<HrReqDto> resolveHrRequest(@PathVariable Long id, @Valid @RequestBody HrReqResolve req) {
        HrRequest hr = hrRequestRepo.findById(id).orElseThrow(() -> new ResourceNotFoundException("HR request not found"));
        hr.setStatus(req.status().trim().toUpperCase());
        hr.setResolutionNotes(req.resolutionNotes().trim());
        hr.setHandledByUserId(currentUser.get().getId());
        return ApiResponse.ok("HR request updated", toHrDto(hrRequestRepo.save(hr)));
    }

    private AnnouncementDto toDto(Announcement a) {
        return new AnnouncementDto(
                a.getId(), a.getTitle(), a.getContent(), a.getTargetRole(),
                a.getTargetDepartment() != null ? a.getTargetDepartment().getId() : null,
                a.getTargetDepartment() != null ? a.getTargetDepartment().getName() : null,
                a.isPublished(), a.getPublishedAt(), a.getCreatedAt()
        );
    }

    private HrReqDto toHrDto(HrRequest h) {
        return new HrReqDto(h.getId(), h.getEmployee().getId(), h.getEmployee().getEmployeeCode(),
                h.getEmployee().getFullName(), h.getCategory(), h.getSubject(), h.getDescription(),
                h.getStatus(), h.getResolutionNotes(), h.getCreatedAt());
    }
}
