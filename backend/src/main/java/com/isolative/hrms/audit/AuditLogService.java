package com.isolative.hrms.audit;

import com.isolative.hrms.common.response.PageResponse;
import org.springframework.data.domain.PageRequest;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Propagation;
import org.springframework.transaction.annotation.Transactional;

@Service
public class AuditLogService {
    private final AuditLogRepository auditLogRepository;

    public AuditLogService(AuditLogRepository auditLogRepository) {
        this.auditLogRepository = auditLogRepository;
    }

    @Transactional(propagation = Propagation.REQUIRED)
    public void record(Long actorUserId, String actorUsername, String action, String entityType, String entityId, String details) {
        AuditLog log = new AuditLog();
        log.setActorUserId(actorUserId);
        log.setActorUsername(actorUsername != null ? actorUsername : "SYSTEM");
        log.setAction(action);
        log.setEntityType(entityType);
        log.setEntityId(entityId);
        log.setDetails(details);
        auditLogRepository.save(log);
    }

    @Transactional(readOnly = true)
    public PageResponse<AuditLog> findLogs(String entityType, String action, String q, int page, int size) {
        return PageResponse.from(auditLogRepository.search(
                emptyToNull(entityType),
                emptyToNull(action),
                emptyToNull(q),
                PageRequest.of(page, size)
        ));
    }

    private String emptyToNull(String val) {
        return (val == null || val.isBlank()) ? null : val.trim();
    }
}
