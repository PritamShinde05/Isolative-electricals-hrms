package com.isolative.hrms.attendance;

import com.isolative.hrms.audit.AuditLogService;
import com.isolative.hrms.common.exception.BusinessRuleException;
import com.isolative.hrms.common.exception.ResourceNotFoundException;
import com.isolative.hrms.department.Department;
import com.isolative.hrms.department.DepartmentRepository;
import com.isolative.hrms.employee.Employee;
import com.isolative.hrms.employee.EmployeeRepository;
import com.isolative.hrms.security.CurrentUser;
import com.isolative.hrms.shift.EmployeeShift;
import com.isolative.hrms.shift.Shift;
import com.isolative.hrms.shift.ShiftRepositories;
import com.isolative.hrms.user.SystemSetting;
import com.isolative.hrms.user.SystemSettingRepository;
import org.springframework.security.access.AccessDeniedException;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.*;
import java.util.List;
import java.util.Objects;

@Service
public class AttendanceService {
    private final AttendanceRepositories.RecordRepository recordRepo;
    private final AttendanceRepositories.CorrectionRepository correctionRepo;
    private final EmployeeRepository employeeRepo;
    private final DepartmentRepository departmentRepo;
    private final ShiftRepositories.EmployeeShiftRepository empShiftRepo;
    private final SystemSettingRepository settingRepo;
    private final AuditLogService auditLogService;
    private final CurrentUser currentUser;

    public AttendanceService(AttendanceRepositories.RecordRepository recordRepo,
                             AttendanceRepositories.CorrectionRepository correctionRepo,
                             EmployeeRepository employeeRepo,
                             DepartmentRepository departmentRepo,
                             ShiftRepositories.EmployeeShiftRepository empShiftRepo,
                             SystemSettingRepository settingRepo,
                             AuditLogService auditLogService,
                             CurrentUser currentUser) {
        this.recordRepo = recordRepo;
        this.correctionRepo = correctionRepo;
        this.employeeRepo = employeeRepo;
        this.departmentRepo = departmentRepo;
        this.empShiftRepo = empShiftRepo;
        this.settingRepo = settingRepo;
        this.auditLogService = auditLogService;
        this.currentUser = currentUser;
    }

    public ZoneId companyZone() {
        String tz = settingRepo.findBySettingKey("company.timezone")
                .map(SystemSetting::getSettingValue).orElse("Asia/Kolkata");
        return ZoneId.of(tz);
    }

    @Transactional
    public AttendanceRecord checkIn() {
        Employee emp = employeeRepo.findByUserId(currentUser.get().getId())
                .orElseThrow(() -> new BusinessRuleException("No employee record is linked to your account."));
        ZoneId zone = companyZone();
        Instant now = Instant.now();
        LocalDate today = now.atZone(zone).toLocalDate();

        AttendanceRecord existing = recordRepo.findByEmployeeIdAndAttendanceDate(emp.getId(), today).orElse(null);
        if (existing != null && existing.getCheckInTime() != null) {
            throw new BusinessRuleException("Check-in has already been recorded for " + today + ".");
        }
        if (existing != null && "ON_LEAVE".equals(existing.getStatus())) {
            throw new BusinessRuleException("Cannot check in on an approved leave date.");
        }

        AttendanceRecord record = existing != null ? existing : new AttendanceRecord();
        record.setEmployee(emp);
        record.setAttendanceDate(today);
        record.setCheckInTime(now);
        record.setSource("MANUAL");
        record.setStatus("PRESENT");
        assignShiftAndCompute(record, emp.getId(), today, zone);
        AttendanceRecord saved = recordRepo.save(record);

        auditLogService.record(currentUser.get().getId(), currentUser.get().getUsername(),
                "ATTENDANCE_CHECK_IN", "ATTENDANCE", String.valueOf(saved.getId()),
                "Manual check-in at " + now);
        return saved;
    }

    @Transactional
    public AttendanceRecord checkOut(int breakMinutes) {
        Employee emp = employeeRepo.findByUserId(currentUser.get().getId())
                .orElseThrow(() -> new BusinessRuleException("No employee record is linked to your account."));
        ZoneId zone = companyZone();
        Instant now = Instant.now();
        LocalDate today = now.atZone(zone).toLocalDate();

        AttendanceRecord record = recordRepo.findByEmployeeIdAndAttendanceDate(emp.getId(), today)
                .orElseThrow(() -> new BusinessRuleException("Cannot check out without checking in first."));
        if (record.getCheckInTime() == null) {
            throw new BusinessRuleException("Cannot check out without a valid check-in timestamp.");
        }
        if (record.getCheckOutTime() != null) {
            throw new BusinessRuleException("Check-out has already been recorded for " + today + ".");
        }
        if (now.isBefore(record.getCheckInTime())) {
            throw new BusinessRuleException("Check-out timestamp cannot precede check-in.");
        }

        record.setCheckOutTime(now);
        record.setBreakMinutes(Math.max(0, breakMinutes));
        assignShiftAndCompute(record, emp.getId(), today, zone);
        AttendanceRecord saved = recordRepo.save(record);

        auditLogService.record(currentUser.get().getId(), currentUser.get().getUsername(),
                "ATTENDANCE_CHECK_OUT", "ATTENDANCE", String.valueOf(saved.getId()),
                "Manual check-out at " + now + ", workedMinutes=" + saved.getWorkedMinutes());
        return saved;
    }

    @Transactional
    public AttendanceRecord recordBiometricPunch(Employee emp, Instant punchTime, String punchType, ZoneId zone) {
        LocalDate attDate = punchTime.atZone(zone).toLocalDate();
        AttendanceRecord record = recordRepo.findByEmployeeIdAndAttendanceDate(emp.getId(), attDate)
                .orElseGet(() -> {
                    AttendanceRecord r = new AttendanceRecord();
                    r.setEmployee(emp);
                    r.setAttendanceDate(attDate);
                    r.setSource("BIOMETRIC");
                    r.setStatus("PRESENT");
                    return r;
                });

        if ("OUT".equalsIgnoreCase(punchType)) {
            if (record.getCheckOutTime() == null || punchTime.isAfter(record.getCheckOutTime())) {
                record.setCheckOutTime(punchTime);
            }
        } else {
            if (record.getCheckInTime() == null || punchTime.isBefore(record.getCheckInTime())) {
                record.setCheckInTime(punchTime);
            }
        }
        record.setSource("BIOMETRIC");
        assignShiftAndCompute(record, emp.getId(), attDate, zone);
        return recordRepo.save(record);
    }

    public void assignShiftAndCompute(AttendanceRecord record, Long employeeId, LocalDate date, ZoneId zone) {
        Shift shift = record.getShift();
        if (shift == null) {
            List<EmployeeShift> shifts = empShiftRepo.findActiveForDate(employeeId, date);
            if (!shifts.isEmpty()) {
                shift = shifts.get(0).getShift();
                record.setShift(shift);
            }
        }
        computeMetrics(record, shift, zone);
    }

    public void computeMetrics(AttendanceRecord record, Shift shift, ZoneId zone) {
        if ("ON_LEAVE".equals(record.getStatus())) return;

        int standardMinutes = shift != null ? shift.getStandardWorkMinutes() : 480;
        int defaultBreak = shift != null ? shift.getBreakMinutes() : 30;

        if (record.getCheckInTime() != null && shift != null) {
            ZonedDateTime shiftStart = ZonedDateTime.of(record.getAttendanceDate(), shift.getStartTime(), zone);
            ZonedDateTime graceEnd = shiftStart.plusMinutes(shift.getGraceMinutes());
            ZonedDateTime checkInZdt = record.getCheckInTime().atZone(zone);
            if (checkInZdt.isAfter(graceEnd)) {
                record.setLateMinutes((int) Duration.between(shiftStart, checkInZdt).toMinutes());
            } else {
                record.setLateMinutes(0);
            }
        }

        if (record.getCheckInTime() != null && record.getCheckOutTime() != null) {
            long totalMinutes = Duration.between(record.getCheckInTime(), record.getCheckOutTime()).toMinutes();
            int effectiveBreak = record.getBreakMinutes() > 0 ? record.getBreakMinutes() : (totalMinutes > 240 ? defaultBreak : 0);
            int netWorked = (int) Math.max(0, totalMinutes - effectiveBreak);
            record.setBreakMinutes(effectiveBreak);
            record.setWorkedMinutes(netWorked);

            if (shift != null) {
                LocalDate endDate = shift.isCrossMidnight() ? record.getAttendanceDate().plusDays(1) : record.getAttendanceDate();
                ZonedDateTime shiftEnd = ZonedDateTime.of(endDate, shift.getEndTime(), zone);
                ZonedDateTime checkOutZdt = record.getCheckOutTime().atZone(zone);
                if (checkOutZdt.isBefore(shiftEnd)) {
                    record.setEarlyDepartureMinutes((int) Duration.between(checkOutZdt, shiftEnd).toMinutes());
                } else {
                    record.setEarlyDepartureMinutes(0);
                }
                if (shift.isOvertimeAllowed() && netWorked > standardMinutes) {
                    record.setOvertimeMinutes(netWorked - standardMinutes);
                } else {
                    record.setOvertimeMinutes(0);
                }
            }

            if (netWorked < standardMinutes / 4) {
                record.setStatus("ABSENT");
            } else if (netWorked < (standardMinutes * 3) / 4) {
                record.setStatus("HALF_DAY");
            } else {
                record.setStatus("PRESENT");
            }
        }
    }

    @Transactional(readOnly = true)
    public List<AttendanceRecord> getMyMonthlyAttendance(int year, int month) {
        Employee emp = employeeRepo.findByUserId(currentUser.get().getId())
                .orElseThrow(() -> new ResourceNotFoundException("Employee profile not found"));
        LocalDate start = LocalDate.of(year, month, 1);
        LocalDate end = start.withDayOfMonth(start.lengthOfMonth());
        return recordRepo.findByEmployeeIdAndAttendanceDateBetweenOrderByAttendanceDateDesc(emp.getId(), start, end);
    }

    @Transactional(readOnly = true)
    public List<AttendanceRecord> getTeamAttendance(LocalDate date) {
        if (currentUser.hasAnyRole("SUPER_ADMIN", "HR_MANAGER")) {
            return recordRepo.findByAttendanceDateOrderByEmployeeFullNameAsc(date);
        }
        Employee mgr = employeeRepo.findByUserId(currentUser.get().getId())
                .orElseThrow(() -> new AccessDeniedException("Manager profile not found"));
        List<Long> deptIds = departmentRepo.findByHeadEmployeeId(mgr.getId()).stream().map(Department::getId).toList();
        return recordRepo.findTeamForDate(mgr.getId(), deptIds.isEmpty() ? List.of(-1L) : deptIds, date);
    }

    @Transactional
    public AttendanceCorrection requestCorrection(LocalDate date, Instant checkIn, Instant checkOut, String reason) {
        Employee emp = employeeRepo.findByUserId(currentUser.get().getId())
                .orElseThrow(() -> new ResourceNotFoundException("Employee profile not found"));
        if (checkIn != null && checkOut != null && checkOut.isBefore(checkIn)) {
            throw new BusinessRuleException("Requested check-out cannot be earlier than check-in.");
        }
        AttendanceCorrection corr = new AttendanceCorrection();
        corr.setEmployee(emp);
        corr.setAttendanceDate(date);
        corr.setAttendanceRecord(recordRepo.findByEmployeeIdAndAttendanceDate(emp.getId(), date).orElse(null));
        corr.setRequestedCheckIn(checkIn);
        corr.setRequestedCheckOut(checkOut);
        corr.setReason(reason);
        corr.setStatus("PENDING");
        return correctionRepo.save(corr);
    }

    @Transactional
    public AttendanceCorrection reviewCorrection(Long correctionId, boolean approve, String comment) {
        AttendanceCorrection corr = correctionRepo.findById(correctionId)
                .orElseThrow(() -> new ResourceNotFoundException("Correction request not found"));
        if (!"PENDING".equals(corr.getStatus())) {
            throw new BusinessRuleException("Correction request has already been processed.");
        }
        if (currentUser.hasRole("DEPARTMENT_MANAGER") && !currentUser.hasAnyRole("SUPER_ADMIN", "HR_MANAGER")) {
            Employee mgr = employeeRepo.findByUserId(currentUser.get().getId())
                    .orElseThrow(() -> new AccessDeniedException("Manager profile not found"));
            boolean isDirect = corr.getEmployee().getReportingManager() != null
                    && Objects.equals(corr.getEmployee().getReportingManager().getId(), mgr.getId());
            if (!isDirect) {
                throw new AccessDeniedException("Managers may only review corrections for their assigned team.");
            }
        }

        corr.setStatus(approve ? "APPROVED" : "REJECTED");
        corr.setReviewedByUserId(currentUser.get().getId());
        corr.setReviewComment(comment);
        corr.setReviewedAt(Instant.now());

        if (approve) {
            AttendanceRecord rec = corr.getAttendanceRecord();
            if (rec == null) {
                rec = recordRepo.findByEmployeeIdAndAttendanceDate(corr.getEmployee().getId(), corr.getAttendanceDate())
                        .orElseGet(() -> {
                            AttendanceRecord r = new AttendanceRecord();
                            r.setEmployee(corr.getEmployee());
                            r.setAttendanceDate(corr.getAttendanceDate());
                            return r;
                        });
            }
            if (corr.getRequestedCheckIn() != null) rec.setCheckInTime(corr.getRequestedCheckIn());
            if (corr.getRequestedCheckOut() != null) rec.setCheckOutTime(corr.getRequestedCheckOut());
            rec.setSource("CORRECTED");
            rec.setRemarks("Approved correction: " + corr.getReason());
            assignShiftAndCompute(rec, corr.getEmployee().getId(), corr.getAttendanceDate(), companyZone());
            recordRepo.save(rec);
            corr.setAttendanceRecord(rec);
        }

        AttendanceCorrection saved = correctionRepo.save(corr);
        auditLogService.record(currentUser.get().getId(), currentUser.get().getUsername(),
                approve ? "ATTENDANCE_CORRECTION_APPROVED" : "ATTENDANCE_CORRECTION_REJECTED",
                "ATTENDANCE_CORRECTION", String.valueOf(saved.getId()),
                "Reviewed correction for " + corr.getEmployee().getEmployeeCode());
        return saved;
    }
}
