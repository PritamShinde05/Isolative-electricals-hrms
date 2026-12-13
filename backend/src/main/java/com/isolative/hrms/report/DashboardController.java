package com.isolative.hrms.report;

import com.isolative.hrms.attendance.AttendanceRecord;
import com.isolative.hrms.attendance.AttendanceRepositories;
import com.isolative.hrms.attendance.AttendanceService;
import com.isolative.hrms.audit.AuditLogRepository;
import com.isolative.hrms.common.response.ApiResponse;
import com.isolative.hrms.department.Department;
import com.isolative.hrms.department.DepartmentRepository;
import com.isolative.hrms.employee.Employee;
import com.isolative.hrms.employee.EmployeeRepository;
import com.isolative.hrms.leave.LeaveRepositories;
import com.isolative.hrms.notification.NotificationRepository;
import com.isolative.hrms.payroll.PayrollRepositories;
import com.isolative.hrms.payroll.PayrollRun;
import com.isolative.hrms.recruitment.RecruitmentRepositories;
import com.isolative.hrms.security.CurrentUser;
import com.isolative.hrms.shift.ShiftRepositories;
import org.springframework.data.domain.PageRequest;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import java.time.LocalDate;
import java.time.MonthDay;
import java.time.Year;
import java.util.*;

@RestController
@RequestMapping("/api/dashboard")
public class DashboardController {
    private final EmployeeRepository employeeRepo;
    private final DepartmentRepository departmentRepo;
    private final AttendanceRepositories.RecordRepository attendanceRepo;
    private final AttendanceService attendanceService;
    private final LeaveRepositories.LeaveRequestRepository leaveRequestRepo;
    private final LeaveRepositories.LeaveBalanceRepository leaveBalanceRepo;
    private final RecruitmentRepositories.JobOpeningRepository jobRepo;
    private final RecruitmentRepositories.ApplicationRepository appRepo;
    private final PayrollRepositories.PayrollRunRepository payrollRunRepo;
    private final PayrollRepositories.PayslipRepository payslipRepo;
    private final ShiftRepositories.HolidayRepository holidayRepo;
    private final NotificationRepository notificationRepo;
    private final AuditLogRepository auditLogRepo;
    private final CurrentUser currentUser;

    public DashboardController(EmployeeRepository employeeRepo,
                               DepartmentRepository departmentRepo,
                               AttendanceRepositories.RecordRepository attendanceRepo,
                               AttendanceService attendanceService,
                               LeaveRepositories.LeaveRequestRepository leaveRequestRepo,
                               LeaveRepositories.LeaveBalanceRepository leaveBalanceRepo,
                               RecruitmentRepositories.JobOpeningRepository jobRepo,
                               RecruitmentRepositories.ApplicationRepository appRepo,
                               PayrollRepositories.PayrollRunRepository payrollRunRepo,
                               PayrollRepositories.PayslipRepository payslipRepo,
                               ShiftRepositories.HolidayRepository holidayRepo,
                               NotificationRepository notificationRepo,
                               AuditLogRepository auditLogRepo,
                               CurrentUser currentUser) {
        this.employeeRepo = employeeRepo;
        this.departmentRepo = departmentRepo;
        this.attendanceRepo = attendanceRepo;
        this.attendanceService = attendanceService;
        this.leaveRequestRepo = leaveRequestRepo;
        this.leaveBalanceRepo = leaveBalanceRepo;
        this.jobRepo = jobRepo;
        this.appRepo = appRepo;
        this.payrollRunRepo = payrollRunRepo;
        this.payslipRepo = payslipRepo;
        this.holidayRepo = holidayRepo;
        this.notificationRepo = notificationRepo;
        this.auditLogRepo = auditLogRepo;
        this.currentUser = currentUser;
    }

    @GetMapping("/admin")
    @PreAuthorize("hasAnyRole('SUPER_ADMIN','HR_MANAGER')")
    @Transactional(readOnly = true)
    public ApiResponse<Map<String, Object>> adminDashboard() {
        LocalDate today = LocalDate.now(attendanceService.companyZone());
        long total = employeeRepo.count();
        long active = employeeRepo.countByActiveTrue();
        long inactive = employeeRepo.countByActiveFalse();
        long newThisMonth = employeeRepo.findByActiveTrue().stream()
                .filter(e -> e.getJoiningDate().getYear() == today.getYear() && e.getJoiningDate().getMonth() == today.getMonth())
                .count();

        long presentToday = attendanceRepo.countByAttendanceDateAndStatus(today, "PRESENT");
        long onLeaveToday = attendanceRepo.countByAttendanceDateAndStatus(today, "ON_LEAVE");
        long absentToday = Math.max(0, active - presentToday - onLeaveToday);
        long pendingLeaves = leaveRequestRepo.countByStatusIn(List.of("PENDING_MANAGER", "PENDING_HR"));
        long openPositions = jobRepo.countByStatus("OPEN");
        long totalApplications = appRepo.count();
        long selectedCandidates = appRepo.countByStatus("SELECTED");

        List<Map<String, Object>> deptDist = departmentRepo.findAllByOrderByNameAsc().stream()
                .map(d -> Map.<String, Object>of(
                        "department", d.getName(),
                        "count", employeeRepo.countByDepartmentIdAndActiveTrue(d.getId())
                )).toList();

        List<Map<String, Object>> attendanceTrend = new ArrayList<>();
        for (int i = 6; i >= 0; i--) {
            LocalDate day = today.minusDays(i);
            attendanceTrend.add(Map.of(
                    "date", day.toString(),
                    "present", attendanceRepo.countByAttendanceDateAndStatus(day, "PRESENT"),
                    "onLeave", attendanceRepo.countByAttendanceDateAndStatus(day, "ON_LEAVE")
            ));
        }

        List<Map<String, Object>> birthdays = employeeRepo.findByActiveTrue().stream()
                .filter(e -> e.getDateOfBirth() != null && MonthDay.from(e.getDateOfBirth()).equals(MonthDay.from(today)))
                .map(e -> Map.<String, Object>of("employeeCode", e.getEmployeeCode(), "fullName", e.getFullName()))
                .toList();

        List<Map<String, Object>> anniversaries = employeeRepo.findByActiveTrue().stream()
                .filter(e -> MonthDay.from(e.getJoiningDate()).equals(MonthDay.from(today)) && e.getJoiningDate().getYear() < today.getYear())
                .map(e -> Map.<String, Object>of("employeeCode", e.getEmployeeCode(), "fullName", e.getFullName(), "years", today.getYear() - e.getJoiningDate().getYear()))
                .toList();

        PayrollRun latestPayroll = payrollRunRepo.findAllByOrderByPayrollYearDescPayrollMonthDesc().stream().findFirst().orElse(null);

        Map<String, Object> res = new LinkedHashMap<>();
        res.put("totalEmployees", total);
        res.put("activeEmployees", active);
        res.put("inactiveEmployees", inactive);
        res.put("newEmployeesThisMonth", newThisMonth);
        res.put("presentToday", presentToday);
        res.put("absentToday", absentToday);
        res.put("onLeaveToday", onLeaveToday);
        res.put("pendingLeaveApprovals", pendingLeaves);
        res.put("openJobPositions", openPositions);
        res.put("totalApplications", totalApplications);
        res.put("selectedCandidates", selectedCandidates);
        res.put("departmentDistribution", deptDist);
        res.put("attendanceTrend", attendanceTrend);
        res.put("upcomingBirthdays", birthdays);
        res.put("workAnniversaries", anniversaries);
        res.put("latestPayroll", latestPayroll);
        res.put("recentActivities", auditLogRepo.search(null, null, null, PageRequest.of(0, 8)).getContent());
        return ApiResponse.ok(res);
    }

    @GetMapping("/manager")
    @PreAuthorize("hasAnyRole('SUPER_ADMIN','HR_MANAGER','DEPARTMENT_MANAGER')")
    @Transactional(readOnly = true)
    public ApiResponse<Map<String, Object>> managerDashboard() {
        LocalDate today = LocalDate.now(attendanceService.companyZone());
        Employee mgr = employeeRepo.findByUserId(currentUser.get().getId()).orElse(null);
        List<Employee> team = List.of();
        if (mgr != null) {
            List<Long> deptIds = departmentRepo.findByHeadEmployeeId(mgr.getId()).stream().map(Department::getId).toList();
            Set<Employee> unique = new LinkedHashSet<>(employeeRepo.findByReportingManagerIdAndActiveTrue(mgr.getId()));
            if (!deptIds.isEmpty()) unique.addAll(employeeRepo.findByDepartmentIdInAndActiveTrue(deptIds));
            team = new ArrayList<>(unique);
        }
        List<AttendanceRecord> teamAtt = attendanceService.getTeamAttendance(today);
        long present = teamAtt.stream().filter(a -> "PRESENT".equals(a.getStatus())).count();
        long onLeave = teamAtt.stream().filter(a -> "ON_LEAVE".equals(a.getStatus())).count();
        long absent = Math.max(0, team.size() - present - onLeave);
        long pendingApprovals = leaveRequestRepo.findAllPending().stream()
                .filter(lr -> mgr != null && lr.getEmployee().getReportingManager() != null
                        && Objects.equals(lr.getEmployee().getReportingManager().getId(), mgr.getId()))
                .count();

        return ApiResponse.ok(Map.of(
                "teamSize", team.size(),
                "presentToday", present,
                "absentToday", absent,
                "onLeaveToday", onLeave,
                "pendingApprovals", pendingApprovals,
                "upcomingTeamLeaves", leaveRequestRepo.findApprovedInRange(today, today.plusDays(14))
        ));
    }

    @GetMapping("/finance")
    @PreAuthorize("hasAnyRole('SUPER_ADMIN','FINANCE_OFFICER')")
    @Transactional(readOnly = true)
    public ApiResponse<Map<String, Object>> financeDashboard() {
        List<PayrollRun> runs = payrollRunRepo.findAllByOrderByPayrollYearDescPayrollMonthDesc();
        PayrollRun current = runs.stream().findFirst().orElse(null);
        long pendingApprovals = runs.stream().filter(r -> "CALCULATED".equals(r.getStatus()) || "REVIEWED".equals(r.getStatus())).count();
        Map<String, Object> res = new LinkedHashMap<>();
        res.put("currentRun", current);
        res.put("pendingApprovals", pendingApprovals);
        res.put("payrollHistory", runs);
        return ApiResponse.ok(res);
    }

    @GetMapping("/employee")
    @Transactional(readOnly = true)
    public ApiResponse<Map<String, Object>> employeeDashboard() {
        LocalDate today = LocalDate.now(attendanceService.companyZone());
        Employee emp = employeeRepo.findByUserId(currentUser.get().getId()).orElse(null);
        AttendanceRecord todayAtt = emp != null
                ? attendanceRepo.findByEmployeeIdAndAttendanceDate(emp.getId(), today).orElse(null) : null;
        int monthCount = emp != null
                ? attendanceRepo.findByEmployeeIdAndAttendanceDateBetweenOrderByAttendanceDateDesc(
                        emp.getId(), today.withDayOfMonth(1), today.withDayOfMonth(today.lengthOfMonth())).size()
                : 0;
        var balances = emp != null ? leaveBalanceRepo.findByEmployeeIdAndLeaveYear(emp.getId(), Year.now().getValue()) : List.of();
        var recentLeaves = emp != null ? leaveRequestRepo.findByEmployeeIdOrderByCreatedAtDesc(emp.getId()).stream().limit(5).toList() : List.of();
        var latestPayslip = emp != null ? payslipRepo.findByEmployeeIdOrderByPayrollYearDescPayrollMonthDesc(emp.getId()).stream().findFirst().orElse(null) : null;
        var holidays = holidayRepo.findByHolidayDateBetweenOrderByHolidayDateAsc(today, today.plusDays(60));
        long unreadNotifs = notificationRepo.countByRecipientUserIdAndReadFalse(currentUser.get().getId());

        Map<String, Object> res = new LinkedHashMap<>();
        res.put("employeeLinked", emp != null);
        res.put("employeeCode", emp != null ? emp.getEmployeeCode() : null);
        res.put("fullName", emp != null ? emp.getFullName() : currentUser.get().getFullName());
        res.put("department", emp != null && emp.getDepartment() != null ? emp.getDepartment().getName() : null);
        res.put("designation", emp != null && emp.getDesignation() != null ? emp.getDesignation().getTitle() : null);
        res.put("todayAttendance", todayAtt);
        res.put("monthlyAttendanceDays", monthCount);
        res.put("leaveBalances", balances);
        res.put("recentLeaveRequests", recentLeaves);
        res.put("latestPayslipId", latestPayslip != null ? latestPayslip.getId() : null);
        res.put("latestPayslipNumber", latestPayslip != null ? latestPayslip.getPayslipNumber() : null);
        res.put("upcomingHolidays", holidays);
        res.put("unreadNotifications", unreadNotifs);
        return ApiResponse.ok(res);
    }
}
