package com.isolative.hrms.leave;

import com.isolative.hrms.attendance.AttendanceRecord;
import com.isolative.hrms.attendance.AttendanceRepositories;
import com.isolative.hrms.audit.AuditLogService;
import com.isolative.hrms.common.exception.BusinessRuleException;
import com.isolative.hrms.common.exception.ResourceNotFoundException;
import com.isolative.hrms.department.Department;
import com.isolative.hrms.department.DepartmentRepository;
import com.isolative.hrms.employee.Employee;
import com.isolative.hrms.employee.EmployeeRepository;
import com.isolative.hrms.notification.NotificationService;
import com.isolative.hrms.security.CurrentUser;
import com.isolative.hrms.shift.ShiftRepositories;
import org.springframework.security.access.AccessDeniedException;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.time.temporal.ChronoUnit;
import java.util.List;
import java.util.Objects;

@Service
public class LeaveService {
    private final LeaveRepositories.LeaveTypeRepository typeRepo;
    private final LeaveRepositories.LeavePolicyRepository policyRepo;
    private final LeaveRepositories.LeaveBalanceRepository balanceRepo;
    private final LeaveRepositories.LeaveRequestRepository requestRepo;
    private final LeaveRepositories.LeaveApprovalRepository approvalRepo;
    private final EmployeeRepository employeeRepo;
    private final DepartmentRepository departmentRepo;
    private final AttendanceRepositories.RecordRepository attendanceRepo;
    private final ShiftRepositories.HolidayRepository holidayRepo;
    private final NotificationService notificationService;
    private final AuditLogService auditLogService;
    private final CurrentUser currentUser;

    public LeaveService(LeaveRepositories.LeaveTypeRepository typeRepo,
                        LeaveRepositories.LeavePolicyRepository policyRepo,
                        LeaveRepositories.LeaveBalanceRepository balanceRepo,
                        LeaveRepositories.LeaveRequestRepository requestRepo,
                        LeaveRepositories.LeaveApprovalRepository approvalRepo,
                        EmployeeRepository employeeRepo,
                        DepartmentRepository departmentRepo,
                        AttendanceRepositories.RecordRepository attendanceRepo,
                        ShiftRepositories.HolidayRepository holidayRepo,
                        NotificationService notificationService,
                        AuditLogService auditLogService,
                        CurrentUser currentUser) {
        this.typeRepo = typeRepo;
        this.policyRepo = policyRepo;
        this.balanceRepo = balanceRepo;
        this.requestRepo = requestRepo;
        this.approvalRepo = approvalRepo;
        this.employeeRepo = employeeRepo;
        this.departmentRepo = departmentRepo;
        this.attendanceRepo = attendanceRepo;
        this.holidayRepo = holidayRepo;
        this.notificationService = notificationService;
        this.auditLogService = auditLogService;
        this.currentUser = currentUser;
    }

    @Transactional
    public LeaveBalance allocateBalance(Long employeeId, Long leaveTypeId, int year, BigDecimal days) {
        Employee emp = employeeRepo.findById(employeeId).orElseThrow(() -> new ResourceNotFoundException("Employee not found"));
        LeaveType type = typeRepo.findById(leaveTypeId).orElseThrow(() -> new ResourceNotFoundException("Leave type not found"));
        LeaveBalance bal = balanceRepo.findByEmployeeIdAndLeaveTypeIdAndLeaveYear(employeeId, leaveTypeId, year)
                .orElseGet(() -> {
                    LeaveBalance lb = new LeaveBalance();
                    lb.setEmployee(emp);
                    lb.setLeaveType(type);
                    lb.setLeaveYear(year);
                    return lb;
                });
        bal.setAllocatedDays(days);
        bal.setAvailableDays(days.subtract(bal.getUsedDays()));
        return balanceRepo.save(bal);
    }

    @Transactional
    public LeaveRequest applyLeave(Long leaveTypeId, LocalDate startDate, LocalDate endDate,
                                   boolean partialDay, String halfDaySession, String reason) {
        Employee emp = employeeRepo.findByUserId(currentUser.get().getId())
                .orElseThrow(() -> new BusinessRuleException("No employee profile is linked to your account."));
        LeaveType type = typeRepo.findById(leaveTypeId)
                .orElseThrow(() -> new ResourceNotFoundException("Leave type not found"));
        if (!type.isActive()) {
            throw new BusinessRuleException("Selected leave type is inactive.");
        }
        if (endDate.isBefore(startDate)) {
            throw new BusinessRuleException("Leave end date cannot precede start date.");
        }
        if (partialDay && !startDate.equals(endDate)) {
            throw new BusinessRuleException("Partial-day leave is only allowed for a single date.");
        }
        if (partialDay && !type.isAllowHalfDay()) {
            throw new BusinessRuleException("Half-day leave is not enabled for " + type.getName());
        }

        if (!requestRepo.findOverlapping(emp.getId(), startDate, endDate).isEmpty()) {
            throw new BusinessRuleException("You already have an active or approved leave overlapping these dates.");
        }

        BigDecimal totalDays = partialDay
                ? new BigDecimal("0.50")
                : BigDecimal.valueOf(ChronoUnit.DAYS.between(startDate, endDate) + 1);

        int year = startDate.getYear();
        LeaveBalance balance = balanceRepo.findByEmployeeIdAndLeaveTypeIdAndLeaveYear(emp.getId(), type.getId(), year)
                .orElse(null);

        if (type.isPaid()) {
            if (balance == null || balance.getAvailableDays().compareTo(totalDays) < 0) {
                throw new BusinessRuleException("Insufficient available leave balance for " + type.getName() + ".");
            }
        }

        List<LeavePolicy> policies = policyRepo.findByLeaveTypeIdAndActiveTrue(type.getId());
        boolean requireMgr = policies.isEmpty() || policies.get(0).isRequireManagerApproval();
        boolean requireHr = !policies.isEmpty() && policies.get(0).isRequireHrApproval();

        LeaveRequest req = new LeaveRequest();
        req.setEmployee(emp);
        req.setLeaveType(type);
        req.setStartDate(startDate);
        req.setEndDate(endDate);
        req.setPartialDay(partialDay);
        req.setHalfDaySession(halfDaySession);
        req.setTotalDays(totalDays);
        req.setReason(reason.trim());

        if (requireMgr && emp.getReportingManager() != null) {
            req.setStatus("PENDING_MANAGER");
            req.setCurrentApproverRole("DEPARTMENT_MANAGER");
        } else if (requireHr || emp.getReportingManager() == null) {
            req.setStatus("PENDING_HR");
            req.setCurrentApproverRole("HR_MANAGER");
        } else {
            req.setStatus("PENDING_HR");
            req.setCurrentApproverRole("HR_MANAGER");
        }

        LeaveRequest saved = requestRepo.save(req);

        if (balance != null) {
            balance.setPendingDays(balance.getPendingDays().add(totalDays));
            balanceRepo.save(balance);
        }

        if (emp.getReportingManager() != null && emp.getReportingManager().getUser() != null) {
            notificationService.notifyUser(
                    emp.getReportingManager().getUser().getId(),
                    "New Leave Request",
                    emp.getFullName() + " applied for " + totalDays + " day(s) of " + type.getName(),
                    "LEAVE_REQUEST", "LEAVE_REQUEST", String.valueOf(saved.getId())
            );
        }
        return saved;
    }

    @Transactional
    public LeaveRequest approveLeave(Long requestId, String comments) {
        LeaveRequest req = requestRepo.findById(requestId)
                .orElseThrow(() -> new ResourceNotFoundException("Leave request not found"));
        if (!"PENDING_MANAGER".equals(req.getStatus()) && !"PENDING_HR".equals(req.getStatus())) {
            throw new BusinessRuleException("Leave request is already finalized (" + req.getStatus() + ").");
        }

        var actor = currentUser.get();
        if (req.getEmployee().getUser() != null && Objects.equals(req.getEmployee().getUser().getId(), actor.getId())) {
            throw new AccessDeniedException("Employees cannot approve their own leave requests.");
        }

        boolean isHrOrAdmin = currentUser.hasAnyRole("SUPER_ADMIN", "HR_MANAGER");
        boolean isManager = currentUser.hasRole("DEPARTMENT_MANAGER");

        if ("PENDING_MANAGER".equals(req.getStatus()) && !isHrOrAdmin) {
            if (!isManager) throw new AccessDeniedException("Unauthorized to approve leave.");
            Employee mgr = employeeRepo.findByUserId(actor.getId())
                    .orElseThrow(() -> new AccessDeniedException("Manager employee link missing."));
            boolean isDirect = req.getEmployee().getReportingManager() != null
                    && Objects.equals(req.getEmployee().getReportingManager().getId(), mgr.getId());
            boolean isDeptHead = req.getEmployee().getDepartment() != null
                    && Objects.equals(req.getEmployee().getDepartment().getHeadEmployeeId(), mgr.getId());
            if (!isDirect && !isDeptHead) {
                throw new AccessDeniedException("Managers can only approve leave requests within their assigned team.");
            }
        } else if ("PENDING_HR".equals(req.getStatus()) && !isHrOrAdmin) {
            throw new AccessDeniedException("HR Manager or Super Admin approval is required at this stage.");
        }

        LeaveApproval approval = new LeaveApproval();
        approval.setLeaveRequest(req);
        approval.setApproverUserId(actor.getId());
        approval.setApproverRole(isHrOrAdmin ? "HR_MANAGER" : "DEPARTMENT_MANAGER");
        approval.setDecision("APPROVED");
        approval.setComments(comments);
        approvalRepo.save(approval);

        List<LeavePolicy> policies = policyRepo.findByLeaveTypeIdAndActiveTrue(req.getLeaveType().getId());
        boolean needsHrStage = !policies.isEmpty() && policies.get(0).isRequireHrApproval();

        if ("PENDING_MANAGER".equals(req.getStatus()) && needsHrStage && !isHrOrAdmin) {
            req.setStatus("PENDING_HR");
            req.setCurrentApproverRole("HR_MANAGER");
            return requestRepo.save(req);
        }

        // Final approval: update leave balance & attendance records atomically
        req.setStatus("APPROVED");
        req.setCurrentApproverRole(null);
        LeaveRequest saved = requestRepo.save(req);

        int year = req.getStartDate().getYear();
        balanceRepo.findByEmployeeIdAndLeaveTypeIdAndLeaveYear(req.getEmployee().getId(), req.getLeaveType().getId(), year)
                .ifPresent(bal -> {
                    bal.setPendingDays(bal.getPendingDays().subtract(req.getTotalDays()).max(BigDecimal.ZERO));
                    bal.setUsedDays(bal.getUsedDays().add(req.getTotalDays()));
                    bal.setAvailableDays(bal.getAllocatedDays().subtract(bal.getUsedDays()));
                    balanceRepo.save(bal);
                });

        markAttendanceAsOnLeave(req);

        if (req.getEmployee().getUser() != null) {
            notificationService.notifyUser(
                    req.getEmployee().getUser().getId(),
                    "Leave Request Approved",
                    "Your " + req.getLeaveType().getName() + " request (" + req.getStartDate() + " to " + req.getEndDate() + ") has been approved.",
                    "LEAVE_APPROVED", "LEAVE_REQUEST", String.valueOf(saved.getId())
            );
        }
        auditLogService.record(actor.getId(), actor.getUsername(), "LEAVE_APPROVED",
                "LEAVE_REQUEST", String.valueOf(saved.getId()),
                "Approved " + req.getTotalDays() + " days for " + req.getEmployee().getEmployeeCode());
        return saved;
    }

    @Transactional
    public LeaveRequest rejectLeave(Long requestId, String comments) {
        LeaveRequest req = requestRepo.findById(requestId)
                .orElseThrow(() -> new ResourceNotFoundException("Leave request not found"));
        if (!"PENDING_MANAGER".equals(req.getStatus()) && !"PENDING_HR".equals(req.getStatus())) {
            throw new BusinessRuleException("Leave request is already finalized.");
        }
        var actor = currentUser.get();
        if (req.getEmployee().getUser() != null && Objects.equals(req.getEmployee().getUser().getId(), actor.getId())) {
            throw new AccessDeniedException("Employees cannot reject their own leave requests.");
        }

        LeaveApproval approval = new LeaveApproval();
        approval.setLeaveRequest(req);
        approval.setApproverUserId(actor.getId());
        approval.setApproverRole(currentUser.hasAnyRole("SUPER_ADMIN", "HR_MANAGER") ? "HR_MANAGER" : "DEPARTMENT_MANAGER");
        approval.setDecision("REJECTED");
        approval.setComments(comments);
        approvalRepo.save(approval);

        req.setStatus("REJECTED");
        req.setCurrentApproverRole(null);
        LeaveRequest saved = requestRepo.save(req);

        balanceRepo.findByEmployeeIdAndLeaveTypeIdAndLeaveYear(req.getEmployee().getId(), req.getLeaveType().getId(), req.getStartDate().getYear())
                .ifPresent(bal -> {
                    bal.setPendingDays(bal.getPendingDays().subtract(req.getTotalDays()).max(BigDecimal.ZERO));
                    balanceRepo.save(bal);
                });

        if (req.getEmployee().getUser() != null) {
            notificationService.notifyUser(
                    req.getEmployee().getUser().getId(),
                    "Leave Request Rejected",
                    "Your " + req.getLeaveType().getName() + " request was rejected: " + (comments != null ? comments : ""),
                    "LEAVE_REJECTED", "LEAVE_REQUEST", String.valueOf(saved.getId())
            );
        }
        auditLogService.record(actor.getId(), actor.getUsername(), "LEAVE_REJECTED",
                "LEAVE_REQUEST", String.valueOf(saved.getId()), "Rejected leave request.");
        return saved;
    }

    @Transactional
    public LeaveRequest cancelMyLeave(Long requestId) {
        LeaveRequest req = requestRepo.findById(requestId)
                .orElseThrow(() -> new ResourceNotFoundException("Leave request not found"));
        if (req.getEmployee().getUser() == null || !Objects.equals(req.getEmployee().getUser().getId(), currentUser.get().getId())) {
            throw new AccessDeniedException("You may only cancel your own leave requests.");
        }
        if ("CANCELLED".equals(req.getStatus()) || "REJECTED".equals(req.getStatus())) {
            throw new BusinessRuleException("Leave request is already " + req.getStatus());
        }

        boolean wasApproved = "APPROVED".equals(req.getStatus());
        req.setStatus("CANCELLED");
        req.setCurrentApproverRole(null);
        LeaveRequest saved = requestRepo.save(req);

        balanceRepo.findByEmployeeIdAndLeaveTypeIdAndLeaveYear(req.getEmployee().getId(), req.getLeaveType().getId(), req.getStartDate().getYear())
                .ifPresent(bal -> {
                    if (wasApproved) {
                        bal.setUsedDays(bal.getUsedDays().subtract(req.getTotalDays()).max(BigDecimal.ZERO));
                        bal.setAvailableDays(bal.getAllocatedDays().subtract(bal.getUsedDays()));
                    } else {
                        bal.setPendingDays(bal.getPendingDays().subtract(req.getTotalDays()).max(BigDecimal.ZERO));
                    }
                    balanceRepo.save(bal);
                });
        return saved;
    }

    @Transactional(readOnly = true)
    public List<LeaveRequest> getPendingApprovals() {
        if (currentUser.hasAnyRole("SUPER_ADMIN", "HR_MANAGER")) {
            return requestRepo.findAllPending();
        }
        Employee mgr = employeeRepo.findByUserId(currentUser.get().getId())
                .orElseThrow(() -> new AccessDeniedException("Manager profile missing."));
        List<Long> deptIds = departmentRepo.findByHeadEmployeeId(mgr.getId()).stream().map(Department::getId).toList();
        return requestRepo.findPendingForManager(mgr.getId(), deptIds.isEmpty() ? List.of(-1L) : deptIds);
    }

    private void markAttendanceAsOnLeave(LeaveRequest req) {
        LocalDate cursor = req.getStartDate();
        while (!cursor.isAfter(req.getEndDate())) {
            if (holidayRepo.findByHolidayDate(cursor).isEmpty()) {
                AttendanceRecord rec = attendanceRepo.findByEmployeeIdAndAttendanceDate(req.getEmployee().getId(), cursor)
                        .orElseGet(AttendanceRecord::new);
                rec.setEmployee(req.getEmployee());
                rec.setAttendanceDate(cursor);
                rec.setStatus(req.isPartialDay() ? "HALF_DAY" : "ON_LEAVE");
                rec.setSource("LEAVE");
                rec.setRemarks("Approved leave: " + req.getLeaveType().getName());
                attendanceRepo.save(rec);
            }
            cursor = cursor.plusDays(1);
        }
    }
}
