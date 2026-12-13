package com.isolative.hrms.payroll;

import com.isolative.hrms.employee.Employee;
import jakarta.persistence.*;
import java.math.BigDecimal;

@Entity
@Table(name = "payroll_details", uniqueConstraints = @UniqueConstraint(columnNames = {"payroll_run_id", "employee_id"}))
public class PayrollDetail {
    @Id @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "payroll_run_id", nullable = false)
    private PayrollRun payrollRun;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "employee_id", nullable = false)
    private Employee employee;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "salary_structure_id", nullable = false)
    private SalaryStructure salaryStructure;

    @Column(name = "working_days", nullable = false)
    private int workingDays;

    @Column(name = "payable_days", nullable = false, precision = 5, scale = 2)
    private BigDecimal payableDays;

    @Column(name = "lwp_days", nullable = false, precision = 5, scale = 2)
    private BigDecimal lwpDays = BigDecimal.ZERO;

    @Column(name = "basic_pay", nullable = false, precision = 15, scale = 2)
    private BigDecimal basicPay;

    @Column(name = "hra_pay", nullable = false, precision = 15, scale = 2)
    private BigDecimal hraPay;

    @Column(name = "conveyance_pay", nullable = false, precision = 15, scale = 2)
    private BigDecimal conveyancePay;

    @Column(name = "other_allowances_pay", nullable = false, precision = 15, scale = 2)
    private BigDecimal otherAllowancesPay;

    @Column(name = "overtime_pay", nullable = false, precision = 15, scale = 2)
    private BigDecimal overtimePay = BigDecimal.ZERO;

    @Column(name = "bonus_pay", nullable = false, precision = 15, scale = 2)
    private BigDecimal bonusPay = BigDecimal.ZERO;

    @Column(name = "gross_earnings", nullable = false, precision = 15, scale = 2)
    private BigDecimal grossEarnings;

    @Column(name = "employee_pf", nullable = false, precision = 15, scale = 2)
    private BigDecimal employeePf = BigDecimal.ZERO;

    @Column(name = "employer_pf", nullable = false, precision = 15, scale = 2)
    private BigDecimal employerPf = BigDecimal.ZERO;

    @Column(name = "employee_esi", nullable = false, precision = 15, scale = 2)
    private BigDecimal employeeEsi = BigDecimal.ZERO;

    @Column(name = "employer_esi", nullable = false, precision = 15, scale = 2)
    private BigDecimal employerEsi = BigDecimal.ZERO;

    @Column(name = "professional_tax", nullable = false, precision = 15, scale = 2)
    private BigDecimal professionalTax = BigDecimal.ZERO;

    @Column(name = "tds_deduction", nullable = false, precision = 15, scale = 2)
    private BigDecimal tdsDeduction = BigDecimal.ZERO;

    @Column(name = "other_deductions", nullable = false, precision = 15, scale = 2)
    private BigDecimal otherDeductions = BigDecimal.ZERO;

    @Column(name = "total_deductions", nullable = false, precision = 15, scale = 2)
    private BigDecimal totalDeductions;

    @Column(name = "net_salary", nullable = false, precision = 15, scale = 2)
    private BigDecimal netSalary;

    @Column(name = "calculation_breakdown", columnDefinition = "TEXT")
    private String calculationBreakdown;

    public Long getId() { return id; }
    public PayrollRun getPayrollRun() { return payrollRun; }
    public void setPayrollRun(PayrollRun payrollRun) { this.payrollRun = payrollRun; }
    public Employee getEmployee() { return employee; }
    public void setEmployee(Employee employee) { this.employee = employee; }
    public SalaryStructure getSalaryStructure() { return salaryStructure; }
    public void setSalaryStructure(SalaryStructure salaryStructure) { this.salaryStructure = salaryStructure; }
    public int getWorkingDays() { return workingDays; }
    public void setWorkingDays(int workingDays) { this.workingDays = workingDays; }
    public BigDecimal getPayableDays() { return payableDays; }
    public void setPayableDays(BigDecimal payableDays) { this.payableDays = payableDays; }
    public BigDecimal getLwpDays() { return lwpDays; }
    public void setLwpDays(BigDecimal lwpDays) { this.lwpDays = lwpDays; }
    public BigDecimal getBasicPay() { return basicPay; }
    public void setBasicPay(BigDecimal basicPay) { this.basicPay = basicPay; }
    public BigDecimal getHraPay() { return hraPay; }
    public void setHraPay(BigDecimal hraPay) { this.hraPay = hraPay; }
    public BigDecimal getConveyancePay() { return conveyancePay; }
    public void setConveyancePay(BigDecimal conveyancePay) { this.conveyancePay = conveyancePay; }
    public BigDecimal getOtherAllowancesPay() { return otherAllowancesPay; }
    public void setOtherAllowancesPay(BigDecimal otherAllowancesPay) { this.otherAllowancesPay = otherAllowancesPay; }
    public BigDecimal getOvertimePay() { return overtimePay; }
    public void setOvertimePay(BigDecimal overtimePay) { this.overtimePay = overtimePay; }
    public BigDecimal getBonusPay() { return bonusPay; }
    public void setBonusPay(BigDecimal bonusPay) { this.bonusPay = bonusPay; }
    public BigDecimal getGrossEarnings() { return grossEarnings; }
    public void setGrossEarnings(BigDecimal grossEarnings) { this.grossEarnings = grossEarnings; }
    public BigDecimal getEmployeePf() { return employeePf; }
    public void setEmployeePf(BigDecimal employeePf) { this.employeePf = employeePf; }
    public BigDecimal getEmployerPf() { return employerPf; }
    public void setEmployerPf(BigDecimal employerPf) { this.employerPf = employerPf; }
    public BigDecimal getEmployeeEsi() { return employeeEsi; }
    public void setEmployeeEsi(BigDecimal employeeEsi) { this.employeeEsi = employeeEsi; }
    public BigDecimal getEmployerEsi() { return employerEsi; }
    public void setEmployerEsi(BigDecimal employerEsi) { this.employerEsi = employerEsi; }
    public BigDecimal getProfessionalTax() { return professionalTax; }
    public void setProfessionalTax(BigDecimal professionalTax) { this.professionalTax = professionalTax; }
    public BigDecimal getTdsDeduction() { return tdsDeduction; }
    public void setTdsDeduction(BigDecimal tdsDeduction) { this.tdsDeduction = tdsDeduction; }
    public BigDecimal getOtherDeductions() { return otherDeductions; }
    public void setOtherDeductions(BigDecimal otherDeductions) { this.otherDeductions = otherDeductions; }
    public BigDecimal getTotalDeductions() { return totalDeductions; }
    public void setTotalDeductions(BigDecimal totalDeductions) { this.totalDeductions = totalDeductions; }
    public BigDecimal getNetSalary() { return netSalary; }
    public void setNetSalary(BigDecimal netSalary) { this.netSalary = netSalary; }
    public String getCalculationBreakdown() { return calculationBreakdown; }
    public void setCalculationBreakdown(String calculationBreakdown) { this.calculationBreakdown = calculationBreakdown; }
}
