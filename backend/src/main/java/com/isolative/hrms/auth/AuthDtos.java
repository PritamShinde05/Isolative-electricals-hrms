package com.isolative.hrms.auth;

import jakarta.validation.constraints.NotBlank;
import java.time.Instant;
import java.util.Set;

public final class AuthDtos {
    private AuthDtos() {}

    public record LoginRequest(@NotBlank String username, @NotBlank String password) {}

    public record LoginResponse(
            String token,
            String tokenType,
            UserProfileResponse user
    ) {}

    public record UserProfileResponse(
            Long id,
            String username,
            String email,
            String fullName,
            Set<String> roles,
            Set<String> permissions,
            Long employeeId,
            String employeeCode,
            boolean mustChangePassword,
            Instant lastLoginAt
    ) {}

    public record ChangePasswordRequest(
            @NotBlank String currentPassword,
            @NotBlank String newPassword
    ) {}

    public record ForgotPasswordRequest(@NotBlank String identifier) {}

    public record ResetPasswordRequest(
            @NotBlank String token,
            @NotBlank String newPassword
    ) {}
}
