package com.isolative.hrms.recruitment;

import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import java.util.List;
import java.util.Optional;

public interface RecruitmentRepositories {
    interface JobOpeningRepository extends JpaRepository<JobOpening, Long> {
        boolean existsByJobCode(String jobCode);
        long countByStatus(String status);
        List<JobOpening> findAllByOrderByCreatedAtDesc();
    }

    interface CandidateRepository extends JpaRepository<Candidate, Long> {
        Optional<Candidate> findByEmail(String email);
        @Query("SELECT c FROM Candidate c WHERE (:q IS NULL OR LOWER(c.fullName) LIKE LOWER(CONCAT('%', :q, '%')) " +
                "OR LOWER(c.email) LIKE LOWER(CONCAT('%', :q, '%')) " +
                "OR LOWER(c.skills) LIKE LOWER(CONCAT('%', :q, '%')))")
        Page<Candidate> search(@Param("q") String q, Pageable pageable);
    }

    interface ApplicationRepository extends JpaRepository<Application, Long> {
        boolean existsByJobOpeningIdAndCandidateId(Long jobOpeningId, Long candidateId);
        List<Application> findByJobOpeningIdOrderByAppliedAtDesc(Long jobOpeningId);
        List<Application> findAllByOrderByAppliedAtDesc();
        long countByStatus(String status);
    }

    interface InterviewRepository extends JpaRepository<Interview, Long> {
        List<Interview> findByApplicationIdOrderByScheduledAtAsc(Long applicationId);
    }
}
