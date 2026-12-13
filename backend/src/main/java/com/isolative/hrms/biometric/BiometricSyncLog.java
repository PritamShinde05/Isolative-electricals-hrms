package com.isolative.hrms.biometric;

import jakarta.persistence.*;
import java.time.Instant;

@Entity
@Table(name = "biometric_sync_logs")
public class BiometricSyncLog {
    @Id @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "device_id", nullable = false)
    private BiometricDevice device;

    @Column(name = "sync_started_at", nullable = false)
    private Instant syncStartedAt;

    @Column(name = "sync_finished_at")
    private Instant syncFinishedAt;

    @Column(name = "events_fetched", nullable = false)
    private int eventsFetched = 0;

    @Column(name = "events_processed", nullable = false)
    private int eventsProcessed = 0;

    @Column(name = "duplicates_skipped", nullable = false)
    private int duplicatesSkipped = 0;

    @Column(name = "failures_count", nullable = false)
    private int failuresCount = 0;

    @Column(nullable = false, length = 30)
    private String status;

    @Column(columnDefinition = "TEXT")
    private String message;

    @Column(name = "triggered_by", nullable = false, length = 100)
    private String triggeredBy;

    public Long getId() { return id; }
    public BiometricDevice getDevice() { return device; }
    public void setDevice(BiometricDevice device) { this.device = device; }
    public Instant getSyncStartedAt() { return syncStartedAt; }
    public void setSyncStartedAt(Instant syncStartedAt) { this.syncStartedAt = syncStartedAt; }
    public Instant getSyncFinishedAt() { return syncFinishedAt; }
    public void setSyncFinishedAt(Instant syncFinishedAt) { this.syncFinishedAt = syncFinishedAt; }
    public int getEventsFetched() { return eventsFetched; }
    public void setEventsFetched(int eventsFetched) { this.eventsFetched = eventsFetched; }
    public int getEventsProcessed() { return eventsProcessed; }
    public void setEventsProcessed(int eventsProcessed) { this.eventsProcessed = eventsProcessed; }
    public int getDuplicatesSkipped() { return duplicatesSkipped; }
    public void setDuplicatesSkipped(int duplicatesSkipped) { this.duplicatesSkipped = duplicatesSkipped; }
    public int getFailuresCount() { return failuresCount; }
    public void setFailuresCount(int failuresCount) { this.failuresCount = failuresCount; }
    public String getStatus() { return status; }
    public void setStatus(String status) { this.status = status; }
    public String getMessage() { return message; }
    public void setMessage(String message) { this.message = message; }
    public String getTriggeredBy() { return triggeredBy; }
    public void setTriggeredBy(String triggeredBy) { this.triggeredBy = triggeredBy; }
}
