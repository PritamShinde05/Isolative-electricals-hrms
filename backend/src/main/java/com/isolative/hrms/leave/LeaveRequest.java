package com.isolative.hrms.leave;

import com.isolative.hrms.employee.Employee;
import jakarta.persistence.*;
import java.math.BigDecimal;
import java.time.Instant;
import java.time.LocalDate;

@Entity
@Table(name = "leave_requests")
public class LeaveRequest {
    @Id @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "employee_id", nullable = false)
    private Employee employee;

    @ManyToOne(fetch = FetchType.EAGER, optional = false)
    @JoinColumn(name = "leave_type_id", nullable = false)
    private LeaveType leaveType;

    @Column(name = "start_date", nullable = false)
    private LocalDate startDate;

    @Column(name = "end_date", nullable = false)
    private LocalDate endDate;

    @Column(name = "partial_day", nullable = false)
    private boolean partialDay = false;

    @Column(name = "half_day_session", length = 20)
    private String halfDaySession;

    @Column(name = "total_days", nullable = false, precision = 5, scale = 2)
    private BigDecimal totalDays;

    @Column(nullable = false, length = 500)
    private String reason;

    @Column(name = "supporting_doc_id")
    private Long supportingDocId;

    @Column(nullable = false, length = 40)
    private String status = "PENDING_MANAGER";

    @Column(name = "current_approver_role", length = 50)
    private String currentApproverRole = "DEPARTMENT_MANAGER";

    @Column(name = "created_at", nullable = false, updatable = false)
    private Instant createdAt = Instant.now();

    @Column(name = "updated_at", nullable = false)
    private Instant updatedAt = Instant.now();

    @PreUpdate public void onUpdate() { this.updatedAt = Instant.now(); }

    public Long getId() { return id; }
    public Employee getEmployee() { return employee; }
    public void setEmployee(Employee employee) { this.employee = employee; }
    public LeaveType getLeaveType() { return leaveType; }
    public void setLeaveType(LeaveType leaveType) { this.leaveType = leaveType; }
    public LocalDate getStartDate() { return startDate; }
    public void setStartDate(LocalDate startDate) { this.startDate = startDate; }
    public LocalDate getEndDate() { return endDate; }
    public void setEndDate(LocalDate endDate) { this.endDate = endDate; }
    public boolean isPartialDay() { return partialDay; }
    public void setPartialDay(boolean partialDay) { this.partialDay = partialDay; }
    public String getHalfDaySession() { return halfDaySession; }
    public void setHalfDaySession(String halfDaySession) { this.halfDaySession = halfDaySession; }
    public BigDecimal getTotalDays() { return totalDays; }
    public void setTotalDays(BigDecimal totalDays) { this.totalDays = totalDays; }
    public String getReason() { return reason; }
    public void setReason(String reason) { this.reason = reason; }
    public Long getSupportingDocId() { return supportingDocId; }
    public void setSupportingDocId(Long supportingDocId) { this.supportingDocId = supportingDocId; }
    public String getStatus() { return status; }
    public void setStatus(String status) { this.status = status; }
    public String getCurrentApproverRole() { return currentApproverRole; }
    public void setCurrentApproverRole(String currentApproverRole) { this.currentApproverRole = currentApproverRole; }
    public Instant getCreatedAt() { return createdAt; }
}
