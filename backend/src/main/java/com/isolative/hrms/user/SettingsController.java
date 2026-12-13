package com.isolative.hrms.user;

import com.isolative.hrms.audit.AuditLogService;
import com.isolative.hrms.common.response.ApiResponse;
import com.isolative.hrms.security.CurrentUser;
import jakarta.validation.Valid;
import jakarta.validation.constraints.NotBlank;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.bind.annotation.*;

import java.util.List;

@RestController
@RequestMapping("/api/settings")
public class SettingsController {
    private final SystemSettingRepository settingRepository;
    private final AuditLogService auditLogService;
    private final CurrentUser currentUser;

    public SettingsController(SystemSettingRepository settingRepository,
                              AuditLogService auditLogService,
                              CurrentUser currentUser) {
        this.settingRepository = settingRepository;
        this.auditLogService = auditLogService;
        this.currentUser = currentUser;
    }

    public record SettingRequest(
            @NotBlank String settingKey,
            @NotBlank String settingValue,
            @NotBlank String category,
            String description
    ) {}

    @GetMapping
    @PreAuthorize("hasAnyRole('SUPER_ADMIN','HR_MANAGER','FINANCE_OFFICER')")
    @Transactional(readOnly = true)
    public ApiResponse<List<SystemSetting>> list(@RequestParam(required = false) String category) {
        if (category != null && !category.isBlank()) {
            return ApiResponse.ok(settingRepository.findByCategoryOrderBySettingKeyAsc(category.trim().toUpperCase()));
        }
        return ApiResponse.ok(settingRepository.findAll());
    }

    @PutMapping
    @PreAuthorize("hasRole('SUPER_ADMIN')")
    @Transactional
    public ApiResponse<SystemSetting> upsert(@Valid @RequestBody SettingRequest req) {
        var actor = currentUser.get();
        SystemSetting setting = settingRepository.findBySettingKey(req.settingKey().trim())
                .orElseGet(SystemSetting::new);
        setting.setSettingKey(req.settingKey().trim());
        setting.setSettingValue(req.settingValue().trim());
        setting.setCategory(req.category().trim().toUpperCase());
        setting.setDescription(req.description());
        setting.setUpdatedBy(actor.getUsername());
        SystemSetting saved = settingRepository.save(setting);

        auditLogService.record(actor.getId(), actor.getUsername(), "SYSTEM_SETTING_UPDATED",
                "SYSTEM_SETTING", saved.getSettingKey(), "Updated setting " + saved.getSettingKey());
        return ApiResponse.ok("Setting saved", saved);
    }
}
