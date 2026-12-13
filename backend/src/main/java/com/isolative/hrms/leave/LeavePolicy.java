package com.isolative.hrms.leave;

import jakarta.persistence.*;
import java.math.BigDecimal;
import java.time.Instant;

@Entity
@Table(name = "leave_policies")
public class LeavePolicy {
    @Id @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(nullable = false, length = 120)
    private String name;

    @ManyToOne(fetch = FetchType.EAGER, optional = false)
    @JoinColumn(name = "leave_type_id", nullable = false)
    private LeaveType leaveType;

    @Column(name = "employee_category", length = 60)
    private String employeeCategory;

    @Column(name = "annual_entitlement", nullable = false, precision = 5, scale = 2)
    private BigDecimal annualEntitlement;

    @Column(name = "accrual_frequency", nullable = false, length = 30)
    private String accrualFrequency = "ANNUAL";

    @Column(name = "require_manager_approval", nullable = false)
    private boolean requireManagerApproval = true;

    @Column(name = "require_hr_approval", nullable = false)
    private boolean requireHrApproval = false;

    @Column(name = "min_notice_days", nullable = false)
    private int minNoticeDays = 0;

    @Column(nullable = false)
    private boolean active = true;

    @Column(name = "created_at", nullable = false, updatable = false)
    private Instant createdAt = Instant.now();

    public Long getId() { return id; }
    public String getName() { return name; }
    public void setName(String name) { this.name = name; }
    public LeaveType getLeaveType() { return leaveType; }
    public void setLeaveType(LeaveType leaveType) { this.leaveType = leaveType; }
    public String getEmployeeCategory() { return employeeCategory; }
    public void setEmployeeCategory(String employeeCategory) { this.employeeCategory = employeeCategory; }
    public BigDecimal getAnnualEntitlement() { return annualEntitlement; }
    public void setAnnualEntitlement(BigDecimal annualEntitlement) { this.annualEntitlement = annualEntitlement; }
    public String getAccrualFrequency() { return accrualFrequency; }
    public void setAccrualFrequency(String accrualFrequency) { this.accrualFrequency = accrualFrequency; }
    public boolean isRequireManagerApproval() { return requireManagerApproval; }
    public void setRequireManagerApproval(boolean requireManagerApproval) { this.requireManagerApproval = requireManagerApproval; }
    public boolean isRequireHrApproval() { return requireHrApproval; }
    public void setRequireHrApproval(boolean requireHrApproval) { this.requireHrApproval = requireHrApproval; }
    public int getMinNoticeDays() { return minNoticeDays; }
    public void setMinNoticeDays(int minNoticeDays) { this.minNoticeDays = minNoticeDays; }
    public boolean isActive() { return active; }
    public void setActive(boolean active) { this.active = active; }
}
