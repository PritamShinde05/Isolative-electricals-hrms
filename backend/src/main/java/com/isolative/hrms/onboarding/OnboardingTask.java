package com.isolative.hrms.onboarding;

import jakarta.persistence.*;
import java.time.Instant;

@Entity
@Table(name = "onboarding_tasks")
public class OnboardingTask {
    @Id @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "onboarding_record_id", nullable = false)
    private OnboardingRecord onboardingRecord;

    @Column(name = "task_title", nullable = false, length = 180)
    private String taskTitle;

    @Column(nullable = false, length = 60)
    private String category;

    @Column(nullable = false)
    private boolean mandatory = true;

    @Column(nullable = false)
    private boolean completed = false;

    @Column(name = "completed_by", length = 100)
    private String completedBy;

    @Column(name = "completed_at")
    private Instant completedAt;

    @Column(length = 500)
    private String remarks;

    public Long getId() { return id; }
    public OnboardingRecord getOnboardingRecord() { return onboardingRecord; }
    public void setOnboardingRecord(OnboardingRecord onboardingRecord) { this.onboardingRecord = onboardingRecord; }
    public String getTaskTitle() { return taskTitle; }
    public void setTaskTitle(String taskTitle) { this.taskTitle = taskTitle; }
    public String getCategory() { return category; }
    public void setCategory(String category) { this.category = category; }
    public boolean isMandatory() { return mandatory; }
    public void setMandatory(boolean mandatory) { this.mandatory = mandatory; }
    public boolean isCompleted() { return completed; }
    public void setCompleted(boolean completed) { this.completed = completed; }
    public String getCompletedBy() { return completedBy; }
    public void setCompletedBy(String completedBy) { this.completedBy = completedBy; }
    public Instant getCompletedAt() { return completedAt; }
    public void setCompletedAt(Instant completedAt) { this.completedAt = completedAt; }
    public String getRemarks() { return remarks; }
    public void setRemarks(String remarks) { this.remarks = remarks; }
}
