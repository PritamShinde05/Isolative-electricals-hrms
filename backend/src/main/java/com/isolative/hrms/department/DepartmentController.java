package com.isolative.hrms.department;

import com.isolative.hrms.audit.AuditLogService;
import com.isolative.hrms.common.exception.BusinessRuleException;
import com.isolative.hrms.common.exception.ResourceNotFoundException;
import com.isolative.hrms.common.response.ApiResponse;
import com.isolative.hrms.employee.EmployeeRepository;
import com.isolative.hrms.security.CurrentUser;
import jakarta.validation.Valid;
import jakarta.validation.constraints.NotBlank;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.bind.annotation.*;

import java.util.List;

@RestController
@RequestMapping("/api/departments")
public class DepartmentController {
    private final DepartmentRepository departmentRepository;
    private final EmployeeRepository employeeRepository;
    private final AuditLogService auditLogService;
    private final CurrentUser currentUser;

    public DepartmentController(DepartmentRepository departmentRepository,
                                EmployeeRepository employeeRepository,
                                AuditLogService auditLogService,
                                CurrentUser currentUser) {
        this.departmentRepository = departmentRepository;
        this.employeeRepository = employeeRepository;
        this.auditLogService = auditLogService;
        this.currentUser = currentUser;
    }

    public record DepartmentDto(
            Long id, String code, String name, String description,
            Long headEmployeeId, String headEmployeeName, boolean active, long activeEmployeeCount
    ) {}

    public record DepartmentRequest(
            @NotBlank String code,
            @NotBlank String name,
            String description,
            Long headEmployeeId
    ) {}

    @GetMapping
    @Transactional(readOnly = true)
    public ApiResponse<List<DepartmentDto>> list() {
        List<DepartmentDto> dtos = departmentRepository.findAllByOrderByNameAsc().stream()
                .map(this::toDto)
                .toList();
        return ApiResponse.ok(dtos);
    }

    @PostMapping
    @PreAuthorize("hasAnyRole('SUPER_ADMIN','HR_MANAGER')")
    @Transactional
    public ApiResponse<DepartmentDto> create(@Valid @RequestBody DepartmentRequest req) {
        String code = req.code().trim().toUpperCase();
        String name = req.name().trim();
        if (departmentRepository.existsByCode(code)) {
            throw new BusinessRuleException("Department code already exists: " + code);
        }
        if (departmentRepository.existsByName(name)) {
            throw new BusinessRuleException("Department name already exists: " + name);
        }
        Department dept = new Department();
        dept.setCode(code);
        dept.setName(name);
        dept.setDescription(req.description());
        dept.setHeadEmployeeId(req.headEmployeeId());
        dept.setActive(true);
        Department saved = departmentRepository.save(dept);

        var actor = currentUser.get();
        auditLogService.record(actor.getId(), actor.getUsername(), "DEPARTMENT_CREATED",
                "DEPARTMENT", String.valueOf(saved.getId()), "Created department " + saved.getName());
        return ApiResponse.ok("Department created", toDto(saved));
    }

    @PutMapping("/{id}")
    @PreAuthorize("hasAnyRole('SUPER_ADMIN','HR_MANAGER')")
    @Transactional
    public ApiResponse<DepartmentDto> update(@PathVariable Long id, @Valid @RequestBody DepartmentRequest req) {
        Department dept = departmentRepository.findById(id)
                .orElseThrow(() -> new ResourceNotFoundException("Department not found"));
        dept.setCode(req.code().trim().toUpperCase());
        dept.setName(req.name().trim());
        dept.setDescription(req.description());
        dept.setHeadEmployeeId(req.headEmployeeId());
        Department saved = departmentRepository.save(dept);

        var actor = currentUser.get();
        auditLogService.record(actor.getId(), actor.getUsername(), "DEPARTMENT_UPDATED",
                "DEPARTMENT", String.valueOf(saved.getId()), "Updated department " + saved.getName());
        return ApiResponse.ok("Department updated", toDto(saved));
    }

    @PutMapping("/{id}/status")
    @PreAuthorize("hasAnyRole('SUPER_ADMIN','HR_MANAGER')")
    @Transactional
    public ApiResponse<DepartmentDto> updateStatus(@PathVariable Long id, @RequestParam boolean active) {
        Department dept = departmentRepository.findById(id)
                .orElseThrow(() -> new ResourceNotFoundException("Department not found"));
        dept.setActive(active);
        Department saved = departmentRepository.save(dept);

        var actor = currentUser.get();
        auditLogService.record(actor.getId(), actor.getUsername(), active ? "DEPARTMENT_ACTIVATED" : "DEPARTMENT_DEACTIVATED",
                "DEPARTMENT", String.valueOf(saved.getId()), "Set active=" + active);
        return ApiResponse.ok("Department status updated", toDto(saved));
    }

    private DepartmentDto toDto(Department d) {
        String headName = d.getHeadEmployeeId() == null ? null :
                employeeRepository.findById(d.getHeadEmployeeId()).map(e -> e.getFullName()).orElse(null);
        long count = employeeRepository.countByDepartmentIdAndActiveTrue(d.getId());
        return new DepartmentDto(d.getId(), d.getCode(), d.getName(), d.getDescription(),
                d.getHeadEmployeeId(), headName, d.isActive(), count);
    }
}
