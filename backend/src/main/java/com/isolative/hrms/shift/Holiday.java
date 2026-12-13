package com.isolative.hrms.shift;

import jakarta.persistence.*;
import java.time.LocalDate;

@Entity
@Table(name = "holidays")
public class Holiday {
    @Id @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(name = "holiday_date", nullable = false)
    private LocalDate holidayDate;

    @Column(nullable = false, length = 120)
    private String name;

    @Column(name = "holiday_type", nullable = false, length = 40)
    private String holidayType = "PUBLIC";

    @Column(name = "optional_holiday", nullable = false)
    private boolean optionalHoliday = false;

    @Column(length = 255)
    private String description;

    public Long getId() { return id; }
    public LocalDate getHolidayDate() { return holidayDate; }
    public void setHolidayDate(LocalDate holidayDate) { this.holidayDate = holidayDate; }
    public String getName() { return name; }
    public void setName(String name) { this.name = name; }
    public String getHolidayType() { return holidayType; }
    public void setHolidayType(String holidayType) { this.holidayType = holidayType; }
    public boolean isOptionalHoliday() { return optionalHoliday; }
    public void setOptionalHoliday(boolean optionalHoliday) { this.optionalHoliday = optionalHoliday; }
    public String getDescription() { return description; }
    public void setDescription(String description) { this.description = description; }
}
