package com.isolative.hrms.payroll;

import jakarta.persistence.*;
import java.math.BigDecimal;
import java.time.Instant;
import java.time.LocalDate;

@Entity
@Table(name = "salary_components")
public class SalaryComponent {
    @Id @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(nullable = false, unique = true, length = 40)
    private String code;

    @Column(nullable = false, length = 120)
    private String name;

    @Column(name = "component_type", nullable = false, length = 30)
    private String componentType; // EARNING or DEDUCTION

    @Column(name = "calculation_mode", nullable = false, length = 30)
    private String calculationMode = "FIXED"; // FIXED or PERCENT_OF_BASIC

    @Column(name = "percentage_of_basic", precision = 6, scale = 2)
    private BigDecimal percentageOfBasic = BigDecimal.ZERO;

    @Column(nullable = false)
    private boolean taxable = true;

    @Column(nullable = false)
    private boolean active = true;

    @Column(name = "created_at", nullable = false, updatable = false)
    private Instant createdAt = Instant.now();

    public Long getId() { return id; }
    public String getCode() { return code; }
    public void setCode(String code) { this.code = code; }
    public String getName() { return name; }
    public void setName(String name) { this.name = name; }
    public String getComponentType() { return componentType; }
    public void setComponentType(String componentType) { this.componentType = componentType; }
    public String getCalculationMode() { return calculationMode; }
    public void setCalculationMode(String calculationMode) { this.calculationMode = calculationMode; }
    public BigDecimal getPercentageOfBasic() { return percentageOfBasic; }
    public void setPercentageOfBasic(BigDecimal percentageOfBasic) { this.percentageOfBasic = percentageOfBasic; }
    public boolean isTaxable() { return taxable; }
    public void setTaxable(boolean taxable) { this.taxable = taxable; }
    public boolean isActive() { return active; }
    public void setActive(boolean active) { this.active = active; }
}
