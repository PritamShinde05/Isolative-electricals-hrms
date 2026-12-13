package com.isolative.hrms.performance;

import com.isolative.hrms.employee.Employee;
import jakarta.persistence.*;
import java.math.BigDecimal;
import java.time.Instant;

@Entity
@Table(name = "performance_reviews", uniqueConstraints = @UniqueConstraint(columnNames = {"cycle_id", "employee_id"}))
public class PerformanceReview {
    @Id @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;
    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "cycle_id", nullable = false)
    private PerformanceCycle cycle;
    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "employee_id", nullable = false)
    private Employee employee;
    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "reviewer_employee_id")
    private Employee reviewer;
    @Column(name = "self_rating", precision = 3, scale = 2)
    private BigDecimal selfRating;
    @Column(name = "self_comments", columnDefinition = "TEXT")
    private String selfComments;
    @Column(name = "manager_rating", precision = 3, scale = 2)
    private BigDecimal managerRating;
    @Column(name = "manager_comments", columnDefinition = "TEXT")
    private String managerComments;
    @Column(name = "final_rating", precision = 3, scale = 2)
    private BigDecimal finalRating;
    @Column(name = "improvement_plan", columnDefinition = "TEXT")
    private String improvementPlan;
    @Column(nullable = false, length = 30)
    private String status = "SELF_PENDING";
    @Column(name = "submitted_at")
    private Instant submittedAt;
    @Column(name = "reviewed_at")
    private Instant reviewedAt;

    public Long getId() { return id; }
    public PerformanceCycle getCycle() { return cycle; }
    public void setCycle(PerformanceCycle cycle) { this.cycle = cycle; }
    public Employee getEmployee() { return employee; }
    public void setEmployee(Employee employee) { this.employee = employee; }
    public Employee getReviewer() { return reviewer; }
    public void setReviewer(Employee reviewer) { this.reviewer = reviewer; }
    public BigDecimal getSelfRating() { return selfRating; }
    public void setSelfRating(BigDecimal selfRating) { this.selfRating = selfRating; }
    public String getSelfComments() { return selfComments; }
    public void setSelfComments(String selfComments) { this.selfComments = selfComments; }
    public BigDecimal getManagerRating() { return managerRating; }
    public void setManagerRating(BigDecimal managerRating) { this.managerRating = managerRating; }
    public String getManagerComments() { return managerComments; }
    public void setManagerComments(String managerComments) { this.managerComments = managerComments; }
    public BigDecimal getFinalRating() { return finalRating; }
    public void setFinalRating(BigDecimal finalRating) { this.finalRating = finalRating; }
    public String getImprovementPlan() { return improvementPlan; }
    public void setImprovementPlan(String improvementPlan) { this.improvementPlan = improvementPlan; }
    public String getStatus() { return status; }
    public void setStatus(String status) { this.status = status; }
    public Instant getSubmittedAt() { return submittedAt; }
    public void setSubmittedAt(Instant submittedAt) { this.submittedAt = submittedAt; }
    public Instant getReviewedAt() { return reviewedAt; }
    public void setReviewedAt(Instant reviewedAt) { this.reviewedAt = reviewedAt; }
}
