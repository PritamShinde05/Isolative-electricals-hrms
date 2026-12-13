package com.isolative.hrms.leave;

import jakarta.persistence.*;
import java.math.BigDecimal;
import java.time.Instant;

@Entity
@Table(name = "leave_types")
public class LeaveType {
    @Id @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(nullable = false, unique = true, length = 30)
    private String code;

    @Column(nullable = false, length = 100)
    private String name;

    @Column(nullable = false)
    private boolean paid = true;

    @Column(name = "allow_half_day", nullable = false)
    private boolean allowHalfDay = true;

    @Column(name = "requires_document", nullable = false)
    private boolean requiresDocument = false;

    @Column(name = "default_annual_quota", nullable = false, precision = 5, scale = 2)
    private BigDecimal defaultAnnualQuota = BigDecimal.ZERO;

    @Column(name = "carry_forward_allowed", nullable = false)
    private boolean carryForwardAllowed = false;

    @Column(name = "max_carry_forward", nullable = false, precision = 5, scale = 2)
    private BigDecimal maxCarryForward = BigDecimal.ZERO;

    @Column(nullable = false)
    private boolean active = true;

    @Column(name = "created_at", nullable = false, updatable = false)
    private Instant createdAt = Instant.now();

    public Long getId() { return id; }
    public String getCode() { return code; }
    public void setCode(String code) { this.code = code; }
    public String getName() { return name; }
    public void setName(String name) { this.name = name; }
    public boolean isPaid() { return paid; }
    public void setPaid(boolean paid) { this.paid = paid; }
    public boolean isAllowHalfDay() { return allowHalfDay; }
    public void setAllowHalfDay(boolean allowHalfDay) { this.allowHalfDay = allowHalfDay; }
    public boolean isRequiresDocument() { return requiresDocument; }
    public void setRequiresDocument(boolean requiresDocument) { this.requiresDocument = requiresDocument; }
    public BigDecimal getDefaultAnnualQuota() { return defaultAnnualQuota; }
    public void setDefaultAnnualQuota(BigDecimal defaultAnnualQuota) { this.defaultAnnualQuota = defaultAnnualQuota; }
    public boolean isCarryForwardAllowed() { return carryForwardAllowed; }
    public void setCarryForwardAllowed(boolean carryForwardAllowed) { this.carryForwardAllowed = carryForwardAllowed; }
    public BigDecimal getMaxCarryForward() { return maxCarryForward; }
    public void setMaxCarryForward(BigDecimal maxCarryForward) { this.maxCarryForward = maxCarryForward; }
    public boolean isActive() { return active; }
    public void setActive(boolean active) { this.active = active; }
}
