package com.isolative.hrms.performance;

import com.isolative.hrms.employee.Employee;
import jakarta.persistence.*;
import java.time.Instant;

@Entity
@Table(name = "goals")
public class Goal {
    @Id @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;
    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "cycle_id", nullable = false)
    private PerformanceCycle cycle;
    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "employee_id", nullable = false)
    private Employee employee;
    @Column(nullable = false, length = 180)
    private String title;
    @Column(name = "kpi_metric", nullable = false, length = 180)
    private String kpiMetric;
    @Column(name = "target_value", nullable = false, length = 120)
    private String targetValue;
    @Column(name = "weight_percent", nullable = false)
    private int weightPercent = 25;
    @Column(name = "progress_percent", nullable = false)
    private int progressPercent = 0;
    @Column(nullable = false, length = 30)
    private String status = "IN_PROGRESS";
    @Column(name = "created_by", nullable = false, length = 100)
    private String createdBy;
    @Column(name = "created_at", nullable = false, updatable = false)
    private Instant createdAt = Instant.now();

    public Long getId() { return id; }
    public PerformanceCycle getCycle() { return cycle; }
    public void setCycle(PerformanceCycle cycle) { this.cycle = cycle; }
    public Employee getEmployee() { return employee; }
    public void setEmployee(Employee employee) { this.employee = employee; }
    public String getTitle() { return title; }
    public void setTitle(String title) { this.title = title; }
    public String getKpiMetric() { return kpiMetric; }
    public void setKpiMetric(String kpiMetric) { this.kpiMetric = kpiMetric; }
    public String getTargetValue() { return targetValue; }
    public void setTargetValue(String targetValue) { this.targetValue = targetValue; }
    public int getWeightPercent() { return weightPercent; }
    public void setWeightPercent(int weightPercent) { this.weightPercent = weightPercent; }
    public int getProgressPercent() { return progressPercent; }
    public void setProgressPercent(int progressPercent) { this.progressPercent = progressPercent; }
    public String getStatus() { return status; }
    public void setStatus(String status) { this.status = status; }
    public String getCreatedBy() { return createdBy; }
    public void setCreatedBy(String createdBy) { this.createdBy = createdBy; }
}
