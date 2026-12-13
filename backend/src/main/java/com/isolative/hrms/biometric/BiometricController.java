package com.isolative.hrms.biometric;

import com.isolative.hrms.attendance.AttendanceService;
import com.isolative.hrms.audit.AuditLogService;
import com.isolative.hrms.common.exception.BusinessRuleException;
import com.isolative.hrms.common.exception.ResourceNotFoundException;
import com.isolative.hrms.common.response.ApiResponse;
import com.isolative.hrms.employee.EmployeeRepository;
import com.isolative.hrms.security.CurrentUser;
import jakarta.validation.Valid;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.bind.annotation.*;

import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.time.Instant;
import java.time.ZoneId;
import java.util.HexFormat;
import java.util.List;

@RestController
@RequestMapping("/api/biometric")
@PreAuthorize("hasAnyRole('SUPER_ADMIN','HR_MANAGER')")
public class BiometricController {
    private final BiometricRepositories.DeviceRepository deviceRepo;
    private final BiometricRepositories.DeviceUserRepository deviceUserRepo;
    private final BiometricRepositories.EventRepository eventRepo;
    private final BiometricRepositories.SyncLogRepository syncLogRepo;
    private final EmployeeRepository employeeRepo;
    private final List<BiometricDeviceAdapter> adapters;
    private final SimulatedBiometricAdapter simulatedAdapter;
    private final AttendanceService attendanceService;
    private final AuditLogService auditLogService;
    private final CurrentUser currentUser;

    public BiometricController(BiometricRepositories.DeviceRepository deviceRepo,
                               BiometricRepositories.DeviceUserRepository deviceUserRepo,
                               BiometricRepositories.EventRepository eventRepo,
                               BiometricRepositories.SyncLogRepository syncLogRepo,
                               EmployeeRepository employeeRepo,
                               List<BiometricDeviceAdapter> adapters,
                               SimulatedBiometricAdapter simulatedAdapter,
                               AttendanceService attendanceService,
                               AuditLogService auditLogService,
                               CurrentUser currentUser) {
        this.deviceRepo = deviceRepo;
        this.deviceUserRepo = deviceUserRepo;
        this.eventRepo = eventRepo;
        this.syncLogRepo = syncLogRepo;
        this.employeeRepo = employeeRepo;
        this.adapters = adapters;
        this.simulatedAdapter = simulatedAdapter;
        this.attendanceService = attendanceService;
        this.auditLogService = auditLogService;
        this.currentUser = currentUser;
    }

    public record DeviceRequest(
            @NotBlank String deviceCode, @NotBlank String deviceName,
            @NotBlank String vendorAdapter, String ipAddress, Integer port,
            String location, String timezone
    ) {}

    public record MappingRequest(@NotNull Long deviceId, @NotNull Long employeeId, @NotBlank String deviceUserCode) {}

    public record SimulatePunchRequest(
            @NotNull Long deviceId,
            @NotBlank String deviceUserCode,
            @NotNull Instant timestamp,
            @NotBlank String punchType,
            boolean syncImmediately
    ) {}

    public record MappingDto(Long id, Long deviceId, String deviceCode, Long employeeId, String employeeCode, String employeeName, String deviceUserCode) {}
    public record EventDto(Long id, String deviceCode, String deviceUserCode, String employeeCode, String employeeName, Instant eventTimestamp, String punchType, String processingStatus, String errorMessage) {}

    @GetMapping("/devices")
    @Transactional(readOnly = true)
    public ApiResponse<List<BiometricDevice>> listDevices() {
        return ApiResponse.ok(deviceRepo.findAllByOrderByDeviceNameAsc());
    }

    @PostMapping("/devices")
    @Transactional
    public ApiResponse<BiometricDevice> registerDevice(@Valid @RequestBody DeviceRequest req) {
        String code = req.deviceCode().trim().toUpperCase();
        if (deviceRepo.existsByDeviceCode(code)) {
            throw new BusinessRuleException("Biometric device code already registered: " + code);
        }
        BiometricDevice d = new BiometricDevice();
        d.setDeviceCode(code);
        d.setDeviceName(req.deviceName().trim());
        d.setVendorAdapter(req.vendorAdapter().trim().toUpperCase());
        d.setIpAddress(req.ipAddress());
        d.setPort(req.port());
        d.setLocation(req.location());
        d.setTimezone(req.timezone() != null && !req.timezone().isBlank() ? req.timezone().trim() : "Asia/Kolkata");
        BiometricDevice saved = deviceRepo.save(d);
        auditLogService.record(currentUser.get().getId(), currentUser.get().getUsername(),
                "BIOMETRIC_DEVICE_REGISTERED", "BIOMETRIC_DEVICE", String.valueOf(saved.getId()),
                "Registered biometric device " + saved.getDeviceCode() + " (" + saved.getVendorAdapter() + ")");
        return ApiResponse.ok("Device registered", saved);
    }

    @GetMapping("/mappings")
    @Transactional(readOnly = true)
    public ApiResponse<List<MappingDto>> listMappings(@RequestParam Long deviceId) {
        return ApiResponse.ok(deviceUserRepo.findByDeviceIdOrderByDeviceUserCodeAsc(deviceId).stream()
                .map(m -> new MappingDto(m.getId(), m.getDevice().getId(), m.getDevice().getDeviceCode(),
                        m.getEmployee().getId(), m.getEmployee().getEmployeeCode(), m.getEmployee().getFullName(), m.getDeviceUserCode()))
                .toList());
    }

    @PostMapping("/mappings")
    @Transactional
    public ApiResponse<MappingDto> createMapping(@Valid @RequestBody MappingRequest req) {
        var device = deviceRepo.findById(req.deviceId()).orElseThrow(() -> new ResourceNotFoundException("Device not found"));
        var employee = employeeRepo.findById(req.employeeId()).orElseThrow(() -> new ResourceNotFoundException("Employee not found"));
        BiometricDeviceUser m = new BiometricDeviceUser();
        m.setDevice(device);
        m.setEmployee(employee);
        m.setDeviceUserCode(req.deviceUserCode().trim());
        BiometricDeviceUser saved = deviceUserRepo.save(m);
        return ApiResponse.ok("Employee mapped to biometric device", new MappingDto(
                saved.getId(), device.getId(), device.getDeviceCode(),
                employee.getId(), employee.getEmployeeCode(), employee.getFullName(), saved.getDeviceUserCode()
        ));
    }

    @PostMapping("/simulate")
    @Transactional
    public ApiResponse<Object> simulatePunch(@Valid @RequestBody SimulatePunchRequest req) {
        BiometricDevice device = deviceRepo.findById(req.deviceId())
                .orElseThrow(() -> new ResourceNotFoundException("Device not found"));
        if (!"SIMULATED".equalsIgnoreCase(device.getVendorAdapter())) {
            throw new BusinessRuleException("Simulation is only permitted on devices configured with the SIMULATED adapter.");
        }
        String punchType = req.punchType().trim().toUpperCase();
        if (!"IN".equals(punchType) && !"OUT".equals(punchType)) {
            throw new BusinessRuleException("punchType must be IN or OUT.");
        }
        String rawPayload = "{\"simulated\":true,\"deviceCode\":\"" + device.getDeviceCode()
                + "\",\"userCode\":\"" + req.deviceUserCode().trim() + "\",\"punchType\":\"" + punchType + "\"}";
        simulatedAdapter.enqueueSimulatedPunch(device.getId(),
                new BiometricDeviceAdapter.RawPunch(req.deviceUserCode().trim(), req.timestamp(), punchType, rawPayload));
        if (req.syncImmediately()) {
            return ApiResponse.ok("Simulated event queued and synchronized", syncDevice(device.getId()).data());
        }
        return ApiResponse.ok("Simulated biometric punch queued for next sync", null);
    }

    @PostMapping("/sync")
    @Transactional
    public ApiResponse<BiometricSyncLog> syncDevice(@RequestParam Long deviceId) {
        BiometricDevice device = deviceRepo.findById(deviceId)
                .orElseThrow(() -> new ResourceNotFoundException("Biometric device not found"));
        BiometricDeviceAdapter adapter = adapters.stream()
                .filter(a -> a.supports(device.getVendorAdapter()))
                .findFirst()
                .orElseThrow(() -> new BusinessRuleException("No adapter installed for vendor: " + device.getVendorAdapter()));

        Instant started = Instant.now();
        List<BiometricDeviceAdapter.RawPunch> punches = adapter.pullPendingPunches(device, device.getLastSyncAt());
        int processed = 0;
        int duplicates = 0;
        int failures = 0;
        ZoneId zone = ZoneId.of(device.getTimezone());

        for (BiometricDeviceAdapter.RawPunch punch : punches) {
            String hash = sha256(device.getId() + "|" + punch.deviceUserCode() + "|" + punch.timestamp() + "|" + punch.punchType());
            if (eventRepo.existsByEventHash(hash)) {
                duplicates++;
                continue;
            }
            BiometricEvent event = new BiometricEvent();
            event.setDevice(device);
            event.setDeviceUserCode(punch.deviceUserCode());
            event.setEventTimestamp(punch.timestamp());
            event.setPunchType(punch.punchType().toUpperCase());
            event.setEventHash(hash);
            event.setRawPayload(punch.rawPayload());

            var mapping = deviceUserRepo.findByDeviceIdAndDeviceUserCodeAndActiveTrue(device.getId(), punch.deviceUserCode());
            if (mapping.isEmpty()) {
                event.setProcessingStatus("UNMAPPED_USER");
                event.setErrorMessage("No active employee mapping for device user code: " + punch.deviceUserCode());
                eventRepo.save(event);
                failures++;
                continue;
            }

            try {
                var emp = mapping.get().getEmployee();
                event.setEmployee(emp);
                attendanceService.recordBiometricPunch(emp, punch.timestamp(), punch.punchType(), zone);
                event.setProcessingStatus("PROCESSED");
                eventRepo.save(event);
                processed++;
            } catch (Exception ex) {
                event.setProcessingStatus("FAILED");
                event.setErrorMessage(ex.getMessage());
                eventRepo.save(event);
                failures++;
            }
        }

        BiometricSyncLog log = new BiometricSyncLog();
        log.setDevice(device);
        log.setSyncStartedAt(started);
        log.setSyncFinishedAt(Instant.now());
        log.setEventsFetched(punches.size());
        log.setEventsProcessed(processed);
        log.setDuplicatesSkipped(duplicates);
        log.setFailuresCount(failures);
        log.setStatus(failures > 0 ? "PARTIAL" : "SUCCESS");
        log.setMessage("Fetched " + punches.size() + ", processed " + processed + ", duplicates " + duplicates + ", failures " + failures);
        log.setTriggeredBy(currentUser.get().getUsername());
        BiometricSyncLog savedLog = syncLogRepo.save(log);

        device.setLastSyncAt(Instant.now());
        device.setLastSyncStatus(savedLog.getStatus());
        deviceRepo.save(device);
        return ApiResponse.ok("Biometric synchronization finished", savedLog);
    }

    @GetMapping("/events")
    @Transactional(readOnly = true)
    public ApiResponse<List<EventDto>> recentEvents() {
        return ApiResponse.ok(eventRepo.findTop100ByOrderByEventTimestampDesc().stream()
                .map(e -> new EventDto(e.getId(), e.getDevice().getDeviceCode(), e.getDeviceUserCode(),
                        e.getEmployee() != null ? e.getEmployee().getEmployeeCode() : null,
                        e.getEmployee() != null ? e.getEmployee().getFullName() : null,
                        e.getEventTimestamp(), e.getPunchType(), e.getProcessingStatus(), e.getErrorMessage()))
                .toList());
    }

    @GetMapping("/sync-logs")
    @Transactional(readOnly = true)
    public ApiResponse<List<BiometricSyncLog>> syncLogs() {
        return ApiResponse.ok(syncLogRepo.findTop50ByOrderBySyncStartedAtDesc());
    }

    private String sha256(String input) {
        try {
            MessageDigest md = MessageDigest.getInstance("SHA-256");
            return HexFormat.of().formatHex(md.digest(input.getBytes(StandardCharsets.UTF_8)));
        } catch (Exception e) {
            throw new IllegalStateException("SHA-256 unavailable", e);
        }
    }
}
