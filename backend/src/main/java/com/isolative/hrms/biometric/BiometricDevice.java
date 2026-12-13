package com.isolative.hrms.biometric;

import com.isolative.hrms.employee.Employee;
import jakarta.persistence.*;
import java.time.Instant;

@Entity
@Table(name = "biometric_devices")
public class BiometricDevice {
    @Id @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(name = "device_code", nullable = false, unique = true, length = 50)
    private String deviceCode;

    @Column(name = "device_name", nullable = false, length = 120)
    private String deviceName;

    @Column(name = "vendor_adapter", nullable = false, length = 80)
    private String vendorAdapter = "SIMULATED";

    @Column(name = "ip_address", length = 64)
    private String ipAddress;

    private Integer port;

    @Column(length = 120)
    private String location;

    @Column(nullable = false, length = 60)
    private String timezone = "Asia/Kolkata";

    @Column(nullable = false)
    private boolean active = true;

    @Column(name = "last_sync_at")
    private Instant lastSyncAt;

    @Column(name = "last_sync_status", length = 40)
    private String lastSyncStatus;

    @Column(name = "created_at", nullable = false, updatable = false)
    private Instant createdAt = Instant.now();

    public Long getId() { return id; }
    public String getDeviceCode() { return deviceCode; }
    public void setDeviceCode(String deviceCode) { this.deviceCode = deviceCode; }
    public String getDeviceName() { return deviceName; }
    public void setDeviceName(String deviceName) { this.deviceName = deviceName; }
    public String getVendorAdapter() { return vendorAdapter; }
    public void setVendorAdapter(String vendorAdapter) { this.vendorAdapter = vendorAdapter; }
    public String getIpAddress() { return ipAddress; }
    public void setIpAddress(String ipAddress) { this.ipAddress = ipAddress; }
    public Integer getPort() { return port; }
    public void setPort(Integer port) { this.port = port; }
    public String getLocation() { return location; }
    public void setLocation(String location) { this.location = location; }
    public String getTimezone() { return timezone; }
    public void setTimezone(String timezone) { this.timezone = timezone; }
    public boolean isActive() { return active; }
    public void setActive(boolean active) { this.active = active; }
    public Instant getLastSyncAt() { return lastSyncAt; }
    public void setLastSyncAt(Instant lastSyncAt) { this.lastSyncAt = lastSyncAt; }
    public String getLastSyncStatus() { return lastSyncStatus; }
    public void setLastSyncStatus(String lastSyncStatus) { this.lastSyncStatus = lastSyncStatus; }
}
