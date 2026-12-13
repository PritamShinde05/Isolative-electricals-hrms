package com.isolative.hrms.notification;

import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Propagation;
import org.springframework.transaction.annotation.Transactional;

/**
 * In-app notification dispatcher designed with an extensible boundary
 * so email/SMS channels can be plugged in later without changing callers.
 */
@Service
public class NotificationService {
    private final NotificationRepository notificationRepository;

    public NotificationService(NotificationRepository notificationRepository) {
        this.notificationRepository = notificationRepository;
    }

    @Transactional(propagation = Propagation.REQUIRED)
    public void notifyUser(Long recipientUserId, String title, String message, String type, String refType, String refId) {
        if (recipientUserId == null) return;
        Notification n = new Notification();
        n.setRecipientUserId(recipientUserId);
        n.setTitle(title);
        n.setMessage(message);
        n.setNotificationType(type);
        n.setReferenceType(refType);
        n.setReferenceId(refId);
        notificationRepository.save(n);
    }
}
