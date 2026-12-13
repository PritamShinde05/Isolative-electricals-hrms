package com.isolative.hrms.biometric;

import com.isolative.hrms.employee.Employee;
import jakarta.persistence.*;
import java.time.Instant;

@Entity
@Table(name = "biometric_device_users", uniqueConstraints = {
        @UniqueConstraint(columnNames = {"device_id", "device_user_code"}),
        @UniqueConstraint(columnNames = {"device_id", "employee_id"})
})
public class BiometricDeviceUser {
    @Id @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "device_id", nullable = false)
    private BiometricDevice device;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "employee_id", nullable = false)
    private Employee employee;

    @Column(name = "device_user_code", nullable = false, length = 60)
    private String deviceUserCode;

    @Column(nullable = false)
    private boolean active = true;

    @Column(name = "created_at", nullable = false, updatable = false)
    private Instant createdAt = Instant.now();

    public Long getId() { return id; }
    public BiometricDevice getDevice() { return device; }
    public void setDevice(BiometricDevice device) { this.device = device; }
    public Employee getEmployee() { return employee; }
    public void setEmployee(Employee employee) { this.employee = employee; }
    public String getDeviceUserCode() { return deviceUserCode; }
    public void setDeviceUserCode(String deviceUserCode) { this.deviceUserCode = deviceUserCode; }
    public boolean isActive() { return active; }
    public void setActive(boolean active) { this.active = active; }
}
