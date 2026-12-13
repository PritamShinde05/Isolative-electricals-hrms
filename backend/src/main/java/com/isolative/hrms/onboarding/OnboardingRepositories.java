package com.isolative.hrms.onboarding;

import org.springframework.data.jpa.repository.JpaRepository;
import java.util.List;

public interface OnboardingRepositories {
    interface RecordRepository extends JpaRepository<OnboardingRecord, Long> {
        List<OnboardingRecord> findAllByOrderByCreatedAtDesc();
    }
    interface TaskRepository extends JpaRepository<OnboardingTask, Long> {
        List<OnboardingTask> findByOnboardingRecordIdOrderByIdAsc(Long recordId);
    }
}
