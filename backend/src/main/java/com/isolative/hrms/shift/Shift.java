package com.isolative.hrms.shift;

import com.isolative.hrms.employee.Employee;
import jakarta.persistence.*;
import java.time.Instant;
import java.time.LocalDate;
import java.time.LocalTime;

@Entity
@Table(name = "shifts")
public class Shift {
    @Id @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(nullable = false, unique = true, length = 30)
    private String code;

    @Column(nullable = false, length = 100)
    private String name;

    @Column(name = "shift_type", nullable = false, length = 40)
    private String shiftType;

    @Column(name = "start_time", nullable = false)
    private LocalTime startTime;

    @Column(name = "end_time", nullable = false)
    private LocalTime endTime;

    @Column(name = "break_minutes", nullable = false)
    private int breakMinutes = 30;

    @Column(name = "grace_minutes", nullable = false)
    private int graceMinutes = 15;

    @Column(name = "cross_midnight", nullable = false)
    private boolean crossMidnight = false;

    @Column(name = "weekly_off_days", nullable = false, length = 60)
    private String weeklyOffDays = "SUNDAY";

    @Column(name = "overtime_allowed", nullable = false)
    private boolean overtimeAllowed = false;

    @Column(name = "standard_work_minutes", nullable = false)
    private int standardWorkMinutes = 480;

    @Column(nullable = false)
    private boolean active = true;

    @Column(name = "created_at", nullable = false, updatable = false)
    private Instant createdAt = Instant.now();

    public Long getId() { return id; }
    public String getCode() { return code; }
    public void setCode(String code) { this.code = code; }
    public String getName() { return name; }
    public void setName(String name) { this.name = name; }
    public String getShiftType() { return shiftType; }
    public void setShiftType(String shiftType) { this.shiftType = shiftType; }
    public LocalTime getStartTime() { return startTime; }
    public void setStartTime(LocalTime startTime) { this.startTime = startTime; }
    public LocalTime getEndTime() { return endTime; }
    public void setEndTime(LocalTime endTime) { this.endTime = endTime; }
    public int getBreakMinutes() { return breakMinutes; }
    public void setBreakMinutes(int breakMinutes) { this.breakMinutes = breakMinutes; }
    public int getGraceMinutes() { return graceMinutes; }
    public void setGraceMinutes(int graceMinutes) { this.graceMinutes = graceMinutes; }
    public boolean isCrossMidnight() { return crossMidnight; }
    public void setCrossMidnight(boolean crossMidnight) { this.crossMidnight = crossMidnight; }
    public String getWeeklyOffDays() { return weeklyOffDays; }
    public void setWeeklyOffDays(String weeklyOffDays) { this.weeklyOffDays = weeklyOffDays; }
    public boolean isOvertimeAllowed() { return overtimeAllowed; }
    public void setOvertimeAllowed(boolean overtimeAllowed) { this.overtimeAllowed = overtimeAllowed; }
    public int getStandardWorkMinutes() { return standardWorkMinutes; }
    public void setStandardWorkMinutes(int standardWorkMinutes) { this.standardWorkMinutes = standardWorkMinutes; }
    public boolean isActive() { return active; }
    public void setActive(boolean active) { this.active = active; }
}
