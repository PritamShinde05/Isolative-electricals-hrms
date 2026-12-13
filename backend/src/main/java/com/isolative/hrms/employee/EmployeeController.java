package com.isolative.hrms.employee;

import com.isolative.hrms.common.response.ApiResponse;
import com.isolative.hrms.common.response.PageResponse;
import jakarta.validation.Valid;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.multipart.MultipartFile;

@RestController
@RequestMapping("/api/employees")
public class EmployeeController {
    private final EmployeeService employeeService;

    public EmployeeController(EmployeeService employeeService) {
        this.employeeService = employeeService;
    }

    @GetMapping
    @PreAuthorize("hasAnyRole('SUPER_ADMIN','HR_MANAGER','DEPARTMENT_MANAGER','FINANCE_OFFICER')")
    public ApiResponse<PageResponse<EmployeeDtos.EmployeeSummaryDto>> list(
            @RequestParam(required = false) Long departmentId,
            @RequestParam(required = false) String status,
            @RequestParam(defaultValue = "false") boolean activeOnly,
            @RequestParam(required = false) String q,
            @RequestParam(defaultValue = "0") int page,
            @RequestParam(defaultValue = "20") int size,
            @RequestParam(defaultValue = "fullName") String sortBy,
            @RequestParam(defaultValue = "asc") String sortDir
    ) {
        return ApiResponse.ok(employeeService.listEmployees(departmentId, status, activeOnly, q, page, size, sortBy, sortDir));
    }

    @GetMapping("/me")
    public ApiResponse<EmployeeDtos.EmployeeDetailDto> me() {
        return ApiResponse.ok(employeeService.getMyProfile());
    }

    @PutMapping("/me")
    public ApiResponse<EmployeeDtos.EmployeeDetailDto> updateMe(@Valid @RequestBody EmployeeDtos.SelfUpdateProfileRequest req) {
        return ApiResponse.ok("Profile updated", employeeService.updateMyProfile(req));
    }

    @GetMapping("/{id}")
    @PreAuthorize("hasAnyRole('SUPER_ADMIN','HR_MANAGER','DEPARTMENT_MANAGER','FINANCE_OFFICER','EMPLOYEE')")
    public ApiResponse<EmployeeDtos.EmployeeDetailDto> get(@PathVariable Long id) {
        return ApiResponse.ok(employeeService.getEmployee(id));
    }

    @PostMapping
    @PreAuthorize("hasAnyRole('SUPER_ADMIN','HR_MANAGER')")
    public ApiResponse<EmployeeDtos.EmployeeDetailDto> create(@Valid @RequestBody EmployeeDtos.CreateEmployeeRequest req) {
        return ApiResponse.ok("Employee created", employeeService.createEmployee(req));
    }

    @PutMapping("/{id}")
    @PreAuthorize("hasAnyRole('SUPER_ADMIN','HR_MANAGER')")
    public ApiResponse<EmployeeDtos.EmployeeDetailDto> update(@PathVariable Long id,
                                                              @Valid @RequestBody EmployeeDtos.UpdateEmployeeRequest req) {
        return ApiResponse.ok("Employee updated", employeeService.updateEmployee(id, req));
    }

    @PostMapping("/{id}/promote-transfer")
    @PreAuthorize("hasAnyRole('SUPER_ADMIN','HR_MANAGER')")
    public ApiResponse<EmployeeDtos.EmployeeDetailDto> promoteTransfer(@PathVariable Long id,
                                                                       @Valid @RequestBody EmployeeDtos.PromoteTransferRequest req) {
        return ApiResponse.ok("Employee lifecycle updated", employeeService.promoteOrTransfer(id, req));
    }

    @DeleteMapping("/{id}")
    @PreAuthorize("hasAnyRole('SUPER_ADMIN','HR_MANAGER')")
    public ApiResponse<Void> deactivate(@PathVariable Long id,
                                          @RequestParam(defaultValue = "Administrative deactivation") String reason) {
        employeeService.deactivateEmployee(id, reason);
        return ApiResponse.ok("Employee deactivated", null);
    }

    @PostMapping("/{id}/contacts")
    public ApiResponse<EmployeeDtos.ContactDto> addContact(@PathVariable Long id,
                                                           @Valid @RequestBody EmployeeDtos.ContactRequest req) {
        return ApiResponse.ok("Contact saved", employeeService.addContact(id, req));
    }

    @PostMapping("/{id}/education")
    @PreAuthorize("hasAnyRole('SUPER_ADMIN','HR_MANAGER')")
    public ApiResponse<EmployeeDtos.EducationDto> addEducation(@PathVariable Long id,
                                                               @Valid @RequestBody EmployeeDtos.EducationRequest req) {
        return ApiResponse.ok("Education added", employeeService.addEducation(id, req));
    }

    @PostMapping("/{id}/experience")
    @PreAuthorize("hasAnyRole('SUPER_ADMIN','HR_MANAGER')")
    public ApiResponse<EmployeeDtos.ExperienceDto> addExperience(@PathVariable Long id,
                                                                 @Valid @RequestBody EmployeeDtos.ExperienceRequest req) {
        return ApiResponse.ok("Experience added", employeeService.addExperience(id, req));
    }

    @PostMapping("/import")
    @PreAuthorize("hasAnyRole('SUPER_ADMIN','HR_MANAGER')")
    public ApiResponse<EmployeeDtos.CsvImportResult> importCsv(@RequestParam("file") MultipartFile file) {
        return ApiResponse.ok("CSV import processed", employeeService.importCsv(file));
    }
}
