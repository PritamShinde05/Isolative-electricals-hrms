package com.isolative.hrms.report;

import com.isolative.hrms.attendance.AttendanceRecord;
import com.isolative.hrms.attendance.AttendanceRepositories;
import com.isolative.hrms.common.response.ApiResponse;
import com.isolative.hrms.department.DepartmentRepository;
import com.isolative.hrms.employee.Employee;
import com.isolative.hrms.employee.EmployeeRepository;
import com.isolative.hrms.leave.LeaveRepositories;
import com.isolative.hrms.payroll.PayrollRepositories;
import com.isolative.hrms.performance.PerformanceRepositories;
import com.isolative.hrms.recruitment.RecruitmentRepositories;
import org.springframework.http.HttpHeaders;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.bind.annotation.*;

import java.nio.charset.StandardCharsets;
import java.time.LocalDate;
import java.util.*;

@RestController
@RequestMapping("/api/reports")
public class ReportController {
    private final EmployeeRepository employeeRepo;
    private final DepartmentRepository departmentRepo;
    private final AttendanceRepositories.RecordRepository attendanceRepo;
    private final LeaveRepositories.LeaveRequestRepository leaveRequestRepo;
    private final PayrollRepositories.PayrollRunRepository payrollRunRepo;
    private final RecruitmentRepositories.JobOpeningRepository jobRepo;
    private final RecruitmentRepositories.ApplicationRepository appRepo;
    private final PerformanceRepositories.ReviewRepository reviewRepo;

    public ReportController(EmployeeRepository employeeRepo,
                            DepartmentRepository departmentRepo,
                            AttendanceRepositories.RecordRepository attendanceRepo,
                            LeaveRepositories.LeaveRequestRepository leaveRequestRepo,
                            PayrollRepositories.PayrollRunRepository payrollRunRepo,
                            RecruitmentRepositories.JobOpeningRepository jobRepo,
                            RecruitmentRepositories.ApplicationRepository appRepo,
                            PerformanceRepositories.ReviewRepository reviewRepo) {
        this.employeeRepo = employeeRepo;
        this.departmentRepo = departmentRepo;
        this.attendanceRepo = attendanceRepo;
        this.leaveRequestRepo = leaveRequestRepo;
        this.payrollRunRepo = payrollRunRepo;
        this.jobRepo = jobRepo;
        this.appRepo = appRepo;
        this.reviewRepo = reviewRepo;
    }

    @GetMapping("/employees")
    @PreAuthorize("hasAnyRole('SUPER_ADMIN','HR_MANAGER')")
    @Transactional(readOnly = true)
    public ApiResponse<List<Map<String, Object>>> employeeReport(@RequestParam(required = false) Long departmentId) {
        List<Employee> list = employeeRepo.findAll().stream()
                .filter(e -> departmentId == null || (e.getDepartment() != null && e.getDepartment().getId().equals(departmentId)))
                .toList();
        return ApiResponse.ok(list.stream().map(e -> Map.<String, Object>of(
                "employeeCode", e.getEmployeeCode(),
                "fullName", e.getFullName(),
                "department", e.getDepartment() != null ? e.getDepartment().getName() : "-",
                "designation", e.getDesignation() != null ? e.getDesignation().getTitle() : "-",
                "joiningDate", e.getJoiningDate(),
                "employmentStatus", e.getEmploymentStatus(),
                "active", e.isActive()
        )).toList());
    }

    @GetMapping("/employees/export")
    @PreAuthorize("hasAnyRole('SUPER_ADMIN','HR_MANAGER')")
    @Transactional(readOnly = true)
    public ResponseEntity<byte[]> exportEmployeesCsv() {
        StringBuilder sb = new StringBuilder("EmployeeCode,FullName,Email,Department,Designation,JoiningDate,Status\n");
        for (Employee e : employeeRepo.findAll()) {
            sb.append(csv(e.getEmployeeCode())).append(',')
                    .append(csv(e.getFullName())).append(',')
                    .append(csv(e.getEmail())).append(',')
                    .append(csv(e.getDepartment() != null ? e.getDepartment().getName() : "")).append(',')
                    .append(csv(e.getDesignation() != null ? e.getDesignation().getTitle() : "")).append(',')
                    .append(e.getJoiningDate()).append(',')
                    .append(e.getEmploymentStatus()).append('\n');
        }
        return ResponseEntity.ok()
                .header(HttpHeaders.CONTENT_DISPOSITION, "attachment; filename=\"isolative-employees-report.csv\"")
                .contentType(MediaType.parseMediaType("text/csv"))
                .body(sb.toString().getBytes(StandardCharsets.UTF_8));
    }

    @GetMapping("/department-headcount")
    @PreAuthorize("hasAnyRole('SUPER_ADMIN','HR_MANAGER')")
    @Transactional(readOnly = true)
    public ApiResponse<List<Map<String, Object>>> departmentHeadcount() {
        return ApiResponse.ok(departmentRepo.findAllByOrderByNameAsc().stream().map(d -> Map.<String, Object>of(
                "code", d.getCode(),
                "department", d.getName(),
                "activeEmployees", employeeRepo.countByDepartmentIdAndActiveTrue(d.getId()),
                "totalEmployees", employeeRepo.countByDepartmentId(d.getId())
        )).toList());
    }

    @GetMapping("/attendance")
    @PreAuthorize("hasAnyRole('SUPER_ADMIN','HR_MANAGER','DEPARTMENT_MANAGER')")
    @Transactional(readOnly = true)
    public ApiResponse<List<Map<String, Object>>> attendanceReport(
            @RequestParam LocalDate startDate,
            @RequestParam LocalDate endDate,
            @RequestParam(required = false) Long departmentId
    ) {
        List<AttendanceRecord> records = attendanceRepo.findReport(startDate, endDate, departmentId);
        return ApiResponse.ok(records.stream().map(r -> Map.<String, Object>of(
                "date", r.getAttendanceDate(),
                "employeeCode", r.getEmployee().getEmployeeCode(),
                "employeeName", r.getEmployee().getFullName(),
                "shift", r.getShift() != null ? r.getShift().getName() : "-",
                "workedMinutes", r.getWorkedMinutes(),
                "lateMinutes", r.getLateMinutes(),
                "overtimeMinutes", r.getOvertimeMinutes(),
                "status", r.getStatus(),
                "source", r.getSource()
        )).toList());
    }

    @GetMapping("/leaves")
    @PreAuthorize("hasAnyRole('SUPER_ADMIN','HR_MANAGER','DEPARTMENT_MANAGER')")
    @Transactional(readOnly = true)
    public ApiResponse<List<Map<String, Object>>> leaveUtilization(@RequestParam LocalDate startDate, @RequestParam LocalDate endDate) {
        return ApiResponse.ok(leaveRequestRepo.findApprovedInRange(startDate, endDate).stream().map(lr -> Map.<String, Object>of(
                "employeeCode", lr.getEmployee().getEmployeeCode(),
                "employeeName", lr.getEmployee().getFullName(),
                "leaveType", lr.getLeaveType().getName(),
                "startDate", lr.getStartDate(),
                "endDate", lr.getEndDate(),
                "totalDays", lr.getTotalDays()
        )).toList());
    }

    @GetMapping("/payroll")
    @PreAuthorize("hasAnyRole('SUPER_ADMIN','FINANCE_OFFICER')")
    @Transactional(readOnly = true)
    public ApiResponse<?> payrollReport() {
        return ApiResponse.ok(payrollRunRepo.findAllByOrderByPayrollYearDescPayrollMonthDesc());
    }

    @GetMapping("/recruitment")
    @PreAuthorize("hasAnyRole('SUPER_ADMIN','HR_MANAGER','RECRUITER')")
    @Transactional(readOnly = true)
    public ApiResponse<Map<String, Object>> recruitmentReport() {
        return ApiResponse.ok(Map.of(
                "openJobs", jobRepo.countByStatus("OPEN"),
                "totalApplications", appRepo.count(),
                "submitted", appRepo.countByStatus("SUBMITTED"),
                "shortlisted", appRepo.countByStatus("SHORTLISTED"),
                "interviewScheduled", appRepo.countByStatus("INTERVIEW_SCHEDULED"),
                "selected", appRepo.countByStatus("SELECTED"),
                "rejected", appRepo.countByStatus("REJECTED")
        ));
    }

    @GetMapping("/turnover")
    @PreAuthorize("hasAnyRole('SUPER_ADMIN','HR_MANAGER')")
    @Transactional(readOnly = true)
    public ApiResponse<Map<String, Object>> turnoverReport() {
        long total = employeeRepo.count();
        long active = employeeRepo.countByActiveTrue();
        long inactive = employeeRepo.countByActiveFalse();
        return ApiResponse.ok(Map.of("total", total, "active", active, "inactive", inactive));
    }

    @GetMapping("/performance")
    @PreAuthorize("hasAnyRole('SUPER_ADMIN','HR_MANAGER','DEPARTMENT_MANAGER')")
    @Transactional(readOnly = true)
    public ApiResponse<List<Map<String, Object>>> performanceReport(@RequestParam Long cycleId) {
        return ApiResponse.ok(reviewRepo.findByCycleIdOrderByEmployeeFullNameAsc(cycleId).stream().map(r -> Map.<String, Object>of(
                "employeeCode", r.getEmployee().getEmployeeCode(),
                "employeeName", r.getEmployee().getFullName(),
                "selfRating", r.getSelfRating() != null ? r.getSelfRating() : "-",
                "managerRating", r.getManagerRating() != null ? r.getManagerRating() : "-",
                "finalRating", r.getFinalRating() != null ? r.getFinalRating() : "-",
                "status", r.getStatus()
        )).toList());
    }

    private String csv(String s) {
        if (s == null) return "";
        return "\"" + s.replace("\"", "\"\"") + "\"";
    }
}
