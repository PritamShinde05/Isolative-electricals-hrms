package com.isolative.hrms.announcement;

import org.springframework.data.jpa.repository.JpaRepository;
import java.util.List;

public interface AnnouncementRepositories {
    interface AnnouncementRepository extends JpaRepository<Announcement, Long> {
        List<Announcement> findAllByOrderByCreatedAtDesc();
        List<Announcement> findByPublishedTrueOrderByPublishedAtDesc();
    }
    interface HrRequestRepository extends JpaRepository<HrRequest, Long> {
        List<HrRequest> findByEmployeeIdOrderByCreatedAtDesc(Long employeeId);
        List<HrRequest> findAllByOrderByCreatedAtDesc();
    }
}
