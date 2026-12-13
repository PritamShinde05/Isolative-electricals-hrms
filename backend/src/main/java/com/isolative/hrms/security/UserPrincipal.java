package com.isolative.hrms.security;

import com.isolative.hrms.user.User;
import org.springframework.security.core.GrantedAuthority;
import org.springframework.security.core.authority.SimpleGrantedAuthority;
import org.springframework.security.core.userdetails.UserDetails;

import java.time.Instant;
import java.util.Collection;
import java.util.HashSet;
import java.util.Set;

public class UserPrincipal implements UserDetails {
    private final Long id;
    private final String username;
    private final String email;
    private final String fullName;
    private final String passwordHash;
    private final boolean active;
    private final boolean accountLocked;
    private final Instant lockedUntil;
    private final Set<String> roleCodes;
    private final Set<GrantedAuthority> authorities;

    public UserPrincipal(User user) {
        this.id = user.getId();
        this.username = user.getUsername();
        this.email = user.getEmail();
        this.fullName = user.getFullName();
        this.passwordHash = user.getPasswordHash();
        this.active = user.isActive();
        this.accountLocked = user.isAccountLocked();
        this.lockedUntil = user.getLockedUntil();

        Set<String> codes = new HashSet<>();
        Set<GrantedAuthority> auths = new HashSet<>();
        user.getRoles().forEach(role -> {
            if (role.isActive()) {
                codes.add(role.getCode());
                auths.add(new SimpleGrantedAuthority("ROLE_" + role.getCode()));
                role.getPermissions().forEach(perm ->
                        auths.add(new SimpleGrantedAuthority("PERM_" + perm.getCode()))
                );
            }
        });
        this.roleCodes = Set.copyOf(codes);
        this.authorities = Set.copyOf(auths);
    }

    public Long getId() { return id; }
    public String getEmail() { return email; }
    public String getFullName() { return fullName; }
    public Set<String> getRoleCodes() { return roleCodes; }

    @Override
    public Collection<? extends GrantedAuthority> getAuthorities() { return authorities; }

    @Override
    public String getPassword() { return passwordHash; }

    @Override
    public String getUsername() { return username; }

    @Override
    public boolean isAccountNonExpired() { return true; }

    @Override
    public boolean isAccountNonLocked() {
        if (!accountLocked) return true;
        return lockedUntil != null && Instant.now().isAfter(lockedUntil);
    }

    @Override
    public boolean isCredentialsNonExpired() { return true; }

    @Override
    public boolean isEnabled() { return active; }
}
