package com.isolative.hrms.payroll;

import com.isolative.hrms.employee.Employee;
import jakarta.persistence.*;
import java.math.BigDecimal;
import java.time.Instant;
import java.time.LocalDate;

@Entity
@Table(name = "salary_revision_history")
public class SalaryRevisionHistory {
    @Id @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;
    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "employee_id", nullable = false)
    private Employee employee;
    @Column(name = "previous_gross", nullable = false, precision = 15, scale = 2)
    private BigDecimal previousGross;
    @Column(name = "new_gross", nullable = false, precision = 15, scale = 2)
    private BigDecimal newGross;
    @Column(name = "effective_date", nullable = false)
    private LocalDate effectiveDate;
    private String reason;
    @Column(name = "revised_by", nullable = false, length = 100)
    private String revisedBy;
    @Column(name = "created_at", nullable = false, updatable = false)
    private Instant createdAt = Instant.now();

    public Long getId() { return id; }
    public void setEmployee(Employee employee) { this.employee = employee; }
    public Employee getEmployee() { return employee; }
    public BigDecimal getPreviousGross() { return previousGross; }
    public void setPreviousGross(BigDecimal previousGross) { this.previousGross = previousGross; }
    public BigDecimal getNewGross() { return newGross; }
    public void setNewGross(BigDecimal newGross) { this.newGross = newGross; }
    public LocalDate getEffectiveDate() { return effectiveDate; }
    public void setEffectiveDate(LocalDate effectiveDate) { this.effectiveDate = effectiveDate; }
    public String getReason() { return reason; }
    public void setReason(String reason) { this.reason = reason; }
    public String getRevisedBy() { return revisedBy; }
    public void setRevisedBy(String revisedBy) { this.revisedBy = revisedBy; }
}
