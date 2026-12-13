package com.isolative.hrms.payroll;

import com.isolative.hrms.attendance.AttendanceRecord;
import com.isolative.hrms.attendance.AttendanceRepositories;
import com.isolative.hrms.audit.AuditLogService;
import com.isolative.hrms.common.exception.BusinessRuleException;
import com.isolative.hrms.common.exception.ResourceNotFoundException;
import com.isolative.hrms.employee.Employee;
import com.isolative.hrms.employee.EmployeeRepository;
import com.isolative.hrms.leave.LeaveRepositories;
import com.isolative.hrms.leave.LeaveRequest;
import com.isolative.hrms.notification.NotificationService;
import com.isolative.hrms.security.CurrentUser;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.math.BigDecimal;
import java.math.RoundingMode;
import java.time.Instant;
import java.time.LocalDate;
import java.time.YearMonth;
import java.util.List;

@Service
public class PayrollService {
    private static final BigDecimal ONE_HUNDRED = new BigDecimal("100");
    private static final BigDecimal TWELVE = new BigDecimal("12");

    private final PayrollRepositories.StatutoryRuleRepository statutoryRepo;
    private final PayrollRepositories.SalaryStructureRepository structureRepo;
    private final PayrollRepositories.RevisionRepository revisionRepo;
    private final PayrollRepositories.PayrollRunRepository runRepo;
    private final PayrollRepositories.PayrollDetailRepository detailRepo;
    private final PayrollRepositories.AdjustmentRepository adjustmentRepo;
    private final PayrollRepositories.PayslipRepository payslipRepo;
    private final EmployeeRepository employeeRepo;
    private final AttendanceRepositories.RecordRepository attendanceRepo;
    private final LeaveRepositories.LeaveRequestRepository leaveRequestRepo;
    private final PayslipPdfService payslipPdfService;
    private final NotificationService notificationService;
    private final AuditLogService auditLogService;
    private final CurrentUser currentUser;

    public PayrollService(PayrollRepositories.StatutoryRuleRepository statutoryRepo,
                          PayrollRepositories.SalaryStructureRepository structureRepo,
                          PayrollRepositories.RevisionRepository revisionRepo,
                          PayrollRepositories.PayrollRunRepository runRepo,
                          PayrollRepositories.PayrollDetailRepository detailRepo,
                          PayrollRepositories.AdjustmentRepository adjustmentRepo,
                          PayrollRepositories.PayslipRepository payslipRepo,
                          EmployeeRepository employeeRepo,
                          AttendanceRepositories.RecordRepository attendanceRepo,
                          LeaveRepositories.LeaveRequestRepository leaveRequestRepo,
                          PayslipPdfService payslipPdfService,
                          NotificationService notificationService,
                          AuditLogService auditLogService,
                          CurrentUser currentUser) {
        this.statutoryRepo = statutoryRepo;
        this.structureRepo = structureRepo;
        this.revisionRepo = revisionRepo;
        this.runRepo = runRepo;
        this.detailRepo = detailRepo;
        this.adjustmentRepo = adjustmentRepo;
        this.payslipRepo = payslipRepo;
        this.employeeRepo = employeeRepo;
        this.attendanceRepo = attendanceRepo;
        this.leaveRequestRepo = leaveRequestRepo;
        this.payslipPdfService = payslipPdfService;
        this.notificationService = notificationService;
        this.auditLogService = auditLogService;
        this.currentUser = currentUser;
    }

    @Transactional
    public SalaryStructure saveSalaryStructure(Long employeeId, LocalDate effectiveFrom,
                                               BigDecimal basic, BigDecimal hra, BigDecimal conveyance, BigDecimal otherAllowances,
                                               boolean pfApplicable, boolean esiApplicable, boolean ptApplicable,
                                               BigDecimal tdsOverride, Long statutoryRuleId, String reason) {
        Employee emp = employeeRepo.findById(employeeId).orElseThrow(() -> new ResourceNotFoundException("Employee not found"));
        StatutoryRule rule = statutoryRuleId != null
                ? statutoryRepo.findById(statutoryRuleId).orElseThrow(() -> new ResourceNotFoundException("Statutory rule not found"))
                : statutoryRepo.findEffectiveRules(effectiveFrom).stream().findFirst()
                .orElseThrow(() -> new BusinessRuleException("No active statutory rule configured for effective date " + effectiveFrom + ". Please configure Statutory Rules first."));

        BigDecimal newGross = scale(basic.add(hra).add(conveyance).add(otherAllowances));

        var prevOpt = structureRepo.findFirstByEmployeeIdAndActiveTrueOrderByEffectiveFromDesc(employeeId);
        if (prevOpt.isPresent()) {
            SalaryStructure prev = prevOpt.get();
            prev.setActive(false);
            prev.setEffectiveTo(effectiveFrom.minusDays(1));
            structureRepo.save(prev);

            SalaryRevisionHistory rev = new SalaryRevisionHistory();
            rev.setEmployee(emp);
            rev.setPreviousGross(prev.getGrossMonthlyCtc());
            rev.setNewGross(newGross);
            rev.setEffectiveDate(effectiveFrom);
            rev.setReason(reason != null ? reason : "Salary structure update");
            rev.setRevisedBy(currentUser.get().getUsername());
            revisionRepo.save(rev);
        }

        SalaryStructure ss = new SalaryStructure();
        ss.setEmployee(emp);
        ss.setEffectiveFrom(effectiveFrom);
        ss.setBasicSalary(scale(basic));
        ss.setHra(scale(hra));
        ss.setConveyanceAllowance(scale(conveyance));
        ss.setOtherAllowances(scale(otherAllowances));
        ss.setPfApplicable(pfApplicable);
        ss.setEsiApplicable(esiApplicable);
        ss.setPtApplicable(ptApplicable);
        ss.setTdsMonthlyOverride(tdsOverride != null ? scale(tdsOverride) : null);
        ss.setGrossMonthlyCtc(newGross);
        ss.setStatutoryRule(rule);
        ss.setActive(true);
        SalaryStructure saved = structureRepo.save(ss);

        auditLogService.record(currentUser.get().getId(), currentUser.get().getUsername(),
                "SALARY_STRUCTURE_SAVED", "SALARY_STRUCTURE", String.valueOf(saved.getId()),
                "Configured salary structure for " + emp.getEmployeeCode() + " gross=" + newGross);
        return saved;
    }

    @Transactional
    public PayrollRun processMonthlyPayroll(int year, int month) {
        YearMonth ym = YearMonth.of(year, month);
        LocalDate periodStart = ym.atDay(1);
        LocalDate periodEnd = ym.atEndOfMonth();
        int daysInMonth = ym.lengthOfMonth();

        var existingRun = runRepo.findByPayrollYearAndPayrollMonth(year, month);
        if (existingRun.isPresent()) {
            String st = existingRun.get().getStatus();
            if ("APPROVED".equals(st) || "LOCKED".equals(st)) {
                throw new BusinessRuleException("Payroll for " + ym + " is already " + st + " and cannot be overwritten.");
            }
        }

        PayrollRun run = existingRun.orElseGet(() -> {
            PayrollRun r = new PayrollRun();
            r.setPayrollYear(year);
            r.setPayrollMonth(month);
            r.setPeriodLabel(ym.getMonth().name() + " " + year);
            r.setCreatedBy(currentUser.get().getUsername());
            return runRepo.save(r);
        });

        List<Employee> activeEmployees = employeeRepo.findByActiveTrue();
        BigDecimal sumGross = BigDecimal.ZERO;
        BigDecimal sumDeductions = BigDecimal.ZERO;
        BigDecimal sumNet = BigDecimal.ZERO;
        int processedCount = 0;

        for (Employee emp : activeEmployees) {
            SalaryStructure ss = structureRepo.findFirstByEmployeeIdAndActiveTrueOrderByEffectiveFromDesc(emp.getId()).orElse(null);
            if (ss == null || ss.getEffectiveFrom().isAfter(periodEnd)) {
                continue;
            }
            StatutoryRule rule = ss.getStatutoryRule() != null ? ss.getStatutoryRule()
                    : statutoryRepo.findEffectiveRules(periodEnd).stream().findFirst()
                    .orElseThrow(() -> new BusinessRuleException("No active statutory rule found for " + periodEnd));

            BigDecimal lwpDays = computeLwpDays(emp.getId(), periodStart, periodEnd);
            BigDecimal totalMonthDays = BigDecimal.valueOf(daysInMonth);
            BigDecimal payableDays = totalMonthDays.subtract(lwpDays).max(BigDecimal.ZERO);
            BigDecimal proration = payableDays.divide(totalMonthDays, 6, RoundingMode.HALF_UP);

            BigDecimal basicPay = scale(ss.getBasicSalary().multiply(proration));
            BigDecimal hraPay = scale(ss.getHra().multiply(proration));
            BigDecimal convPay = scale(ss.getConveyanceAllowance().multiply(proration));
            BigDecimal otherPay = scale(ss.getOtherAllowances().multiply(proration));

            List<PayrollAdjustment> adjustments = adjustmentRepo.findByPayrollRunId(run.getId()).stream()
                    .filter(a -> a.getEmployee().getId().equals(emp.getId()))
                    .toList();

            BigDecimal bonusPay = adjustments.stream()
                    .filter(a -> "BONUS".equals(a.getAdjustmentType()))
                    .map(PayrollAdjustment::getAmount).reduce(BigDecimal.ZERO, BigDecimal::add);
            BigDecimal overtimePay = adjustments.stream()
                    .filter(a -> "OVERTIME".equals(a.getAdjustmentType()))
                    .map(PayrollAdjustment::getAmount).reduce(BigDecimal.ZERO, BigDecimal::add);
            BigDecimal otherDedAdj = adjustments.stream()
                    .filter(a -> "DEDUCTION".equals(a.getAdjustmentType()))
                    .map(PayrollAdjustment::getAmount).reduce(BigDecimal.ZERO, BigDecimal::add);

            BigDecimal grossEarnings = scale(basicPay.add(hraPay).add(convPay).add(otherPay).add(overtimePay).add(bonusPay));

            BigDecimal empPf = BigDecimal.ZERO;
            BigDecimal empyrPf = BigDecimal.ZERO;
            if (ss.isPfApplicable()) {
                BigDecimal pfWage = basicPay.min(rule.getPfWageCeiling());
                empPf = scale(pfWage.multiply(rule.getEmployeePfRate()));
                empyrPf = scale(pfWage.multiply(rule.getEmployerPfRate()));
            }

            BigDecimal empEsi = BigDecimal.ZERO;
            BigDecimal empyrEsi = BigDecimal.ZERO;
            if (ss.isEsiApplicable() && grossEarnings.compareTo(rule.getEsiGrossCeiling()) <= 0) {
                empEsi = scale(grossEarnings.multiply(rule.getEsiEmployeeRate()));
                empyrEsi = scale(grossEarnings.multiply(rule.getEsiEmployerRate()));
            }

            BigDecimal pt = BigDecimal.ZERO;
            if (ss.isPtApplicable() && grossEarnings.compareTo(rule.getProfessionalTaxThreshold()) >= 0) {
                pt = scale(rule.getProfessionalTaxFlat());
            }

            BigDecimal tds = BigDecimal.ZERO;
            if (ss.getTdsMonthlyOverride() != null) {
                tds = scale(ss.getTdsMonthlyOverride());
            } else {
                BigDecimal annualized = grossEarnings.multiply(TWELVE);
                if (annualized.compareTo(rule.getTdsAnnualExemption()) > 0) {
                    BigDecimal taxableAnnual = annualized.subtract(rule.getTdsAnnualExemption());
                    tds = scale(taxableAnnual.multiply(rule.getTdsFlatRate()).divide(TWELVE, 2, RoundingMode.HALF_UP));
                }
            }

            BigDecimal totalDeductions = scale(empPf.add(empEsi).add(pt).add(tds).add(otherDedAdj));
            BigDecimal netSalary = scale(grossEarnings.subtract(totalDeductions).max(BigDecimal.ZERO));

            PayrollDetail detail = detailRepo.findByPayrollRunIdAndEmployeeId(run.getId(), emp.getId())
                    .orElseGet(PayrollDetail::new);
            detail.setPayrollRun(run);
            detail.setEmployee(emp);
            detail.setSalaryStructure(ss);
            detail.setWorkingDays(daysInMonth);
            detail.setPayableDays(payableDays);
            detail.setLwpDays(lwpDays);
            detail.setBasicPay(basicPay);
            detail.setHraPay(hraPay);
            detail.setConveyancePay(convPay);
            detail.setOtherAllowancesPay(otherPay);
            detail.setOvertimePay(scale(overtimePay));
            detail.setBonusPay(scale(bonusPay));
            detail.setGrossEarnings(grossEarnings);
            detail.setEmployeePf(empPf);
            detail.setEmployerPf(empyrPf);
            detail.setEmployeeEsi(empEsi);
            detail.setEmployerEsi(empyrEsi);
            detail.setProfessionalTax(pt);
            detail.setTdsDeduction(tds);
            detail.setOtherDeductions(scale(otherDedAdj));
            detail.setTotalDeductions(totalDeductions);
            detail.setNetSalary(netSalary);
            detail.setCalculationBreakdown(String.format(
                    "Rule=%s | Payable=%.2f/%d | Proration=%.4f | Gross=%.2f | PF=%.2f | ESI=%.2f | PT=%.2f | TDS=%.2f | Net=%.2f",
                    rule.getRuleCode(), payableDays, daysInMonth, proration, grossEarnings, empPf, empEsi, pt, tds, netSalary));
            detailRepo.save(detail);

            sumGross = sumGross.add(grossEarnings);
            sumDeductions = sumDeductions.add(totalDeductions);
            sumNet = sumNet.add(netSalary);
            processedCount++;
        }

        if (processedCount == 0) {
            throw new BusinessRuleException("No active employees with configured salary structures found for " + ym + ".");
        }

        run.setStatus("CALCULATED");
        run.setTotalEmployees(processedCount);
        run.setTotalGross(scale(sumGross));
        run.setTotalDeductions(scale(sumDeductions));
        run.setTotalNetPay(scale(sumNet));
        PayrollRun savedRun = runRepo.save(run);

        auditLogService.record(currentUser.get().getId(), currentUser.get().getUsername(),
                "PAYROLL_PROCESSED", "PAYROLL_RUN", String.valueOf(savedRun.getId()),
                "Processed payroll for " + savedRun.getPeriodLabel() + " employees=" + processedCount + " net=" + savedRun.getTotalNetPay());
        return savedRun;
    }

    @Transactional
    public PayrollRun advanceStatus(Long runId, String targetStatus) {
        PayrollRun run = runRepo.findById(runId).orElseThrow(() -> new ResourceNotFoundException("Payroll run not found"));
        String target = targetStatus.trim().toUpperCase();
        String current = run.getStatus();

        boolean valid = ("CALCULATED".equals(current) && "REVIEWED".equals(target))
                || ("REVIEWED".equals(current) && "APPROVED".equals(target))
                || ("CALCULATED".equals(current) && "APPROVED".equals(target))
                || ("APPROVED".equals(current) && "LOCKED".equals(target));
        if (!valid) {
            throw new BusinessRuleException("Invalid payroll workflow transition from " + current + " to " + target);
        }

        run.setStatus(target);
        if ("APPROVED".equals(target)) {
            run.setApprovedBy(currentUser.get().getUsername());
            run.setApprovedAt(Instant.now());
        }
        if ("LOCKED".equals(target)) {
            run.setLockedAt(Instant.now());
            generatePayslipsForRun(run);
        }

        PayrollRun saved = runRepo.save(run);
        auditLogService.record(currentUser.get().getId(), currentUser.get().getUsername(),
                "PAYROLL_STATUS_" + target, "PAYROLL_RUN", String.valueOf(saved.getId()),
                "Payroll run " + saved.getPeriodLabel() + " moved to " + target);
        return saved;
    }

    private void generatePayslipsForRun(PayrollRun run) {
        List<PayrollDetail> details = detailRepo.findByPayrollRunIdOrderByEmployeeFullNameAsc(run.getId());
        for (PayrollDetail d : details) {
            Payslip ps = payslipRepo.findByPayrollDetailId(d.getId()).orElseGet(() -> {
                Payslip p = new Payslip();
                p.setPayrollDetail(d);
                p.setEmployee(d.getEmployee());
                p.setPayrollYear(run.getPayrollYear());
                p.setPayrollMonth(run.getPayrollMonth());
                p.setPayslipNumber(String.format("PSL-%d%02d-%s", run.getPayrollYear(), run.getPayrollMonth(), d.getEmployee().getEmployeeCode()));
                return p;
            });
            String pdfPath = payslipPdfService.generateAndStorePayslipPdf(ps, d);
            ps.setStoragePath(pdfPath);
            payslipRepo.save(ps);

            if (d.getEmployee().getUser() != null) {
                notificationService.notifyUser(
                        d.getEmployee().getUser().getId(),
                        "Payslip Published",
                        "Your payslip for " + run.getPeriodLabel() + " is now available for download.",
                        "PAYSLIP_READY", "PAYSLIP", String.valueOf(ps.getId())
                );
            }
        }
    }

    private BigDecimal computeLwpDays(Long employeeId, LocalDate start, LocalDate end) {
        BigDecimal lwp = BigDecimal.ZERO;
        List<LeaveRequest> approvedLeaves = leaveRequestRepo.findByEmployeeIdOrderByCreatedAtDesc(employeeId).stream()
                .filter(lr -> "APPROVED".equals(lr.getStatus()) && !lr.getLeaveType().isPaid())
                .filter(lr -> !lr.getEndDate().isBefore(start) && !lr.getStartDate().isAfter(end))
                .toList();
        for (LeaveRequest lr : approvedLeaves) {
            lwp = lwp.add(lr.getTotalDays());
        }
        long absentCount = attendanceRepo.findByEmployeeIdAndAttendanceDateBetweenOrderByAttendanceDateDesc(employeeId, start, end)
                .stream().filter(a -> "ABSENT".equals(a.getStatus())).count();
        return lwp.add(BigDecimal.valueOf(absentCount));
    }

    private BigDecimal scale(BigDecimal val) {
        return val.setScale(2, RoundingMode.HALF_UP);
    }
}
