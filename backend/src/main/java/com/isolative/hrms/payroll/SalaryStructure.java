package com.isolative.hrms.payroll;

import com.isolative.hrms.employee.Employee;
import jakarta.persistence.*;
import java.math.BigDecimal;
import java.time.Instant;
import java.time.LocalDate;

@Entity
@Table(name = "salary_structures")
public class SalaryStructure {
    @Id @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "employee_id", nullable = false)
    private Employee employee;

    @Column(name = "effective_from", nullable = false)
    private LocalDate effectiveFrom;

    @Column(name = "effective_to")
    private LocalDate effectiveTo;

    @Column(name = "basic_salary", nullable = false, precision = 15, scale = 2)
    private BigDecimal basicSalary;

    @Column(nullable = false, precision = 15, scale = 2)
    private BigDecimal hra = BigDecimal.ZERO;

    @Column(name = "conveyance_allowance", nullable = false, precision = 15, scale = 2)
    private BigDecimal conveyanceAllowance = BigDecimal.ZERO;

    @Column(name = "other_allowances", nullable = false, precision = 15, scale = 2)
    private BigDecimal otherAllowances = BigDecimal.ZERO;

    @Column(name = "pf_applicable", nullable = false)
    private boolean pfApplicable = true;

    @Column(name = "esi_applicable", nullable = false)
    private boolean esiApplicable = false;

    @Column(name = "pt_applicable", nullable = false)
    private boolean ptApplicable = true;

    @Column(name = "tds_monthly_override", precision = 15, scale = 2)
    private BigDecimal tdsMonthlyOverride;

    @Column(name = "gross_monthly_ctc", nullable = false, precision = 15, scale = 2)
    private BigDecimal grossMonthlyCtc;

    @ManyToOne(fetch = FetchType.EAGER)
    @JoinColumn(name = "statutory_rule_id")
    private StatutoryRule statutoryRule;

    @Column(nullable = false)
    private boolean active = true;

    @Column(name = "created_at", nullable = false, updatable = false)
    private Instant createdAt = Instant.now();

    public Long getId() { return id; }
    public Employee getEmployee() { return employee; }
    public void setEmployee(Employee employee) { this.employee = employee; }
    public LocalDate getEffectiveFrom() { return effectiveFrom; }
    public void setEffectiveFrom(LocalDate effectiveFrom) { this.effectiveFrom = effectiveFrom; }
    public LocalDate getEffectiveTo() { return effectiveTo; }
    public void setEffectiveTo(LocalDate effectiveTo) { this.effectiveTo = effectiveTo; }
    public BigDecimal getBasicSalary() { return basicSalary; }
    public void setBasicSalary(BigDecimal basicSalary) { this.basicSalary = basicSalary; }
    public BigDecimal getHra() { return hra; }
    public void setHra(BigDecimal hra) { this.hra = hra; }
    public BigDecimal getConveyanceAllowance() { return conveyanceAllowance; }
    public void setConveyanceAllowance(BigDecimal conveyanceAllowance) { this.conveyanceAllowance = conveyanceAllowance; }
    public BigDecimal getOtherAllowances() { return otherAllowances; }
    public void setOtherAllowances(BigDecimal otherAllowances) { this.otherAllowances = otherAllowances; }
    public boolean isPfApplicable() { return pfApplicable; }
    public void setPfApplicable(boolean pfApplicable) { this.pfApplicable = pfApplicable; }
    public boolean isEsiApplicable() { return esiApplicable; }
    public void setEsiApplicable(boolean esiApplicable) { this.esiApplicable = esiApplicable; }
    public boolean isPtApplicable() { return ptApplicable; }
    public void setPtApplicable(boolean ptApplicable) { this.ptApplicable = ptApplicable; }
    public BigDecimal getTdsMonthlyOverride() { return tdsMonthlyOverride; }
    public void setTdsMonthlyOverride(BigDecimal tdsMonthlyOverride) { this.tdsMonthlyOverride = tdsMonthlyOverride; }
    public BigDecimal getGrossMonthlyCtc() { return grossMonthlyCtc; }
    public void setGrossMonthlyCtc(BigDecimal grossMonthlyCtc) { this.grossMonthlyCtc = grossMonthlyCtc; }
    public StatutoryRule getStatutoryRule() { return statutoryRule; }
    public void setStatutoryRule(StatutoryRule statutoryRule) { this.statutoryRule = statutoryRule; }
    public boolean isActive() { return active; }
    public void setActive(boolean active) { this.active = active; }
}
