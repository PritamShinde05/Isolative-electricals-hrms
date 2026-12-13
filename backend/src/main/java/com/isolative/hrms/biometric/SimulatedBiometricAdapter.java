package com.isolative.hrms.biometric;

import org.springframework.stereotype.Component;
import java.time.Instant;
import java.util.*;
import java.util.concurrent.ConcurrentHashMap;
import java.util.concurrent.ConcurrentLinkedQueue;

/**
 * Development & testing simulator adapter.
 * Holds explicitly queued test punches in memory; never fabricates company attendance autonomously.
 */
@Component
public class SimulatedBiometricAdapter implements BiometricDeviceAdapter {
    private final Map<Long, Queue<RawPunch>> queuedPunches = new ConcurrentHashMap<>();

    @Override
    public String adapterCode() {
        return "SIMULATED";
    }

    public void enqueueSimulatedPunch(Long deviceId, RawPunch punch) {
        queuedPunches.computeIfAbsent(deviceId, k -> new ConcurrentLinkedQueue<>()).add(punch);
    }

    @Override
    public List<RawPunch> pullPendingPunches(BiometricDevice device, Instant since) {
        Queue<RawPunch> q = queuedPunches.get(device.getId());
        if (q == null || q.isEmpty()) return List.of();
        List<RawPunch> batch = new ArrayList<>();
        RawPunch item;
        while ((item = q.poll()) != null) {
            batch.add(item);
        }
        return batch;
    }
}
