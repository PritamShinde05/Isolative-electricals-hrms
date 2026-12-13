package com.isolative.hrms.audit;

import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

public interface AuditLogRepository extends JpaRepository<AuditLog, Long> {
    @Query("SELECT a FROM AuditLog a WHERE " +
            "(:entityType IS NULL OR a.entityType = :entityType) AND " +
            "(:action IS NULL OR a.action = :action) AND " +
            "(:q IS NULL OR LOWER(a.actorUsername) LIKE LOWER(CONCAT('%', :q, '%')) " +
            "OR LOWER(a.details) LIKE LOWER(CONCAT('%', :q, '%'))) " +
            "ORDER BY a.createdAt DESC")
    Page<AuditLog> search(@Param("entityType") String entityType,
                          @Param("action") String action,
                          @Param("q") String q,
                          Pageable pageable);
}
