package com.isolative.hrms.biometric;

import org.springframework.data.jpa.repository.JpaRepository;
import java.util.List;
import java.util.Optional;

public interface BiometricRepositories {
    interface DeviceRepository extends JpaRepository<BiometricDevice, Long> {
        boolean existsByDeviceCode(String deviceCode);
        List<BiometricDevice> findAllByOrderByDeviceNameAsc();
    }

    interface DeviceUserRepository extends JpaRepository<BiometricDeviceUser, Long> {
        Optional<BiometricDeviceUser> findByDeviceIdAndDeviceUserCodeAndActiveTrue(Long deviceId, String deviceUserCode);
        List<BiometricDeviceUser> findByDeviceIdOrderByDeviceUserCodeAsc(Long deviceId);
    }

    interface EventRepository extends JpaRepository<BiometricEvent, Long> {
        boolean existsByEventHash(String eventHash);
        List<BiometricEvent> findTop100ByOrderByEventTimestampDesc();
    }

    interface SyncLogRepository extends JpaRepository<BiometricSyncLog, Long> {
        List<BiometricSyncLog> findTop50ByOrderBySyncStartedAtDesc();
    }
}
