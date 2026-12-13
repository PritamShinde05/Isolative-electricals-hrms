package com.isolative.hrms.auth;

import com.isolative.hrms.audit.AuditLogService;
import com.isolative.hrms.common.exception.BusinessRuleException;
import com.isolative.hrms.common.response.ApiResponse;
import com.isolative.hrms.role.Role;
import com.isolative.hrms.role.RoleRepository;
import com.isolative.hrms.user.SystemSetting;
import com.isolative.hrms.user.SystemSettingRepository;
import com.isolative.hrms.user.User;
import com.isolative.hrms.user.UserRepository;
import jakarta.validation.Valid;
import jakarta.validation.constraints.Email;
import jakarta.validation.constraints.NotBlank;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.bind.annotation.*;

import java.util.Map;
import java.util.Set;

@RestController
@RequestMapping("/api/setup")
public class SetupController {
    private final UserRepository userRepository;
    private final RoleRepository roleRepository;
    private final SystemSettingRepository settingRepository;
    private final PasswordEncoder passwordEncoder;
    private final AuditLogService auditLogService;

    public SetupController(UserRepository userRepository,
                           RoleRepository roleRepository,
                           SystemSettingRepository settingRepository,
                           PasswordEncoder passwordEncoder,
                           AuditLogService auditLogService) {
        this.userRepository = userRepository;
        this.roleRepository = roleRepository;
        this.settingRepository = settingRepository;
        this.passwordEncoder = passwordEncoder;
        this.auditLogService = auditLogService;
    }

    public record SetupStatusResponse(boolean initialized, String companyName, String timezone) {}

    public record InitializeRequest(
            @NotBlank String companyName,
            @NotBlank String timezone,
            @NotBlank String workWeekPattern,
            @NotBlank String adminFullName,
            @NotBlank String adminUsername,
            @NotBlank @Email String adminEmail,
            @NotBlank String adminPassword
    ) {}

    @GetMapping("/status")
    @Transactional(readOnly = true)
    public ApiResponse<SetupStatusResponse> status() {
        boolean initialized = userRepository.count() > 0;
        String companyName = settingRepository.findBySettingKey("company.name")
                .map(SystemSetting::getSettingValue)
                .orElse("Isolative Electrical Pvt. Ltd.");
        String timezone = settingRepository.findBySettingKey("company.timezone")
                .map(SystemSetting::getSettingValue)
                .orElse("Asia/Kolkata");
        return ApiResponse.ok(new SetupStatusResponse(initialized, companyName, timezone));
    }

    @PostMapping("/initialize")
    @Transactional
    public ResponseEntity<ApiResponse<Map<String, Object>>> initialize(@Valid @RequestBody InitializeRequest req) {
        if (userRepository.count() > 0) {
            return ResponseEntity.status(HttpStatus.FORBIDDEN)
                    .body(ApiResponse.error("Initial setup has already been completed and is permanently locked."));
        }

        PasswordValidator.validate(req.adminPassword());

        Role superAdminRole = roleRepository.findByCode("SUPER_ADMIN")
                .orElseThrow(() -> new BusinessRuleException("System SUPER_ADMIN role not found. Ensure Flyway migrations ran."));

        User admin = new User();
        admin.setUsername(req.adminUsername().trim().toLowerCase());
        admin.setEmail(req.adminEmail().trim().toLowerCase());
        admin.setFullName(req.adminFullName().trim());
        admin.setPasswordHash(passwordEncoder.encode(req.adminPassword()));
        admin.setActive(true);
        admin.setRoles(Set.of(superAdminRole));
        User savedAdmin = userRepository.save(admin);

        saveSetting("company.name", req.companyName().trim(), "COMPANY", "Registered legal company name", savedAdmin.getUsername());
        saveSetting("company.timezone", req.timezone().trim(), "COMPANY", "Default attendance and payroll timezone", savedAdmin.getUsername());
        saveSetting("company.work_week", req.workWeekPattern().trim(), "ATTENDANCE", "Configured standard work week", savedAdmin.getUsername());
        saveSetting("company.employee_id_prefix", "IEPL", "EMPLOYEE", "Unique employee code prefix", savedAdmin.getUsername());

        auditLogService.record(
                savedAdmin.getId(),
                savedAdmin.getUsername(),
                "INITIAL_SETUP_COMPLETED",
                "SYSTEM",
                String.valueOf(savedAdmin.getId()),
                "Completed clean system initialization and provisioned first Super Admin account."
        );

        return ResponseEntity.status(HttpStatus.CREATED)
                .body(ApiResponse.ok("System initialized successfully. Please sign in with your Super Admin credentials.",
                        Map.of("username", savedAdmin.getUsername(), "email", savedAdmin.getEmail())));
    }

    private void saveSetting(String key, String value, String category, String description, String actor) {
        SystemSetting setting = settingRepository.findBySettingKey(key).orElseGet(SystemSetting::new);
        setting.setSettingKey(key);
        setting.setSettingValue(value);
        setting.setCategory(category);
        setting.setDescription(description);
        setting.setUpdatedBy(actor);
        settingRepository.save(setting);
    }
}
