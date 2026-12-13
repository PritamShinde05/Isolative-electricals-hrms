package com.isolative.hrms.biometric;

import java.time.Instant;
import java.util.List;

/**
 * Vendor-independent biometric integration contract.
 * Real device SDK/HTTP/TCP adapters (e.g., ZKTeco, eSSL, Hikvision) implement this interface
 * without modifying downstream attendance reconciliation logic.
 */
public interface BiometricDeviceAdapter {
    String adapterCode();

    default boolean supports(String vendorAdapter) {
        return adapterCode().equalsIgnoreCase(vendorAdapter);
    }

    List<RawPunch> pullPendingPunches(BiometricDevice device, Instant since);

    record RawPunch(String deviceUserCode, Instant timestamp, String punchType, String rawPayload) {}
}
