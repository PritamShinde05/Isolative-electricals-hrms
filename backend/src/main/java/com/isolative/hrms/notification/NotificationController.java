package com.isolative.hrms.notification;

import com.isolative.hrms.common.exception.ResourceNotFoundException;
import com.isolative.hrms.common.response.ApiResponse;
import com.isolative.hrms.security.CurrentUser;
import org.springframework.security.access.AccessDeniedException;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.bind.annotation.*;

import java.time.Instant;
import java.util.List;
import java.util.Map;
import java.util.Objects;

@RestController
@RequestMapping("/api/notifications")
public class NotificationController {
    private final NotificationRepository notificationRepository;
    private final CurrentUser currentUser;

    public NotificationController(NotificationRepository notificationRepository, CurrentUser currentUser) {
        this.notificationRepository = notificationRepository;
        this.currentUser = currentUser;
    }

    @GetMapping
    @Transactional(readOnly = true)
    public ApiResponse<Map<String, Object>> list() {
        Long uid = currentUser.get().getId();
        List<Notification> items = notificationRepository.findTop50ByRecipientUserIdOrderByCreatedAtDesc(uid);
        long unreadCount = notificationRepository.countByRecipientUserIdAndReadFalse(uid);
        return ApiResponse.ok(Map.of("items", items, "unreadCount", unreadCount));
    }

    @PutMapping("/{id}/read")
    @Transactional
    public ApiResponse<Notification> markRead(@PathVariable Long id) {
        Notification n = notificationRepository.findById(id)
                .orElseThrow(() -> new ResourceNotFoundException("Notification not found"));
        if (!Objects.equals(n.getRecipientUserId(), currentUser.get().getId())) {
            throw new AccessDeniedException("Cannot modify another user's notification.");
        }
        n.setRead(true);
        n.setReadAt(Instant.now());
        return ApiResponse.ok("Marked as read", notificationRepository.save(n));
    }

    @PutMapping("/read-all")
    @Transactional
    public ApiResponse<Void> markAllRead() {
        Long uid = currentUser.get().getId();
        notificationRepository.findTop50ByRecipientUserIdOrderByCreatedAtDesc(uid).stream()
                .filter(n -> !n.isRead())
                .forEach(n -> {
                    n.setRead(true);
                    n.setReadAt(Instant.now());
                    notificationRepository.save(n);
                });
        return ApiResponse.ok("All notifications marked as read", null);
    }
}
