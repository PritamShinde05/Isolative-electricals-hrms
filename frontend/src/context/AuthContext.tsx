import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { apiClient, extractApiError, setAuthToken, setUnauthorizedHandler } from '../services/api';
import type { ApiEnvelope, RoleCode, SetupStatus, UserProfile } from '../types/hrms';

interface AuthContextValue {
  user: UserProfile | null;
  setupStatus: SetupStatus | null;
  backendReachable: boolean;
  loading: boolean;
  refreshSetupStatus: () => Promise<void>;
  login: (username: string, password: string) => Promise<void>;
  logout: () => Promise<void>;
  refreshProfile: () => Promise<void>;
  hasRole: (...roles: RoleCode[]) => boolean;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<UserProfile | null>(null);
  const [setupStatus, setSetupStatus] = useState<SetupStatus | null>(null);
  const [backendReachable, setBackendReachable] = useState(true);
  const [loading, setLoading] = useState(true);

  const clearSession = useCallback(() => {
    setAuthToken(null);
    setUser(null);
  }, []);

  useEffect(() => {
    setUnauthorizedHandler(clearSession);
  }, [clearSession]);

  const refreshSetupStatus = useCallback(async () => {
    try {
      const res = await apiClient.get<ApiEnvelope<SetupStatus>>('/setup/status');
      const reachable = res.data.success !== false && res.data.data?.backendReachable !== false;
      setSetupStatus(res.data.data);
      setBackendReachable(reachable);
    } catch (err) {
      const msg = extractApiError(err);
      if (msg.includes('Backend server unreachable')) {
        setBackendReachable(false);
      }
      setSetupStatus({ initialized: true, companyName: 'Isolative Electrical Pvt. Ltd.', timezone: 'Asia/Kolkata' });
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    refreshSetupStatus();
  }, [refreshSetupStatus]);

  const login = async (username: string, password: string) => {
    const res = await apiClient.post<ApiEnvelope<{ token: string; user: UserProfile }>>('/auth/login', {
      username,
      password,
    });
    setAuthToken(res.data.data.token);
    setUser(res.data.data.user);
    setBackendReachable(true);
  };

  const logout = async () => {
    try {
      await apiClient.post('/auth/logout');
    } catch {
      // Ignore network errors during logout cleanup
    } finally {
      clearSession();
    }
  };

  const refreshProfile = async () => {
    const res = await apiClient.get<ApiEnvelope<UserProfile>>('/auth/me');
    setUser(res.data.data);
  };

  const hasRole = useCallback(
    (...roles: RoleCode[]) => {
      if (!user) return false;
      return roles.some((r) => user.roles.includes(r));
    },
    [user]
  );

  return (
    <AuthContext.Provider
      value={{
        user,
        setupStatus,
        backendReachable,
        loading,
        refreshSetupStatus,
        login,
        logout,
        refreshProfile,
        hasRole,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used inside AuthProvider');
  return ctx;
}
