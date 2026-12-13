package com.isolative.hrms.shift;

import com.isolative.hrms.audit.AuditLogService;
import com.isolative.hrms.common.exception.BusinessRuleException;
import com.isolative.hrms.common.exception.ResourceNotFoundException;
import com.isolative.hrms.common.response.ApiResponse;
import com.isolative.hrms.employee.EmployeeRepository;
import com.isolative.hrms.security.CurrentUser;
import jakarta.validation.Valid;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.bind.annotation.*;

import java.time.LocalDate;
import java.time.LocalTime;
import java.util.List;

@RestController
@RequestMapping("/api")
public class ShiftController {
    private final ShiftRepositories.ShiftRepository shiftRepo;
    private final ShiftRepositories.EmployeeShiftRepository empShiftRepo;
    private final ShiftRepositories.HolidayRepository holidayRepo;
    private final EmployeeRepository employeeRepo;
    private final AuditLogService auditLogService;
    private final CurrentUser currentUser;

    public ShiftController(ShiftRepositories.ShiftRepository shiftRepo,
                           ShiftRepositories.EmployeeShiftRepository empShiftRepo,
                           ShiftRepositories.HolidayRepository holidayRepo,
                           EmployeeRepository employeeRepo,
                           AuditLogService auditLogService,
                           CurrentUser currentUser) {
        this.shiftRepo = shiftRepo;
        this.empShiftRepo = empShiftRepo;
        this.holidayRepo = holidayRepo;
        this.employeeRepo = employeeRepo;
        this.auditLogService = auditLogService;
        this.currentUser = currentUser;
    }

    public record ShiftRequest(
            @NotBlank String code, @NotBlank String name, @NotBlank String shiftType,
            @NotNull LocalTime startTime, @NotNull LocalTime endTime,
            @Min(0) int breakMinutes, @Min(0) int graceMinutes, boolean crossMidnight,
            @NotBlank String weeklyOffDays, boolean overtimeAllowed, @Min(60) int standardWorkMinutes
    ) {}

    public record AssignShiftRequest(@NotNull Long employeeId, @NotNull Long shiftId, @NotNull LocalDate effectiveFrom) {}

    public record EmployeeShiftDto(Long id, Long employeeId, String employeeCode, String employeeName,
                                   Long shiftId, String shiftCode, String shiftName,
                                   LocalDate effectiveFrom, LocalDate effectiveTo, boolean active) {}

    public record HolidayRequest(@NotNull LocalDate holidayDate, @NotBlank String name, @NotBlank String holidayType, boolean optionalHoliday, String description) {}

    @GetMapping("/shifts")
    @Transactional(readOnly = true)
    public ApiResponse<List<Shift>> listShifts() {
        return ApiResponse.ok(shiftRepo.findAllByOrderByStartTimeAsc());
    }

    @PostMapping("/shifts")
    @PreAuthorize("hasAnyRole('SUPER_ADMIN','HR_MANAGER')")
    @Transactional
    public ApiResponse<Shift> createShift(@Valid @RequestBody ShiftRequest req) {
        String code = req.code().trim().toUpperCase();
        if (shiftRepo.existsByCode(code)) throw new BusinessRuleException("Shift code already exists: " + code);
        Shift s = new Shift();
        applyShiftFields(s, req, code);
        Shift saved = shiftRepo.save(s);
        auditLogService.record(currentUser.get().getId(), currentUser.get().getUsername(),
                "SHIFT_CREATED", "SHIFT", String.valueOf(saved.getId()), "Created shift " + saved.getName());
        return ApiResponse.ok("Shift created", saved);
    }

    @PutMapping("/shifts/{id}")
    @PreAuthorize("hasAnyRole('SUPER_ADMIN','HR_MANAGER')")
    @Transactional
    public ApiResponse<Shift> updateShift(@PathVariable Long id, @Valid @RequestBody ShiftRequest req) {
        Shift s = shiftRepo.findById(id).orElseThrow(() -> new ResourceNotFoundException("Shift not found"));
        applyShiftFields(s, req, req.code().trim().toUpperCase());
        return ApiResponse.ok("Shift updated", shiftRepo.save(s));
    }

    @PostMapping("/shifts/assign")
    @PreAuthorize("hasAnyRole('SUPER_ADMIN','HR_MANAGER')")
    @Transactional
    public ApiResponse<EmployeeShiftDto> assignShift(@Valid @RequestBody AssignShiftRequest req) {
        var emp = employeeRepo.findById(req.employeeId()).orElseThrow(() -> new ResourceNotFoundException("Employee not found"));
        var shift = shiftRepo.findById(req.shiftId()).orElseThrow(() -> new ResourceNotFoundException("Shift not found"));

        empShiftRepo.findByEmployeeIdOrderByEffectiveFromDesc(emp.getId()).stream()
                .filter(EmployeeShift::isActive)
                .forEach(prev -> {
                    prev.setActive(false);
                    prev.setEffectiveTo(req.effectiveFrom().minusDays(1));
                    empShiftRepo.save(prev);
                });

        EmployeeShift es = new EmployeeShift();
        es.setEmployee(emp);
        es.setShift(shift);
        es.setEffectiveFrom(req.effectiveFrom());
        es.setActive(true);
        EmployeeShift saved = empShiftRepo.save(es);

        auditLogService.record(currentUser.get().getId(), currentUser.get().getUsername(),
                "SHIFT_ASSIGNED", "EMPLOYEE_SHIFT", String.valueOf(saved.getId()),
                "Assigned shift " + shift.getCode() + " to " + emp.getEmployeeCode());
        return ApiResponse.ok("Shift assigned", new EmployeeShiftDto(
                saved.getId(), emp.getId(), emp.getEmployeeCode(), emp.getFullName(),
                shift.getId(), shift.getCode(), shift.getName(),
                saved.getEffectiveFrom(), saved.getEffectiveTo(), saved.isActive()
        ));
    }

    @GetMapping("/shifts/assignments/{employeeId}")
    @Transactional(readOnly = true)
    public ApiResponse<List<EmployeeShiftDto>> employeeAssignments(@PathVariable Long employeeId) {
        return ApiResponse.ok(empShiftRepo.findByEmployeeIdOrderByEffectiveFromDesc(employeeId).stream()
                .map(es -> new EmployeeShiftDto(es.getId(), es.getEmployee().getId(), es.getEmployee().getEmployeeCode(),
                        es.getEmployee().getFullName(), es.getShift().getId(), es.getShift().getCode(),
                        es.getShift().getName(), es.getEffectiveFrom(), es.getEffectiveTo(), es.isActive()))
                .toList());
    }

    @GetMapping("/holidays")
    @Transactional(readOnly = true)
    public ApiResponse<List<Holiday>> listHolidays() {
        return ApiResponse.ok(holidayRepo.findAllByOrderByHolidayDateAsc());
    }

    @PostMapping("/holidays")
    @PreAuthorize("hasAnyRole('SUPER_ADMIN','HR_MANAGER')")
    @Transactional
    public ApiResponse<Holiday> createHoliday(@Valid @RequestBody HolidayRequest req) {
        Holiday h = new Holiday();
        h.setHolidayDate(req.holidayDate());
        h.setName(req.name().trim());
        h.setHolidayType(req.holidayType().trim().toUpperCase());
        h.setOptionalHoliday(req.optionalHoliday());
        h.setDescription(req.description());
        return ApiResponse.ok("Holiday added", holidayRepo.save(h));
    }

    private void applyShiftFields(Shift s, ShiftRequest req, String code) {
        s.setCode(code);
        s.setName(req.name().trim());
        s.setShiftType(req.shiftType().trim().toUpperCase());
        s.setStartTime(req.startTime());
        s.setEndTime(req.endTime());
        s.setBreakMinutes(req.breakMinutes());
        s.setGraceMinutes(req.graceMinutes());
        s.setCrossMidnight(req.crossMidnight());
        s.setWeeklyOffDays(req.weeklyOffDays().trim().toUpperCase());
        s.setOvertimeAllowed(req.overtimeAllowed());
        s.setStandardWorkMinutes(req.standardWorkMinutes());
    }
}
