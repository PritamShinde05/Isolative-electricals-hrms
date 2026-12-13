package com.isolative.hrms.leave;

import com.isolative.hrms.common.exception.BusinessRuleException;
import com.isolative.hrms.common.exception.ResourceNotFoundException;
import com.isolative.hrms.common.response.ApiResponse;
import com.isolative.hrms.employee.EmployeeRepository;
import com.isolative.hrms.security.CurrentUser;
import jakarta.validation.Valid;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.bind.annotation.*;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.time.Year;
import java.util.List;

@RestController
@RequestMapping("/api/leaves")
public class LeaveController {
    private final LeaveService leaveService;
    private final LeaveRepositories.LeaveTypeRepository typeRepo;
    private final LeaveRepositories.LeavePolicyRepository policyRepo;
    private final LeaveRepositories.LeaveBalanceRepository balanceRepo;
    private final LeaveRepositories.LeaveRequestRepository requestRepo;
    private final EmployeeRepository employeeRepo;
    private final CurrentUser currentUser;

    public LeaveController(LeaveService leaveService,
                           LeaveRepositories.LeaveTypeRepository typeRepo,
                           LeaveRepositories.LeavePolicyRepository policyRepo,
                           LeaveRepositories.LeaveBalanceRepository balanceRepo,
                           LeaveRepositories.LeaveRequestRepository requestRepo,
                           EmployeeRepository employeeRepo,
                           CurrentUser currentUser) {
        this.leaveService = leaveService;
        this.typeRepo = typeRepo;
        this.policyRepo = policyRepo;
        this.balanceRepo = balanceRepo;
        this.requestRepo = requestRepo;
        this.employeeRepo = employeeRepo;
        this.currentUser = currentUser;
    }

    public record LeaveTypeRequest(
            @NotBlank String code, @NotBlank String name, boolean paid, boolean allowHalfDay,
            boolean requiresDocument, @NotNull BigDecimal defaultAnnualQuota,
            boolean carryForwardAllowed, BigDecimal maxCarryForward
    ) {}

    public record LeavePolicyRequest(
            @NotBlank String name, @NotNull Long leaveTypeId, String employeeCategory,
            @NotNull BigDecimal annualEntitlement, String accrualFrequency,
            boolean requireManagerApproval, boolean requireHrApproval, int minNoticeDays
    ) {}

    public record AllocateRequest(@NotNull Long employeeId, @NotNull Long leaveTypeId, @NotNull Integer year, @NotNull BigDecimal days) {}

    public record ApplyLeaveRequest(
            @NotNull Long leaveTypeId, @NotNull LocalDate startDate, @NotNull LocalDate endDate,
            boolean partialDay, String halfDaySession, @NotBlank String reason
    ) {}

    public record DecisionRequest(String comments) {}

    public record LeaveRequestDto(
            Long id, Long employeeId, String employeeCode, String employeeName, String departmentName,
            Long leaveTypeId, String leaveTypeCode, String leaveTypeName,
            LocalDate startDate, LocalDate endDate, boolean partialDay, String halfDaySession,
            BigDecimal totalDays, String reason, String status, String currentApproverRole
    ) {}

    public record LeaveBalanceDto(
            Long id, Long leaveTypeId, String leaveTypeCode, String leaveTypeName,
            int leaveYear, BigDecimal allocatedDays, BigDecimal usedDays,
            BigDecimal pendingDays, BigDecimal availableDays
    ) {}

    @GetMapping("/types")
    @Transactional(readOnly = true)
    public ApiResponse<List<LeaveType>> listTypes() {
        return ApiResponse.ok(typeRepo.findAllByOrderByNameAsc());
    }

    @PostMapping("/types")
    @PreAuthorize("hasAnyRole('SUPER_ADMIN','HR_MANAGER')")
    @Transactional
    public ApiResponse<LeaveType> createType(@Valid @RequestBody LeaveTypeRequest req) {
        String code = req.code().trim().toUpperCase();
        if (typeRepo.existsByCode(code)) throw new BusinessRuleException("Leave type code already exists: " + code);
        LeaveType lt = new LeaveType();
        lt.setCode(code);
        lt.setName(req.name().trim());
        lt.setPaid(req.paid());
        lt.setAllowHalfDay(req.allowHalfDay());
        lt.setRequiresDocument(req.requiresDocument());
        lt.setDefaultAnnualQuota(req.defaultAnnualQuota());
        lt.setCarryForwardAllowed(req.carryForwardAllowed());
        lt.setMaxCarryForward(req.maxCarryForward() != null ? req.maxCarryForward() : BigDecimal.ZERO);
        return ApiResponse.ok("Leave type created", typeRepo.save(lt));
    }

    @GetMapping("/policies")
    @Transactional(readOnly = true)
    public ApiResponse<List<LeavePolicy>> listPolicies() {
        return ApiResponse.ok(policyRepo.findAllByOrderByNameAsc());
    }

    @PostMapping("/policies")
    @PreAuthorize("hasAnyRole('SUPER_ADMIN','HR_MANAGER')")
    @Transactional
    public ApiResponse<LeavePolicy> createPolicy(@Valid @RequestBody LeavePolicyRequest req) {
        LeaveType type = typeRepo.findById(req.leaveTypeId()).orElseThrow(() -> new ResourceNotFoundException("Leave type not found"));
        LeavePolicy lp = new LeavePolicy();
        lp.setName(req.name().trim());
        lp.setLeaveType(type);
        lp.setEmployeeCategory(req.employeeCategory());
        lp.setAnnualEntitlement(req.annualEntitlement());
        lp.setAccrualFrequency(req.accrualFrequency() != null ? req.accrualFrequency() : "ANNUAL");
        lp.setRequireManagerApproval(req.requireManagerApproval());
        lp.setRequireHrApproval(req.requireHrApproval());
        lp.setMinNoticeDays(req.minNoticeDays());
        return ApiResponse.ok("Leave policy created", policyRepo.save(lp));
    }

    @PostMapping("/allocate")
    @PreAuthorize("hasAnyRole('SUPER_ADMIN','HR_MANAGER')")
    public ApiResponse<LeaveBalanceDto> allocate(@Valid @RequestBody AllocateRequest req) {
        LeaveBalance b = leaveService.allocateBalance(req.employeeId(), req.leaveTypeId(), req.year(), req.days());
        return ApiResponse.ok("Leave balance allocated", toBalanceDto(b));
    }

    @GetMapping("/balances/my")
    @Transactional(readOnly = true)
    public ApiResponse<List<LeaveBalanceDto>> myBalances(@RequestParam(required = false) Integer year) {
        int y = year != null ? year : Year.now().getValue();
        var emp = employeeRepo.findByUserId(currentUser.get().getId()).orElse(null);
        if (emp == null) return ApiResponse.ok(List.of());
        return ApiResponse.ok(balanceRepo.findByEmployeeIdAndLeaveYear(emp.getId(), y).stream().map(this::toBalanceDto).toList());
    }

    @PostMapping
    public ApiResponse<LeaveRequestDto> apply(@Valid @RequestBody ApplyLeaveRequest req) {
        LeaveRequest lr = leaveService.applyLeave(req.leaveTypeId(), req.startDate(), req.endDate(),
                req.partialDay(), req.halfDaySession(), req.reason());
        return ApiResponse.ok("Leave request submitted", toDto(lr));
    }

    @GetMapping("/my-requests")
    @Transactional(readOnly = true)
    public ApiResponse<List<LeaveRequestDto>> myRequests() {
        var emp = employeeRepo.findByUserId(currentUser.get().getId()).orElse(null);
        if (emp == null) return ApiResponse.ok(List.of());
        return ApiResponse.ok(requestRepo.findByEmployeeIdOrderByCreatedAtDesc(emp.getId()).stream().map(this::toDto).toList());
    }

    @GetMapping("/pending")
    @PreAuthorize("hasAnyRole('SUPER_ADMIN','HR_MANAGER','DEPARTMENT_MANAGER')")
    @Transactional(readOnly = true)
    public ApiResponse<List<LeaveRequestDto>> pending() {
        return ApiResponse.ok(leaveService.getPendingApprovals().stream().map(this::toDto).toList());
    }

    @GetMapping("/calendar")
    @Transactional(readOnly = true)
    public ApiResponse<List<LeaveRequestDto>> calendar(@RequestParam LocalDate startDate, @RequestParam LocalDate endDate) {
        return ApiResponse.ok(requestRepo.findApprovedInRange(startDate, endDate).stream().map(this::toDto).toList());
    }

    @PutMapping("/{id}/approve")
    @PreAuthorize("hasAnyRole('SUPER_ADMIN','HR_MANAGER','DEPARTMENT_MANAGER')")
    public ApiResponse<LeaveRequestDto> approve(@PathVariable Long id, @RequestBody(required = false) DecisionRequest req) {
        return ApiResponse.ok("Leave request approved", toDto(leaveService.approveLeave(id, req != null ? req.comments() : null)));
    }

    @PutMapping("/{id}/reject")
    @PreAuthorize("hasAnyRole('SUPER_ADMIN','HR_MANAGER','DEPARTMENT_MANAGER')")
    public ApiResponse<LeaveRequestDto> reject(@PathVariable Long id, @RequestBody(required = false) DecisionRequest req) {
        return ApiResponse.ok("Leave request rejected", toDto(leaveService.rejectLeave(id, req != null ? req.comments() : null)));
    }

    @PutMapping("/{id}/cancel")
    public ApiResponse<LeaveRequestDto> cancel(@PathVariable Long id) {
        return ApiResponse.ok("Leave request cancelled", toDto(leaveService.cancelMyLeave(id)));
    }

    private LeaveRequestDto toDto(LeaveRequest r) {
        return new LeaveRequestDto(
                r.getId(), r.getEmployee().getId(), r.getEmployee().getEmployeeCode(), r.getEmployee().getFullName(),
                r.getEmployee().getDepartment() != null ? r.getEmployee().getDepartment().getName() : null,
                r.getLeaveType().getId(), r.getLeaveType().getCode(), r.getLeaveType().getName(),
                r.getStartDate(), r.getEndDate(), r.isPartialDay(), r.getHalfDaySession(),
                r.getTotalDays(), r.getReason(), r.getStatus(), r.getCurrentApproverRole()
        );
    }

    private LeaveBalanceDto toBalanceDto(LeaveBalance b) {
        return new LeaveBalanceDto(
                b.getId(), b.getLeaveType().getId(), b.getLeaveType().getCode(), b.getLeaveType().getName(),
                b.getLeaveYear(), b.getAllocatedDays(), b.getUsedDays(), b.getPendingDays(), b.getAvailableDays()
        );
    }
}
