package com.isolative.hrms.security;

import org.springframework.security.core.Authentication;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.stereotype.Component;

@Component
public class CurrentUser {
    public UserPrincipal get() {
        Authentication auth = SecurityContextHolder.getContext().getAuthentication();
        if (auth == null || !(auth.getPrincipal() instanceof UserPrincipal principal)) {
            throw new IllegalStateException("No authenticated user in security context");
        }
        return principal;
    }

    public boolean hasRole(String roleCode) {
        return get().getRoleCodes().contains(roleCode);
    }

    public boolean hasAnyRole(String... roleCodes) {
        UserPrincipal p = get();
        for (String r : roleCodes) {
            if (p.getRoleCodes().contains(r)) return true;
        }
        return false;
    }
}
