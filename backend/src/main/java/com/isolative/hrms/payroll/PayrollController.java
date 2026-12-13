package com.isolative.hrms.payroll;

import com.isolative.hrms.common.exception.BusinessRuleException;
import com.isolative.hrms.common.exception.ResourceNotFoundException;
import com.isolative.hrms.common.response.ApiResponse;
import com.isolative.hrms.document.FileVaultService;
import com.isolative.hrms.employee.EmployeeRepository;
import com.isolative.hrms.security.CurrentUser;
import jakarta.validation.Valid;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import org.springframework.core.io.Resource;
import org.springframework.http.HttpHeaders;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.AccessDeniedException;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.bind.annotation.*;

import java.math.BigDecimal;
import java.time.Instant;
import java.time.LocalDate;
import java.util.List;
import java.util.Objects;

@RestController
@RequestMapping("/api/payroll")
public class PayrollController {
    private final PayrollService payrollService;
    private final PayrollRepositories.ComponentRepository componentRepo;
    private final PayrollRepositories.StatutoryRuleRepository statutoryRepo;
    private final PayrollRepositories.SalaryStructureRepository structureRepo;
    private final PayrollRepositories.PayrollRunRepository runRepo;
    private final PayrollRepositories.PayrollDetailRepository detailRepo;
    private final PayrollRepositories.AdjustmentRepository adjustmentRepo;
    private final PayrollRepositories.PayslipRepository payslipRepo;
    private final EmployeeRepository employeeRepo;
    private final FileVaultService fileVaultService;
    private final CurrentUser currentUser;

    public PayrollController(PayrollService payrollService,
                             PayrollRepositories.ComponentRepository componentRepo,
                             PayrollRepositories.StatutoryRuleRepository statutoryRepo,
                             PayrollRepositories.SalaryStructureRepository structureRepo,
                             PayrollRepositories.PayrollRunRepository runRepo,
                             PayrollRepositories.PayrollDetailRepository detailRepo,
                             PayrollRepositories.AdjustmentRepository adjustmentRepo,
                             PayrollRepositories.PayslipRepository payslipRepo,
                             EmployeeRepository employeeRepo,
                             FileVaultService fileVaultService,
                             CurrentUser currentUser) {
        this.payrollService = payrollService;
        this.componentRepo = componentRepo;
        this.statutoryRepo = statutoryRepo;
        this.structureRepo = structureRepo;
        this.runRepo = runRepo;
        this.detailRepo = detailRepo;
        this.adjustmentRepo = adjustmentRepo;
        this.payslipRepo = payslipRepo;
        this.employeeRepo = employeeRepo;
        this.fileVaultService = fileVaultService;
        this.currentUser = currentUser;
    }

    public record ComponentRequest(@NotBlank String code, @NotBlank String name, @NotBlank String componentType,
                                   @NotBlank String calculationMode, BigDecimal percentageOfBasic, boolean taxable) {}

    public record StatutoryRuleRequest(
            @NotBlank String ruleCode, @NotBlank String ruleName, @NotNull LocalDate effectiveFrom,
            @NotNull BigDecimal employeePfRate, @NotNull BigDecimal employerPfRate, @NotNull BigDecimal pfWageCeiling,
            @NotNull BigDecimal esiEmployeeRate, @NotNull BigDecimal esiEmployerRate, @NotNull BigDecimal esiGrossCeiling,
            @NotNull BigDecimal professionalTaxFlat, @NotNull BigDecimal professionalTaxThreshold,
            @NotNull BigDecimal tdsAnnualExemption, @NotNull BigDecimal tdsFlatRate, String notes
    ) {}

    public record SalaryStructureRequest(
            @NotNull Long employeeId, @NotNull LocalDate effectiveFrom,
            @NotNull BigDecimal basicSalary, @NotNull BigDecimal hra,
            @NotNull BigDecimal conveyanceAllowance, @NotNull BigDecimal otherAllowances,
            boolean pfApplicable, boolean esiApplicable, boolean ptApplicable,
            BigDecimal tdsMonthlyOverride, Long statutoryRuleId, String reason
    ) {}

    public record SalaryStructureDto(
            Long id, Long employeeId, String employeeCode, String employeeName,
            LocalDate effectiveFrom, BigDecimal basicSalary, BigDecimal hra,
            BigDecimal conveyanceAllowance, BigDecimal otherAllowances, BigDecimal grossMonthlyCtc,
            boolean pfApplicable, boolean esiApplicable, boolean ptApplicable, boolean active
    ) {}

    public record ProcessPayrollRequest(@NotNull Integer year, @NotNull Integer month) {}
    public record AdjustmentRequest(@NotNull Long payrollRunId, @NotNull Long employeeId, @NotBlank String adjustmentType, @NotNull BigDecimal amount, @NotBlank String reason) {}

    public record PayrollDetailDto(
            Long id, Long employeeId, String employeeCode, String employeeName, String departmentName,
            int workingDays, BigDecimal payableDays, BigDecimal lwpDays,
            BigDecimal basicPay, BigDecimal hraPay, BigDecimal conveyancePay, BigDecimal otherAllowancesPay,
            BigDecimal overtimePay, BigDecimal bonusPay, BigDecimal grossEarnings,
            BigDecimal employeePf, BigDecimal employerPf, BigDecimal employeeEsi, BigDecimal employerEsi,
            BigDecimal professionalTax, BigDecimal tdsDeduction, BigDecimal otherDeductions,
            BigDecimal totalDeductions, BigDecimal netSalary, String calculationBreakdown
    ) {}

    public record PayslipDto(
            Long id, String payslipNumber, int payrollYear, int payrollMonth, String periodLabel,
            Long employeeId, String employeeCode, String employeeName,
            BigDecimal grossEarnings, BigDecimal totalDeductions, BigDecimal netSalary,
            Instant generatedAt
    ) {}

    @GetMapping("/components")
    @PreAuthorize("hasAnyRole('SUPER_ADMIN','FINANCE_OFFICER')")
    @Transactional(readOnly = true)
    public ApiResponse<List<SalaryComponent>> listComponents() {
        return ApiResponse.ok(componentRepo.findAllByOrderByComponentTypeAscNameAsc());
    }

    @PostMapping("/components")
    @PreAuthorize("hasAnyRole('SUPER_ADMIN','FINANCE_OFFICER')")
    @Transactional
    public ApiResponse<SalaryComponent> createComponent(@Valid @RequestBody ComponentRequest req) {
        String code = req.code().trim().toUpperCase();
        if (componentRepo.existsByCode(code)) throw new BusinessRuleException("Component code already exists: " + code);
        SalaryComponent sc = new SalaryComponent();
        sc.setCode(code);
        sc.setName(req.name().trim());
        sc.setComponentType(req.componentType().trim().toUpperCase());
        sc.setCalculationMode(req.calculationMode().trim().toUpperCase());
        sc.setPercentageOfBasic(req.percentageOfBasic() != null ? req.percentageOfBasic() : BigDecimal.ZERO);
        sc.setTaxable(req.taxable());
        return ApiResponse.ok("Salary component created", componentRepo.save(sc));
    }

    @GetMapping("/statutory-rules")
    @PreAuthorize("hasAnyRole('SUPER_ADMIN','FINANCE_OFFICER')")
    @Transactional(readOnly = true)
    public ApiResponse<List<StatutoryRule>> listStatutoryRules() {
        return ApiResponse.ok(statutoryRepo.findAllByOrderByEffectiveFromDesc());
    }

    @PostMapping("/statutory-rules")
    @PreAuthorize("hasAnyRole('SUPER_ADMIN','FINANCE_OFFICER')")
    @Transactional
    public ApiResponse<StatutoryRule> createStatutoryRule(@Valid @RequestBody StatutoryRuleRequest req) {
        StatutoryRule sr = new StatutoryRule();
        sr.setRuleCode(req.ruleCode().trim().toUpperCase());
        sr.setRuleName(req.ruleName().trim());
        sr.setEffectiveFrom(req.effectiveFrom());
        sr.setEmployeePfRate(req.employeePfRate());
        sr.setEmployerPfRate(req.employerPfRate());
        sr.setPfWageCeiling(req.pfWageCeiling());
        sr.setEsiEmployeeRate(req.esiEmployeeRate());
        sr.setEsiEmployerRate(req.esiEmployerRate());
        sr.setEsiGrossCeiling(req.esiGrossCeiling());
        sr.setProfessionalTaxFlat(req.professionalTaxFlat());
        sr.setProfessionalTaxThreshold(req.professionalTaxThreshold());
        sr.setTdsAnnualExemption(req.tdsAnnualExemption());
        sr.setTdsFlatRate(req.tdsFlatRate());
        sr.setNotes(req.notes());
        return ApiResponse.ok("Statutory rule created", statutoryRepo.save(sr));
    }

    @GetMapping("/structures")
    @PreAuthorize("hasAnyRole('SUPER_ADMIN','FINANCE_OFFICER')")
    @Transactional(readOnly = true)
    public ApiResponse<List<SalaryStructureDto>> listStructures() {
        return ApiResponse.ok(structureRepo.findByActiveTrue().stream().map(s -> new SalaryStructureDto(
                s.getId(), s.getEmployee().getId(), s.getEmployee().getEmployeeCode(), s.getEmployee().getFullName(),
                s.getEffectiveFrom(), s.getBasicSalary(), s.getHra(), s.getConveyanceAllowance(), s.getOtherAllowances(),
                s.getGrossMonthlyCtc(), s.isPfApplicable(), s.isEsiApplicable(), s.isPtApplicable(), s.isActive()
        )).toList());
    }

    @PostMapping("/structures")
    @PreAuthorize("hasAnyRole('SUPER_ADMIN','FINANCE_OFFICER')")
    public ApiResponse<SalaryStructureDto> saveStructure(@Valid @RequestBody SalaryStructureRequest req) {
        SalaryStructure s = payrollService.saveSalaryStructure(
                req.employeeId(), req.effectiveFrom(), req.basicSalary(), req.hra(),
                req.conveyanceAllowance(), req.otherAllowances(),
                req.pfApplicable(), req.esiApplicable(), req.ptApplicable(),
                req.tdsMonthlyOverride(), req.statutoryRuleId(), req.reason()
        );
        return ApiResponse.ok("Salary structure saved", new SalaryStructureDto(
                s.getId(), s.getEmployee().getId(), s.getEmployee().getEmployeeCode(), s.getEmployee().getFullName(),
                s.getEffectiveFrom(), s.getBasicSalary(), s.getHra(), s.getConveyanceAllowance(), s.getOtherAllowances(),
                s.getGrossMonthlyCtc(), s.isPfApplicable(), s.isEsiApplicable(), s.isPtApplicable(), s.isActive()
        ));
    }

    @PostMapping("/process")
    @PreAuthorize("hasAnyRole('SUPER_ADMIN','FINANCE_OFFICER')")
    public ApiResponse<PayrollRun> process(@Valid @RequestBody ProcessPayrollRequest req) {
        return ApiResponse.ok("Monthly payroll processed", payrollService.processMonthlyPayroll(req.year(), req.month()));
    }

    @PostMapping("/adjustments")
    @PreAuthorize("hasAnyRole('SUPER_ADMIN','FINANCE_OFFICER')")
    @Transactional
    public ApiResponse<PayrollAdjustment> addAdjustment(@Valid @RequestBody AdjustmentRequest req) {
        PayrollRun run = runRepo.findById(req.payrollRunId()).orElseThrow(() -> new ResourceNotFoundException("Payroll run not found"));
        if ("LOCKED".equals(run.getStatus())) throw new BusinessRuleException("Cannot adjust a locked payroll run.");
        var emp = employeeRepo.findById(req.employeeId()).orElseThrow(() -> new ResourceNotFoundException("Employee not found"));
        PayrollAdjustment adj = new PayrollAdjustment();
        adj.setPayrollRun(run);
        adj.setEmployee(emp);
        adj.setAdjustmentType(req.adjustmentType().trim().toUpperCase());
        adj.setAmount(req.amount());
        adj.setReason(req.reason().trim());
        adj.setCreatedBy(currentUser.get().getUsername());
        return ApiResponse.ok("Adjustment recorded; recalculate payroll to apply.", adjustmentRepo.save(adj));
    }

    @GetMapping("/history")
    @PreAuthorize("hasAnyRole('SUPER_ADMIN','FINANCE_OFFICER')")
    @Transactional(readOnly = true)
    public ApiResponse<List<PayrollRun>> history() {
        return ApiResponse.ok(runRepo.findAllByOrderByPayrollYearDescPayrollMonthDesc());
    }

    @GetMapping("/runs/{runId}/details")
    @PreAuthorize("hasAnyRole('SUPER_ADMIN','FINANCE_OFFICER')")
    @Transactional(readOnly = true)
    public ApiResponse<List<PayrollDetailDto>> runDetails(@PathVariable Long runId) {
        return ApiResponse.ok(detailRepo.findByPayrollRunIdOrderByEmployeeFullNameAsc(runId).stream().map(d -> new PayrollDetailDto(
                d.getId(), d.getEmployee().getId(), d.getEmployee().getEmployeeCode(), d.getEmployee().getFullName(),
                d.getEmployee().getDepartment() != null ? d.getEmployee().getDepartment().getName() : null,
                d.getWorkingDays(), d.getPayableDays(), d.getLwpDays(), d.getBasicPay(), d.getHraPay(),
                d.getConveyancePay(), d.getOtherAllowancesPay(), d.getOvertimePay(), d.getBonusPay(),
                d.getGrossEarnings(), d.getEmployeePf(), d.getEmployerPf(), d.getEmployeeEsi(), d.getEmployerEsi(),
                d.getProfessionalTax(), d.getTdsDeduction(), d.getOtherDeductions(), d.getTotalDeductions(),
                d.getNetSalary(), d.getCalculationBreakdown()
        )).toList());
    }

    @PutMapping("/runs/{runId}/status")
    @PreAuthorize("hasAnyRole('SUPER_ADMIN','FINANCE_OFFICER')")
    public ApiResponse<PayrollRun> updateRunStatus(@PathVariable Long runId, @RequestParam String status) {
        return ApiResponse.ok("Payroll run status updated", payrollService.advanceStatus(runId, status));
    }

    @GetMapping("/my-payslips")
    @Transactional(readOnly = true)
    public ApiResponse<List<PayslipDto>> myPayslips() {
        var emp = employeeRepo.findByUserId(currentUser.get().getId()).orElse(null);
        if (emp == null) return ApiResponse.ok(List.of());
        return ApiResponse.ok(payslipRepo.findByEmployeeIdOrderByPayrollYearDescPayrollMonthDesc(emp.getId()).stream()
                .map(p -> new PayslipDto(
                        p.getId(), p.getPayslipNumber(), p.getPayrollYear(), p.getPayrollMonth(),
                        p.getPayrollDetail().getPayrollRun().getPeriodLabel(),
                        p.getEmployee().getId(), p.getEmployee().getEmployeeCode(), p.getEmployee().getFullName(),
                        p.getPayrollDetail().getGrossEarnings(), p.getPayrollDetail().getTotalDeductions(),
                        p.getPayrollDetail().getNetSalary(), p.getGeneratedAt()
                )).toList());
    }

    @GetMapping("/payslips/{payslipId}/download")
    @Transactional(readOnly = true)
    public ResponseEntity<Resource> downloadPayslip(@PathVariable Long payslipId) {
        Payslip ps = payslipRepo.findById(payslipId).orElseThrow(() -> new ResourceNotFoundException("Payslip not found"));
        boolean isFinanceOrAdmin = currentUser.hasAnyRole("SUPER_ADMIN", "FINANCE_OFFICER");
        boolean isOwner = ps.getEmployee().getUser() != null
                && Objects.equals(ps.getEmployee().getUser().getId(), currentUser.get().getId());
        if (!isFinanceOrAdmin && !isOwner) {
            throw new AccessDeniedException("You are not authorized to download another employee's payslip.");
        }
        Resource resource = fileVaultService.loadAsResource(ps.getStoragePath());
        return ResponseEntity.ok()
                .header(HttpHeaders.CONTENT_DISPOSITION, "attachment; filename=\"" + ps.getPayslipNumber() + ".pdf\"")
                .contentType(MediaType.APPLICATION_PDF)
                .body(resource);
    }
}
