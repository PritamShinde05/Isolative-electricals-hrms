package com.isolative.hrms.payroll;

import jakarta.persistence.*;
import java.math.BigDecimal;
import java.time.Instant;
import java.time.LocalDate;

@Entity
@Table(name = "statutory_rules")
public class StatutoryRule {
    @Id @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(name = "rule_code", nullable = false, length = 40)
    private String ruleCode;

    @Column(name = "rule_name", nullable = false, length = 120)
    private String ruleName;

    @Column(name = "effective_from", nullable = false)
    private LocalDate effectiveFrom;

    @Column(name = "effective_to")
    private LocalDate effectiveTo;

    @Column(name = "employee_pf_rate", nullable = false, precision = 6, scale = 4)
    private BigDecimal employeePfRate = new BigDecimal("0.1200");

    @Column(name = "employer_pf_rate", nullable = false, precision = 6, scale = 4)
    private BigDecimal employerPfRate = new BigDecimal("0.1200");

    @Column(name = "pf_wage_ceiling", nullable = false, precision = 15, scale = 2)
    private BigDecimal pfWageCeiling = new BigDecimal("15000.00");

    @Column(name = "esi_employee_rate", nullable = false, precision = 6, scale = 4)
    private BigDecimal esiEmployeeRate = new BigDecimal("0.0075");

    @Column(name = "esi_employer_rate", nullable = false, precision = 6, scale = 4)
    private BigDecimal esiEmployerRate = new BigDecimal("0.0325");

    @Column(name = "esi_gross_ceiling", nullable = false, precision = 15, scale = 2)
    private BigDecimal esiGrossCeiling = new BigDecimal("21000.00");

    @Column(name = "professional_tax_flat", nullable = false, precision = 15, scale = 2)
    private BigDecimal professionalTaxFlat = new BigDecimal("200.00");

    @Column(name = "professional_tax_threshold", nullable = false, precision = 15, scale = 2)
    private BigDecimal professionalTaxThreshold = new BigDecimal("10000.00");

    @Column(name = "tds_annual_exemption", nullable = false, precision = 15, scale = 2)
    private BigDecimal tdsAnnualExemption = new BigDecimal("700000.00");

    @Column(name = "tds_flat_rate", nullable = false, precision = 6, scale = 4)
    private BigDecimal tdsFlatRate = new BigDecimal("0.1000");

    @Column(nullable = false)
    private boolean active = true;

    @Column(length = 500)
    private String notes;

    @Column(name = "created_at", nullable = false, updatable = false)
    private Instant createdAt = Instant.now();

    public Long getId() { return id; }
    public String getRuleCode() { return ruleCode; }
    public void setRuleCode(String ruleCode) { this.ruleCode = ruleCode; }
    public String getRuleName() { return ruleName; }
    public void setRuleName(String ruleName) { this.ruleName = ruleName; }
    public LocalDate getEffectiveFrom() { return effectiveFrom; }
    public void setEffectiveFrom(LocalDate effectiveFrom) { this.effectiveFrom = effectiveFrom; }
    public LocalDate getEffectiveTo() { return effectiveTo; }
    public void setEffectiveTo(LocalDate effectiveTo) { this.effectiveTo = effectiveTo; }
    public BigDecimal getEmployeePfRate() { return employeePfRate; }
    public void setEmployeePfRate(BigDecimal employeePfRate) { this.employeePfRate = employeePfRate; }
    public BigDecimal getEmployerPfRate() { return employerPfRate; }
    public void setEmployerPfRate(BigDecimal employerPfRate) { this.employerPfRate = employerPfRate; }
    public BigDecimal getPfWageCeiling() { return pfWageCeiling; }
    public void setPfWageCeiling(BigDecimal pfWageCeiling) { this.pfWageCeiling = pfWageCeiling; }
    public BigDecimal getEsiEmployeeRate() { return esiEmployeeRate; }
    public void setEsiEmployeeRate(BigDecimal esiEmployeeRate) { this.esiEmployeeRate = esiEmployeeRate; }
    public BigDecimal getEsiEmployerRate() { return esiEmployerRate; }
    public void setEsiEmployerRate(BigDecimal esiEmployerRate) { this.esiEmployerRate = esiEmployerRate; }
    public BigDecimal getEsiGrossCeiling() { return esiGrossCeiling; }
    public void setEsiGrossCeiling(BigDecimal esiGrossCeiling) { this.esiGrossCeiling = esiGrossCeiling; }
    public BigDecimal getProfessionalTaxFlat() { return professionalTaxFlat; }
    public void setProfessionalTaxFlat(BigDecimal professionalTaxFlat) { this.professionalTaxFlat = professionalTaxFlat; }
    public BigDecimal getProfessionalTaxThreshold() { return professionalTaxThreshold; }
    public void setProfessionalTaxThreshold(BigDecimal professionalTaxThreshold) { this.professionalTaxThreshold = professionalTaxThreshold; }
    public BigDecimal getTdsAnnualExemption() { return tdsAnnualExemption; }
    public void setTdsAnnualExemption(BigDecimal tdsAnnualExemption) { this.tdsAnnualExemption = tdsAnnualExemption; }
    public BigDecimal getTdsFlatRate() { return tdsFlatRate; }
    public void setTdsFlatRate(BigDecimal tdsFlatRate) { this.tdsFlatRate = tdsFlatRate; }
    public boolean isActive() { return active; }
    public void setActive(boolean active) { this.active = active; }
    public String getNotes() { return notes; }
    public void setNotes(String notes) { this.notes = notes; }
}
