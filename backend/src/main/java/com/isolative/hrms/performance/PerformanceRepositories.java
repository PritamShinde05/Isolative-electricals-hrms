package com.isolative.hrms.performance;

import org.springframework.data.jpa.repository.JpaRepository;
import java.util.List;
import java.util.Optional;

public interface PerformanceRepositories {
    interface CycleRepository extends JpaRepository<PerformanceCycle, Long> {
        List<PerformanceCycle> findAllByOrderByStartDateDesc();
    }
    interface GoalRepository extends JpaRepository<Goal, Long> {
        List<Goal> findByEmployeeIdOrderByCreatedAtDesc(Long empId);
        List<Goal> findByCycleIdOrderByCreatedAtDesc(Long cycleId);
    }
    interface ReviewRepository extends JpaRepository<PerformanceReview, Long> {
        Optional<PerformanceReview> findByCycleIdAndEmployeeId(Long cycleId, Long empId);
        List<PerformanceReview> findByEmployeeIdOrderByCycleStartDateDesc(Long empId);
        List<PerformanceReview> findByCycleIdOrderByEmployeeFullNameAsc(Long cycleId);
    }
}
