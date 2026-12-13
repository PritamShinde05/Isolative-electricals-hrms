package com.isolative.hrms.user;

import com.isolative.hrms.audit.AuditLogService;
import com.isolative.hrms.auth.AuthService;
import com.isolative.hrms.auth.PasswordValidator;
import com.isolative.hrms.common.exception.BusinessRuleException;
import com.isolative.hrms.common.exception.ResourceNotFoundException;
import com.isolative.hrms.common.response.ApiResponse;
import com.isolative.hrms.common.response.PageResponse;
import com.isolative.hrms.role.Role;
import com.isolative.hrms.role.RoleRepository;
import com.isolative.hrms.security.CurrentUser;
import jakarta.validation.Valid;
import jakarta.validation.constraints.Email;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotEmpty;
import org.springframework.data.domain.PageRequest;
import org.springframework.data.domain.Sort;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.bind.annotation.*;

import java.time.Instant;
import java.util.*;
import java.util.stream.Collectors;

@RestController
@RequestMapping("/api/users")
@PreAuthorize("hasRole('SUPER_ADMIN')")
public class UserManagementController {
    private final UserRepository userRepository;
    private final RoleRepository roleRepository;
    private final PasswordEncoder passwordEncoder;
    private final AuditLogService auditLogService;
    private final CurrentUser currentUser;
    private final AuthService authService;

    public UserManagementController(UserRepository userRepository,
                                    RoleRepository roleRepository,
                                    PasswordEncoder passwordEncoder,
                                    AuditLogService auditLogService,
                                    CurrentUser currentUser,
                                    AuthService authService) {
        this.userRepository = userRepository;
        this.roleRepository = roleRepository;
        this.passwordEncoder = passwordEncoder;
        this.auditLogService = auditLogService;
        this.currentUser = currentUser;
        this.authService = authService;
    }

    public record UserDto(
            Long id, String username, String email, String fullName,
            boolean active, boolean accountLocked, Set<String> roles,
            Instant lastLoginAt, Instant createdAt
    ) {}

    public record CreateUserRequest(
            @NotBlank String username,
            @NotBlank @Email String email,
            @NotBlank String fullName,
            @NotBlank String password,
            @NotEmpty Set<String> roleCodes
    ) {}

    public record UpdateUserRolesRequest(@NotEmpty Set<String> roleCodes) {}

    @GetMapping
    @Transactional(readOnly = true)
    public ApiResponse<PageResponse<UserDto>> list(
            @RequestParam(required = false) String q,
            @RequestParam(defaultValue = "0") int page,
            @RequestParam(defaultValue = "20") int size
    ) {
        var result = userRepository.search(
                (q == null || q.isBlank()) ? null : q.trim(),
                PageRequest.of(page, Math.min(size, 100), Sort.by("createdAt").descending())
        ).map(this::toDto);
        return ApiResponse.ok(PageResponse.from(result));
    }

    @GetMapping("/roles")
    @Transactional(readOnly = true)
    public ApiResponse<List<Role>> roles() {
        return ApiResponse.ok(roleRepository.findAll());
    }

    @PostMapping
    @Transactional
    public ApiResponse<UserDto> create(@Valid @RequestBody CreateUserRequest req) {
        String username = req.username().trim().toLowerCase();
        String email = req.email().trim().toLowerCase();
        if (userRepository.existsByUsername(username)) {
            throw new BusinessRuleException("Username is already registered.");
        }
        if (userRepository.existsByEmail(email)) {
            throw new BusinessRuleException("Email address is already registered.");
        }
        PasswordValidator.validate(req.password());

        Set<Role> roles = resolveRoles(req.roleCodes());
        User user = new User();
        user.setUsername(username);
        user.setEmail(email);
        user.setFullName(req.fullName().trim());
        user.setPasswordHash(passwordEncoder.encode(req.password()));
        user.setActive(true);
        user.setMustChangePassword(true);
        user.setRoles(roles);

        User saved = userRepository.save(user);
        var actor = currentUser.get();
        auditLogService.record(actor.getId(), actor.getUsername(), "USER_CREATED", "USER",
                String.valueOf(saved.getId()), "Provisioned user " + saved.getUsername() + " with roles " + req.roleCodes());
        return ApiResponse.ok("User created", toDto(saved));
    }

    @PutMapping("/{id}/roles")
    @Transactional
    public ApiResponse<UserDto> updateRoles(@PathVariable Long id, @Valid @RequestBody UpdateUserRolesRequest req) {
        User user = userRepository.findById(id).orElseThrow(() -> new ResourceNotFoundException("User not found"));
        Set<Role> roles = resolveRoles(req.roleCodes());
        String oldRoles = user.getRoles().stream().map(Role::getCode).collect(Collectors.joining(","));
        user.setRoles(roles);
        User saved = userRepository.save(user);
        var actor = currentUser.get();
        auditLogService.record(actor.getId(), actor.getUsername(), "USER_ROLES_UPDATED", "USER",
                String.valueOf(saved.getId()), "Changed roles from [" + oldRoles + "] to " + req.roleCodes());
        return ApiResponse.ok("Roles updated", toDto(saved));
    }

    @PutMapping("/{id}/status")
    @Transactional
    public ApiResponse<UserDto> updateStatus(@PathVariable Long id, @RequestParam boolean active) {
        User user = userRepository.findById(id).orElseThrow(() -> new ResourceNotFoundException("User not found"));
        if (Objects.equals(user.getId(), currentUser.get().getId()) && !active) {
            throw new BusinessRuleException("You cannot deactivate your own Super Admin account.");
        }
        user.setActive(active);
        if (active) {
            user.setAccountLocked(false);
            user.setFailedAttempts(0);
            user.setLockedUntil(null);
        }
        User saved = userRepository.save(user);
        var actor = currentUser.get();
        auditLogService.record(actor.getId(), actor.getUsername(), active ? "USER_ACTIVATED" : "USER_DEACTIVATED",
                "USER", String.valueOf(saved.getId()), "Updated active status to " + active);
        return ApiResponse.ok("User status updated", toDto(saved));
    }

    @PostMapping("/{id}/reset-token")
    public ApiResponse<Map<String, String>> issueResetToken(@PathVariable Long id) {
        var actor = currentUser.get();
        String token = authService.adminGenerateResetToken(id, actor.getId(), actor.getUsername());
        return ApiResponse.ok("Single-use reset token generated (valid for 30 minutes)", Map.of("resetToken", token));
    }

    private Set<Role> resolveRoles(Set<String> codes) {
        Set<Role> roles = new HashSet<>();
        for (String code : codes) {
            Role role = roleRepository.findByCode(code.trim().toUpperCase())
                    .orElseThrow(() -> new BusinessRuleException("Invalid role code: " + code));
            roles.add(role);
        }
        return roles;
    }

    private UserDto toDto(User u) {
        return new UserDto(
                u.getId(), u.getUsername(), u.getEmail(), u.getFullName(),
                u.isActive(), u.isAccountLocked(),
                u.getRoles().stream().map(Role::getCode).collect(Collectors.toSet()),
                u.getLastLoginAt(), u.getCreatedAt()
        );
    }
}
