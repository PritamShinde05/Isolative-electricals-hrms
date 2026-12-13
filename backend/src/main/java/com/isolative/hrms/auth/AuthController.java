package com.isolative.hrms.auth;

import com.isolative.hrms.common.response.ApiResponse;
import com.isolative.hrms.common.response.PageResponse;
import com.isolative.hrms.security.CurrentUser;
import com.isolative.hrms.security.UserPrincipal;
import com.isolative.hrms.user.LoginHistory;
import com.isolative.hrms.user.LoginHistoryRepository;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.validation.Valid;
import org.springframework.data.domain.PageRequest;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.*;

@RestController
@RequestMapping("/api/auth")
public class AuthController {
    private final AuthService authService;
    private final CurrentUser currentUser;
    private final LoginHistoryRepository loginHistoryRepository;

    public AuthController(AuthService authService, CurrentUser currentUser, LoginHistoryRepository loginHistoryRepository) {
        this.authService = authService;
        this.currentUser = currentUser;
        this.loginHistoryRepository = loginHistoryRepository;
    }

    @PostMapping("/login")
    public ApiResponse<AuthDtos.LoginResponse> login(@Valid @RequestBody AuthDtos.LoginRequest req,
                                                     HttpServletRequest httpRequest) {
        String ip = httpRequest.getRemoteAddr();
        String ua = httpRequest.getHeader("User-Agent");
        return ApiResponse.ok("Login successful", authService.login(req, ip, ua));
    }

    @PostMapping("/logout")
    public ApiResponse<Void> logout() {
        UserPrincipal principal = currentUser.get();
        authService.recordLogout(principal.getId(), principal.getUsername());
        return ApiResponse.ok("Logged out successfully", null);
    }

    @GetMapping("/me")
    public ApiResponse<AuthDtos.UserProfileResponse> me() {
        return ApiResponse.ok(authService.currentProfile(currentUser.get().getId()));
    }

    @PostMapping("/change-password")
    public ApiResponse<Void> changePassword(@Valid @RequestBody AuthDtos.ChangePasswordRequest req) {
        authService.changePassword(currentUser.get().getId(), req);
        return ApiResponse.ok("Password changed successfully", null);
    }

    @PostMapping("/forgot-password")
    public ApiResponse<Void> forgotPassword(@Valid @RequestBody AuthDtos.ForgotPasswordRequest req) {
        authService.requestPasswordReset(req.identifier());
        return ApiResponse.ok("If the account exists, a password reset request has been logged. Contact your administrator or check company email for the single-use token.", null);
    }

    @PostMapping("/reset-password")
    public ApiResponse<Void> resetPassword(@Valid @RequestBody AuthDtos.ResetPasswordRequest req) {
        authService.resetPassword(req);
        return ApiResponse.ok("Password has been reset successfully. You may now sign in.", null);
    }

    @GetMapping("/login-history")
    public ApiResponse<PageResponse<LoginHistory>> myLoginHistory(@RequestParam(defaultValue = "0") int page,
                                                                  @RequestParam(defaultValue = "20") int size) {
        UserPrincipal p = currentUser.get();
        return ApiResponse.ok(PageResponse.from(
                loginHistoryRepository.findByUsernameOrderByLoginAtDesc(p.getUsername(), PageRequest.of(page, Math.min(size, 100)))
        ));
    }

    @GetMapping("/login-history/all")
    @PreAuthorize("hasRole('SUPER_ADMIN')")
    public ApiResponse<PageResponse<LoginHistory>> allLoginHistory(@RequestParam(defaultValue = "0") int page,
                                                                   @RequestParam(defaultValue = "20") int size) {
        return ApiResponse.ok(PageResponse.from(
                loginHistoryRepository.findAllByOrderByLoginAtDesc(PageRequest.of(page, Math.min(size, 100)))
        ));
    }
}
