package com.isolative.hrms.performance;

import com.isolative.hrms.employee.Employee;
import jakarta.persistence.*;
import java.math.BigDecimal;
import java.time.Instant;
import java.time.LocalDate;

@Entity
@Table(name = "performance_cycles")
public class PerformanceCycle {
    @Id @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;
    @Column(nullable = false, length = 120)
    private String name;
    @Column(name = "cycle_type", nullable = false, length = 30)
    private String cycleType; // QUARTERLY, ANNUAL
    @Column(name = "start_date", nullable = false)
    private LocalDate startDate;
    @Column(name = "end_date", nullable = false)
    private LocalDate endDate;
    @Column(nullable = false, length = 30)
    private String status = "ACTIVE";
    @Column(name = "self_weight_percent", nullable = false)
    private int selfWeightPercent = 30;
    @Column(name = "manager_weight_percent", nullable = false)
    private int managerWeightPercent = 70;
    @Column(name = "created_at", nullable = false, updatable = false)
    private Instant createdAt = Instant.now();

    public Long getId() { return id; }
    public String getName() { return name; }
    public void setName(String name) { this.name = name; }
    public String getCycleType() { return cycleType; }
    public void setCycleType(String cycleType) { this.cycleType = cycleType; }
    public LocalDate getStartDate() { return startDate; }
    public void setStartDate(LocalDate startDate) { this.startDate = startDate; }
    public LocalDate getEndDate() { return endDate; }
    public void setEndDate(LocalDate endDate) { this.endDate = endDate; }
    public String getStatus() { return status; }
    public void setStatus(String status) { this.status = status; }
    public int getSelfWeightPercent() { return selfWeightPercent; }
    public void setSelfWeightPercent(int selfWeightPercent) { this.selfWeightPercent = selfWeightPercent; }
    public int getManagerWeightPercent() { return managerWeightPercent; }
    public void setManagerWeightPercent(int managerWeightPercent) { this.managerWeightPercent = managerWeightPercent; }
}
