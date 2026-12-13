package com.isolative.hrms.auth;

import com.isolative.hrms.audit.AuditLogService;
import com.isolative.hrms.common.exception.BusinessRuleException;
import com.isolative.hrms.common.exception.ResourceNotFoundException;
import com.isolative.hrms.employee.Employee;
import com.isolative.hrms.employee.EmployeeRepository;
import com.isolative.hrms.security.JwtService;
import com.isolative.hrms.security.UserPrincipal;
import com.isolative.hrms.user.*;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.security.authentication.BadCredentialsException;
import org.springframework.security.authentication.LockedException;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.security.SecureRandom;
import java.time.Instant;
import java.time.temporal.ChronoUnit;
import java.util.Base64;
import java.util.HexFormat;
import java.util.Set;
import java.util.stream.Collectors;

@Service
public class AuthService {
    private final UserRepository userRepository;
    private final LoginHistoryRepository loginHistoryRepository;
    private final PasswordResetTokenRepository resetTokenRepository;
    private final EmployeeRepository employeeRepository;
    private final PasswordEncoder passwordEncoder;
    private final JwtService jwtService;
    private final AuditLogService auditLogService;
    private final int maxFailedAttempts;
    private final int lockDurationMinutes;

    public AuthService(UserRepository userRepository,
                       LoginHistoryRepository loginHistoryRepository,
                       PasswordResetTokenRepository resetTokenRepository,
                       EmployeeRepository employeeRepository,
                       PasswordEncoder passwordEncoder,
                       JwtService jwtService,
                       AuditLogService auditLogService,
                       @Value("${hrms.security.max-failed-attempts:5}") int maxFailedAttempts,
                       @Value("${hrms.security.lock-duration-minutes:15}") int lockDurationMinutes) {
        this.userRepository = userRepository;
        this.loginHistoryRepository = loginHistoryRepository;
        this.resetTokenRepository = resetTokenRepository;
        this.employeeRepository = employeeRepository;
        this.passwordEncoder = passwordEncoder;
        this.jwtService = jwtService;
        this.auditLogService = auditLogService;
        this.maxFailedAttempts = maxFailedAttempts;
        this.lockDurationMinutes = lockDurationMinutes;
    }

    @Transactional(noRollbackFor = {BadCredentialsException.class, LockedException.class})
    public AuthDtos.LoginResponse login(AuthDtos.LoginRequest req, String ipAddress, String userAgent) {
        String key = req.username().trim().toLowerCase();
        User user = userRepository.findByUsername(key)
                .or(() -> userRepository.findByEmail(key))
                .orElse(null);

        if (user == null) {
            recordLoginAttempt(null, key, false, ipAddress, userAgent, "Unknown account");
            throw new BadCredentialsException("Invalid credentials");
        }

        if (!user.isActive()) {
            recordLoginAttempt(user.getId(), user.getUsername(), false, ipAddress, userAgent, "Account deactivated");
            throw new LockedException("Your account is deactivated. Please contact HR or System Administrator.");
        }

        if (user.isAccountLocked()) {
            if (user.getLockedUntil() != null && Instant.now().isAfter(user.getLockedUntil())) {
                user.setAccountLocked(false);
                user.setFailedAttempts(0);
                user.setLockedUntil(null);
            } else {
                recordLoginAttempt(user.getId(), user.getUsername(), false, ipAddress, userAgent, "Account temporarily locked");
                throw new LockedException("Account is temporarily locked due to repeated failed login attempts.");
            }
        }

        if (!passwordEncoder.matches(req.password(), user.getPasswordHash())) {
            int attempts = user.getFailedAttempts() + 1;
            user.setFailedAttempts(attempts);
            if (attempts >= maxFailedAttempts) {
                user.setAccountLocked(true);
                user.setLockedUntil(Instant.now().plus(lockDurationMinutes, ChronoUnit.MINUTES));
            }
            userRepository.save(user);
            recordLoginAttempt(user.getId(), user.getUsername(), false, ipAddress, userAgent, "Invalid password");
            throw new BadCredentialsException("Invalid credentials");
        }

        user.setFailedAttempts(0);
        user.setAccountLocked(false);
        user.setLockedUntil(null);
        user.setLastLoginAt(Instant.now());
        userRepository.save(user);

        recordLoginAttempt(user.getId(), user.getUsername(), true, ipAddress, userAgent, null);

        UserPrincipal principal = new UserPrincipal(user);
        String token = jwtService.generateToken(principal);
        return new AuthDtos.LoginResponse(token, "Bearer", buildProfile(user, principal));
    }

    @Transactional(readOnly = true)
    public AuthDtos.UserProfileResponse currentProfile(Long userId) {
        User user = userRepository.findById(userId)
                .orElseThrow(() -> new ResourceNotFoundException("User not found"));
        return buildProfile(user, new UserPrincipal(user));
    }

    @Transactional
    public void changePassword(Long userId, AuthDtos.ChangePasswordRequest req) {
        User user = userRepository.findById(userId)
                .orElseThrow(() -> new ResourceNotFoundException("User not found"));
        if (!passwordEncoder.matches(req.currentPassword(), user.getPasswordHash())) {
            throw new BusinessRuleException("Current password is incorrect.");
        }
        PasswordValidator.validate(req.newPassword());
        user.setPasswordHash(passwordEncoder.encode(req.newPassword()));
        user.setMustChangePassword(false);
        userRepository.save(user);
        auditLogService.record(user.getId(), user.getUsername(), "PASSWORD_CHANGED", "USER", String.valueOf(user.getId()), "User changed account password.");
    }

    @Transactional
    public void requestPasswordReset(String identifier) {
        String key = identifier.trim().toLowerCase();
        userRepository.findByUsername(key).or(() -> userRepository.findByEmail(key)).ifPresent(user -> {
            byte[] bytes = new byte[32];
            new SecureRandom().nextBytes(bytes);
            String rawToken = Base64.getUrlEncoder().withoutPadding().encodeToString(bytes);
            PasswordResetToken prt = new PasswordResetToken();
            prt.setUser(user);
            prt.setTokenHash(sha256(rawToken));
            prt.setExpiresAt(Instant.now().plus(30, ChronoUnit.MINUTES));
            resetTokenRepository.save(prt);
            auditLogService.record(user.getId(), user.getUsername(), "PASSWORD_RESET_REQUESTED", "USER",
                    String.valueOf(user.getId()), "Password reset requested; expiring single-use token generated.");
        });
    }

    @Transactional
    public String adminGenerateResetToken(Long targetUserId, Long adminUserId, String adminUsername) {
        User user = userRepository.findById(targetUserId)
                .orElseThrow(() -> new ResourceNotFoundException("Target user not found"));
        byte[] bytes = new byte[32];
        new SecureRandom().nextBytes(bytes);
        String rawToken = Base64.getUrlEncoder().withoutPadding().encodeToString(bytes);

        PasswordResetToken prt = new PasswordResetToken();
        prt.setUser(user);
        prt.setTokenHash(sha256(rawToken));
        prt.setExpiresAt(Instant.now().plus(30, ChronoUnit.MINUTES));
        resetTokenRepository.save(prt);

        auditLogService.record(adminUserId, adminUsername, "ADMIN_ISSUED_RESET_TOKEN", "USER",
                String.valueOf(user.getId()), "Super Admin generated a 30-minute single-use password reset token for " + user.getUsername());
        return rawToken;
    }

    @Transactional
    public void resetPassword(AuthDtos.ResetPasswordRequest req) {
        PasswordValidator.validate(req.newPassword());
        PasswordResetToken prt = resetTokenRepository.findByTokenHash(sha256(req.token().trim()))
                .orElseThrow(() -> new BusinessRuleException("Invalid or expired password reset token."));

        if (prt.isUsed() || Instant.now().isAfter(prt.getExpiresAt())) {
            throw new BusinessRuleException("Password reset token has expired or has already been used.");
        }

        User user = prt.getUser();
        user.setPasswordHash(passwordEncoder.encode(req.newPassword()));
        user.setAccountLocked(false);
        user.setFailedAttempts(0);
        user.setLockedUntil(null);
        user.setMustChangePassword(false);
        userRepository.save(user);

        prt.setUsed(true);
        prt.setUsedAt(Instant.now());
        resetTokenRepository.save(prt);

        auditLogService.record(user.getId(), user.getUsername(), "PASSWORD_RESET_COMPLETED", "USER",
                String.valueOf(user.getId()), "Password reset completed via single-use expiring token.");
    }

    @Transactional
    public void recordLogout(Long userId, String username) {
        auditLogService.record(userId, username, "USER_LOGOUT", "USER", String.valueOf(userId), "User signed out.");
    }

    private AuthDtos.UserProfileResponse buildProfile(User user, UserPrincipal principal) {
        Employee emp = employeeRepository.findByUserId(user.getId()).orElse(null);
        Set<String> perms = principal.getAuthorities().stream()
                .map(a -> a.getAuthority())
                .filter(a -> a.startsWith("PERM_"))
                .map(a -> a.substring(5))
                .collect(Collectors.toSet());
        return new AuthDtos.UserProfileResponse(
                user.getId(),
                user.getUsername(),
                user.getEmail(),
                user.getFullName(),
                principal.getRoleCodes(),
                perms,
                emp != null ? emp.getId() : null,
                emp != null ? emp.getEmployeeCode() : null,
                user.isMustChangePassword(),
                user.getLastLoginAt()
        );
    }

    private void recordLoginAttempt(Long userId, String username, boolean success, String ip, String ua, String reason) {
        LoginHistory history = new LoginHistory();
        history.setUserId(userId);
        history.setUsername(username);
        history.setSuccess(success);
        history.setIpAddress(ip);
        history.setUserAgent(ua != null && ua.length() > 250 ? ua.substring(0, 250) : ua);
        history.setFailureReason(reason);
        loginHistoryRepository.save(history);
    }

    private String sha256(String value) {
        try {
            MessageDigest md = MessageDigest.getInstance("SHA-256");
            return HexFormat.of().formatHex(md.digest(value.getBytes(StandardCharsets.UTF_8)));
        } catch (Exception e) {
            throw new IllegalStateException("SHA-256 unavailable", e);
        }
    }
}
