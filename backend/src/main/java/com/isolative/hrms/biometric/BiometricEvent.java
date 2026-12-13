package com.isolative.hrms.biometric;

import com.isolative.hrms.employee.Employee;
import jakarta.persistence.*;
import java.time.Instant;

@Entity
@Table(name = "biometric_events")
public class BiometricEvent {
    @Id @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "device_id", nullable = false)
    private BiometricDevice device;

    @Column(name = "device_user_code", nullable = false, length = 60)
    private String deviceUserCode;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "employee_id")
    private Employee employee;

    @Column(name = "event_timestamp", nullable = false)
    private Instant eventTimestamp;

    @Column(name = "punch_type", nullable = false, length = 20)
    private String punchType;

    @Column(name = "event_hash", nullable = false, unique = true, length = 128)
    private String eventHash;

    @Column(name = "raw_payload", columnDefinition = "TEXT")
    private String rawPayload;

    @Column(name = "processing_status", nullable = false, length = 30)
    private String processingStatus = "PENDING";

    @Column(name = "error_message", length = 255)
    private String errorMessage;

    @Column(name = "created_at", nullable = false, updatable = false)
    private Instant createdAt = Instant.now();

    public Long getId() { return id; }
    public BiometricDevice getDevice() { return device; }
    public void setDevice(BiometricDevice device) { this.device = device; }
    public String getDeviceUserCode() { return deviceUserCode; }
    public void setDeviceUserCode(String deviceUserCode) { this.deviceUserCode = deviceUserCode; }
    public Employee getEmployee() { return employee; }
    public void setEmployee(Employee employee) { this.employee = employee; }
    public Instant getEventTimestamp() { return eventTimestamp; }
    public void setEventTimestamp(Instant eventTimestamp) { this.eventTimestamp = eventTimestamp; }
    public String getPunchType() { return punchType; }
    public void setPunchType(String punchType) { this.punchType = punchType; }
    public String getEventHash() { return eventHash; }
    public void setEventHash(String eventHash) { this.eventHash = eventHash; }
    public String getRawPayload() { return rawPayload; }
    public void setRawPayload(String rawPayload) { this.rawPayload = rawPayload; }
    public String getProcessingStatus() { return processingStatus; }
    public void setProcessingStatus(String processingStatus) { this.processingStatus = processingStatus; }
    public String getErrorMessage() { return errorMessage; }
    public void setErrorMessage(String errorMessage) { this.errorMessage = errorMessage; }
    public Instant getCreatedAt() { return createdAt; }
}
