package com.isolative.hrms.designation;

import com.isolative.hrms.audit.AuditLogService;
import com.isolative.hrms.common.exception.BusinessRuleException;
import com.isolative.hrms.common.exception.ResourceNotFoundException;
import com.isolative.hrms.common.response.ApiResponse;
import com.isolative.hrms.department.Department;
import com.isolative.hrms.department.DepartmentRepository;
import com.isolative.hrms.security.CurrentUser;
import jakarta.validation.Valid;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotBlank;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.bind.annotation.*;

import java.util.List;

@RestController
@RequestMapping("/api/designations")
public class DesignationController {
    private final DesignationRepository designationRepository;
    private final DepartmentRepository departmentRepository;
    private final AuditLogService auditLogService;
    private final CurrentUser currentUser;

    public DesignationController(DesignationRepository designationRepository,
                                 DepartmentRepository departmentRepository,
                                 AuditLogService auditLogService,
                                 CurrentUser currentUser) {
        this.designationRepository = designationRepository;
        this.departmentRepository = departmentRepository;
        this.auditLogService = auditLogService;
        this.currentUser = currentUser;
    }

    public record DesignationDto(
            Long id, String code, String title, int levelRank,
            Long departmentId, String departmentName, String description, boolean active
    ) {}

    public record DesignationRequest(
            @NotBlank String code,
            @NotBlank String title,
            @Min(1) int levelRank,
            Long departmentId,
            String description
    ) {}

    @GetMapping
    @Transactional(readOnly = true)
    public ApiResponse<List<DesignationDto>> list() {
        return ApiResponse.ok(designationRepository.findAllByOrderByLevelRankAscTitleAsc().stream()
                .map(this::toDto).toList());
    }

    @PostMapping
    @PreAuthorize("hasAnyRole('SUPER_ADMIN','HR_MANAGER')")
    @Transactional
    public ApiResponse<DesignationDto> create(@Valid @RequestBody DesignationRequest req) {
        String code = req.code().trim().toUpperCase();
        if (designationRepository.existsByCode(code)) {
            throw new BusinessRuleException("Designation code already exists: " + code);
        }
        Department dept = req.departmentId() == null ? null :
                departmentRepository.findById(req.departmentId())
                        .orElseThrow(() -> new ResourceNotFoundException("Department not found"));
        Designation d = new Designation();
        d.setCode(code);
        d.setTitle(req.title().trim());
        d.setLevelRank(req.levelRank());
        d.setDepartment(dept);
        d.setDescription(req.description());
        Designation saved = designationRepository.save(d);

        var actor = currentUser.get();
        auditLogService.record(actor.getId(), actor.getUsername(), "DESIGNATION_CREATED",
                "DESIGNATION", String.valueOf(saved.getId()), "Created designation " + saved.getTitle());
        return ApiResponse.ok("Designation created", toDto(saved));
    }

    @PutMapping("/{id}")
    @PreAuthorize("hasAnyRole('SUPER_ADMIN','HR_MANAGER')")
    @Transactional
    public ApiResponse<DesignationDto> update(@PathVariable Long id, @Valid @RequestBody DesignationRequest req) {
        Designation d = designationRepository.findById(id)
                .orElseThrow(() -> new ResourceNotFoundException("Designation not found"));
        Department dept = req.departmentId() == null ? null :
                departmentRepository.findById(req.departmentId())
                        .orElseThrow(() -> new ResourceNotFoundException("Department not found"));
        d.setCode(req.code().trim().toUpperCase());
        d.setTitle(req.title().trim());
        d.setLevelRank(req.levelRank());
        d.setDepartment(dept);
        d.setDescription(req.description());
        Designation saved = designationRepository.save(d);

        var actor = currentUser.get();
        auditLogService.record(actor.getId(), actor.getUsername(), "DESIGNATION_UPDATED",
                "DESIGNATION", String.valueOf(saved.getId()), "Updated designation " + saved.getTitle());
        return ApiResponse.ok("Designation updated", toDto(saved));
    }

    @PutMapping("/{id}/status")
    @PreAuthorize("hasAnyRole('SUPER_ADMIN','HR_MANAGER')")
    @Transactional
    public ApiResponse<DesignationDto> updateStatus(@PathVariable Long id, @RequestParam boolean active) {
        Designation d = designationRepository.findById(id)
                .orElseThrow(() -> new ResourceNotFoundException("Designation not found"));
        d.setActive(active);
        return ApiResponse.ok("Designation status updated", toDto(designationRepository.save(d)));
    }

    private DesignationDto toDto(Designation d) {
        return new DesignationDto(
                d.getId(), d.getCode(), d.getTitle(), d.getLevelRank(),
                d.getDepartment() != null ? d.getDepartment().getId() : null,
                d.getDepartment() != null ? d.getDepartment().getName() : null,
                d.getDescription(), d.isActive()
        );
    }
}
