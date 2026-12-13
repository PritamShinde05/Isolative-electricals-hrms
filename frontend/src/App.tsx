/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React from 'react';
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { AuthProvider, useAuth } from './context/AuthContext';
import { ToastProvider } from './context/ToastContext';
import { AppShell } from './components/layout/AppShell';
import { SetupWizardPage } from './pages/auth/SetupWizardPage';
import { LoginPage } from './pages/auth/LoginPage';
import { ForgotResetPasswordPage } from './pages/auth/ForgotResetPasswordPage';
import { DashboardPage } from './pages/dashboard/DashboardPage';
import { EmployeesPage } from './pages/employees/EmployeesPage';
import { EmployeeProfilePage } from './pages/employees/EmployeeProfilePage';
import { DepartmentsPage } from './pages/departments/DepartmentsPage';
import { RecruitmentPage } from './pages/recruitment/RecruitmentPage';
import { OnboardingPage } from './pages/onboarding/OnboardingPage';
import { AttendancePage } from './pages/attendance/AttendancePage';
import { BiometricPage } from './pages/biometric/BiometricPage';
import { ShiftsPage } from './pages/shifts/ShiftsPage';
import { LeavePage } from './pages/leave/LeavePage';
import { PayrollPage } from './pages/payroll/PayrollPage';
import { MyPayslipsPage } from './pages/payroll/MyPayslipsPage';
import { EssPortalPage } from './pages/ess/EssPortalPage';
import { MssPortalPage } from './pages/mss/MssPortalPage';
import { PerformancePage } from './pages/performance/PerformancePage';
import { DocumentsPage } from './pages/documents/DocumentsPage';
import { AnnouncementsPage } from './pages/announcements/AnnouncementsPage';
import { ReportsPage } from './pages/reports/ReportsPage';
import { UsersManagementPage } from './pages/settings/UsersManagementPage';
import { AuditLogsPage } from './pages/settings/AuditLogsPage';
import { SettingsPage } from './pages/settings/SettingsPage';
import type { RoleCode } from './types/hrms';

function ProtectedRoute({
  children,
  allowedRoles,
}: {
  children: React.ReactNode;
  allowedRoles?: RoleCode[];
}) {
  const { user, setupStatus, loading, hasRole } = useAuth();

  if (loading) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-slate-50 text-sm text-slate-600">
        Initializing Isolative HRMS...
      </div>
    );
  }

  if (setupStatus && !setupStatus.initialized) {
    return <Navigate to="/setup" replace />;
  }

  if (!user) {
    return <Navigate to="/login" replace />;
  }

  if (allowedRoles && !hasRole(...allowedRoles)) {
    return <Navigate to="/dashboard" replace />;
  }

  return <>{children}</>;
}

function SetupGate({ children }: { children: React.ReactNode }) {
  const { setupStatus, loading } = useAuth();
  if (loading) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-slate-50 text-sm text-slate-600">
        Checking system initialization...
      </div>
    );
  }
  if (setupStatus && !setupStatus.initialized) {
    return <Navigate to="/setup" replace />;
  }
  return <>{children}</>;
}

export default function App() {
  return (
    <ToastProvider>
      <AuthProvider>
        <BrowserRouter>
          <Routes>
            <Route path="/setup" element={<SetupWizardPage />} />
            <Route
              path="/login"
              element={
                <SetupGate>
                  <LoginPage />
                </SetupGate>
              }
            />
            <Route
              path="/forgot-password"
              element={
                <SetupGate>
                  <ForgotResetPasswordPage />
                </SetupGate>
              }
            />

            <Route
              element={
                <ProtectedRoute>
                  <AppShell />
                </ProtectedRoute>
              }
            >
              <Route path="/dashboard" element={<DashboardPage />} />
              <Route path="/ess" element={<EssPortalPage />} />
              <Route
                path="/mss"
                element={
                  <ProtectedRoute allowedRoles={['SUPER_ADMIN', 'HR_MANAGER', 'DEPARTMENT_MANAGER']}>
                    <MssPortalPage />
                  </ProtectedRoute>
                }
              />
              <Route
                path="/employees"
                element={
                  <ProtectedRoute allowedRoles={['SUPER_ADMIN', 'HR_MANAGER', 'DEPARTMENT_MANAGER', 'FINANCE_OFFICER']}>
                    <EmployeesPage />
                  </ProtectedRoute>
                }
              />
              <Route path="/employees/:id" element={<EmployeeProfilePage />} />
              <Route
                path="/departments"
                element={
                  <ProtectedRoute allowedRoles={['SUPER_ADMIN', 'HR_MANAGER']}>
                    <DepartmentsPage />
                  </ProtectedRoute>
                }
              />
              <Route
                path="/recruitment"
                element={
                  <ProtectedRoute allowedRoles={['SUPER_ADMIN', 'HR_MANAGER', 'RECRUITER', 'DEPARTMENT_MANAGER']}>
                    <RecruitmentPage />
                  </ProtectedRoute>
                }
              />
              <Route
                path="/onboarding"
                element={
                  <ProtectedRoute allowedRoles={['SUPER_ADMIN', 'HR_MANAGER', 'RECRUITER']}>
                    <OnboardingPage />
                  </ProtectedRoute>
                }
              />
              <Route path="/attendance" element={<AttendancePage />} />
              <Route
                path="/biometric"
                element={
                  <ProtectedRoute allowedRoles={['SUPER_ADMIN', 'HR_MANAGER']}>
                    <BiometricPage />
                  </ProtectedRoute>
                }
              />
              <Route
                path="/shifts"
                element={
                  <ProtectedRoute allowedRoles={['SUPER_ADMIN', 'HR_MANAGER']}>
                    <ShiftsPage />
                  </ProtectedRoute>
                }
              />
              <Route path="/leaves" element={<LeavePage />} />
              <Route
                path="/payroll"
                element={
                  <ProtectedRoute allowedRoles={['SUPER_ADMIN', 'FINANCE_OFFICER']}>
                    <PayrollPage />
                  </ProtectedRoute>
                }
              />
              <Route path="/payslips" element={<MyPayslipsPage />} />
              <Route path="/performance" element={<PerformancePage />} />
              <Route path="/documents" element={<DocumentsPage />} />
              <Route path="/announcements" element={<AnnouncementsPage />} />
              <Route
                path="/reports"
                element={
                  <ProtectedRoute allowedRoles={['SUPER_ADMIN', 'HR_MANAGER', 'DEPARTMENT_MANAGER', 'FINANCE_OFFICER', 'RECRUITER']}>
                    <ReportsPage />
                  </ProtectedRoute>
                }
              />
              <Route
                path="/users"
                element={
                  <ProtectedRoute allowedRoles={['SUPER_ADMIN']}>
                    <UsersManagementPage />
                  </ProtectedRoute>
                }
              />
              <Route
                path="/audit-logs"
                element={
                  <ProtectedRoute allowedRoles={['SUPER_ADMIN']}>
                    <AuditLogsPage />
                  </ProtectedRoute>
                }
              />
              <Route
                path="/settings"
                element={
                  <ProtectedRoute allowedRoles={['SUPER_ADMIN', 'HR_MANAGER']}>
                    <SettingsPage />
                  </ProtectedRoute>
                }
              />
            </Route>

            <Route path="*" element={<Navigate to="/dashboard" replace />} />
          </Routes>
        </BrowserRouter>
      </AuthProvider>
    </ToastProvider>
  );
}
