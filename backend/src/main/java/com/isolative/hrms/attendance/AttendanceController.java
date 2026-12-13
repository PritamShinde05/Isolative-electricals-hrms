package com.isolative.hrms.attendance;

import com.isolative.hrms.common.response.ApiResponse;
import com.isolative.hrms.employee.EmployeeRepository;
import com.isolative.hrms.security.CurrentUser;
import jakarta.validation.Valid;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.bind.annotation.*;

import java.time.Instant;
import java.time.LocalDate;
import java.util.List;

@RestController
@RequestMapping("/api/attendance")
public class AttendanceController {
    private final AttendanceService attendanceService;
    private final AttendanceRepositories.CorrectionRepository correctionRepo;
    private final EmployeeRepository employeeRepo;
    private final CurrentUser currentUser;

    public AttendanceController(AttendanceService attendanceService,
                                AttendanceRepositories.CorrectionRepository correctionRepo,
                                EmployeeRepository employeeRepo,
                                CurrentUser currentUser) {
        this.attendanceService = attendanceService;
        this.correctionRepo = correctionRepo;
        this.employeeRepo = employeeRepo;
        this.currentUser = currentUser;
    }

    public record AttendanceDto(
            Long id, Long employeeId, String employeeCode, String employeeName,
            LocalDate attendanceDate, String shiftName,
            Instant checkInTime, Instant checkOutTime,
            int breakMinutes, int workedMinutes, int overtimeMinutes,
            int lateMinutes, int earlyDepartureMinutes,
            String status, String source, String remarks
    ) {}

    public record CorrectionDto(
            Long id, Long employeeId, String employeeCode, String employeeName,
            LocalDate attendanceDate, Instant requestedCheckIn, Instant requestedCheckOut,
            String reason, String status, String reviewComment
    ) {}

    public record CorrectionRequest(
            @NotNull LocalDate attendanceDate,
            Instant requestedCheckIn,
            Instant requestedCheckOut,
            @NotBlank String reason
    ) {}

    public record ReviewCorrectionRequest(boolean approve, String comment) {}

    @PostMapping("/check-in")
    public ApiResponse<AttendanceDto> checkIn() {
        return ApiResponse.ok("Check-in recorded", toDto(attendanceService.checkIn()));
    }

    @PostMapping("/check-out")
    public ApiResponse<AttendanceDto> checkOut(@RequestParam(defaultValue = "30") int breakMinutes) {
        return ApiResponse.ok("Check-out recorded", toDto(attendanceService.checkOut(breakMinutes)));
    }

    @GetMapping("/monthly")
    @Transactional(readOnly = true)
    public ApiResponse<List<AttendanceDto>> monthly(@RequestParam int year, @RequestParam int month) {
        return ApiResponse.ok(attendanceService.getMyMonthlyAttendance(year, month).stream().map(this::toDto).toList());
    }

    @GetMapping("/team")
    @PreAuthorize("hasAnyRole('SUPER_ADMIN','HR_MANAGER','DEPARTMENT_MANAGER')")
    @Transactional(readOnly = true)
    public ApiResponse<List<AttendanceDto>> team(@RequestParam(required = false) LocalDate date) {
        LocalDate target = date != null ? date : LocalDate.now(attendanceService.companyZone());
        return ApiResponse.ok(attendanceService.getTeamAttendance(target).stream().map(this::toDto).toList());
    }

    @PostMapping("/corrections")
    public ApiResponse<CorrectionDto> submitCorrection(@Valid @RequestBody CorrectionRequest req) {
        return ApiResponse.ok("Correction request submitted",
                toCorrectionDto(attendanceService.requestCorrection(req.attendanceDate(), req.requestedCheckIn(), req.requestedCheckOut(), req.reason())));
    }

    @GetMapping("/corrections/my")
    @Transactional(readOnly = true)
    public ApiResponse<List<CorrectionDto>> myCorrections() {
        var emp = employeeRepo.findByUserId(currentUser.get().getId()).orElse(null);
        if (emp == null) return ApiResponse.ok(List.of());
        return ApiResponse.ok(correctionRepo.findByEmployeeIdOrderByCreatedAtDesc(emp.getId()).stream().map(this::toCorrectionDto).toList());
    }

    @GetMapping("/corrections")
    @PreAuthorize("hasAnyRole('SUPER_ADMIN','HR_MANAGER','DEPARTMENT_MANAGER')")
    @Transactional(readOnly = true)
    public ApiResponse<List<CorrectionDto>> listCorrections(@RequestParam(required = false) String status) {
        List<AttendanceCorrection> list = (status != null && !status.isBlank())
                ? correctionRepo.findByStatusOrderByCreatedAtDesc(status.trim().toUpperCase())
                : correctionRepo.findAllByOrderByCreatedAtDesc();
        return ApiResponse.ok(list.stream().map(this::toCorrectionDto).toList());
    }

    @PutMapping("/corrections/{id}/review")
    @PreAuthorize("hasAnyRole('SUPER_ADMIN','HR_MANAGER','DEPARTMENT_MANAGER')")
    public ApiResponse<CorrectionDto> reviewCorrection(@PathVariable Long id,
                                                       @RequestBody ReviewCorrectionRequest req) {
        return ApiResponse.ok("Correction reviewed",
                toCorrectionDto(attendanceService.reviewCorrection(id, req.approve(), req.comment())));
    }

    private AttendanceDto toDto(AttendanceRecord r) {
        return new AttendanceDto(
                r.getId(), r.getEmployee().getId(), r.getEmployee().getEmployeeCode(), r.getEmployee().getFullName(),
                r.getAttendanceDate(), r.getShift() != null ? r.getShift().getName() : null,
                r.getCheckInTime(), r.getCheckOutTime(), r.getBreakMinutes(), r.getWorkedMinutes(),
                r.getOvertimeMinutes(), r.getLateMinutes(), r.getEarlyDepartureMinutes(),
                r.getStatus(), r.getSource(), r.getRemarks()
        );
    }

    private CorrectionDto toCorrectionDto(AttendanceCorrection c) {
        return new CorrectionDto(
                c.getId(), c.getEmployee().getId(), c.getEmployee().getEmployeeCode(), c.getEmployee().getFullName(),
                c.getAttendanceDate(), c.getRequestedCheckIn(), c.getRequestedCheckOut(),
                c.getReason(), c.getStatus(), c.getReviewComment()
        );
    }
}
