import React, { useEffect, useState } from 'react';
import { Link, Outlet, useLocation } from 'react-router-dom';
import {
  LayoutDashboard,
  Users,
  Building2,
  Briefcase,
  UserCheck,
  Clock,
  Fingerprint,
  CalendarClock,
  CalendarDays,
  IndianRupee,
  FileText,
  TrendingUp,
  FolderLock,
  Bell,
  Megaphone,
  BarChart3,
  ShieldCheck,
  Settings,
  UserCog,
  LogOut,
  Menu,
  X,
  KeyRound,
  AlertCircle,
  PanelLeftClose,
  PanelLeftOpen,
} from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { useToast } from '../../context/ToastContext';
import { apiClient, extractApiError } from '../../services/api';
import { Modal } from '../ui/DataPrimitives';
import type { ApiEnvelope, RoleCode } from '../../types/hrms';

interface NavItem {
  to: string;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
  roles: RoleCode[];
}

const NAV_ITEMS: NavItem[] = [
  { to: '/dashboard', label: 'Dashboard', icon: LayoutDashboard, roles: ['SUPER_ADMIN', 'HR_MANAGER', 'DEPARTMENT_MANAGER', 'FINANCE_OFFICER', 'EMPLOYEE', 'RECRUITER'] },
  { to: '/ess', label: 'My Workspace (ESS)', icon: UserCheck, roles: ['SUPER_ADMIN', 'HR_MANAGER', 'DEPARTMENT_MANAGER', 'FINANCE_OFFICER', 'EMPLOYEE', 'RECRUITER'] },
  { to: '/mss', label: 'Team Portal (MSS)', icon: Users, roles: ['SUPER_ADMIN', 'HR_MANAGER', 'DEPARTMENT_MANAGER'] },
  { to: '/employees', label: 'Employees', icon: Users, roles: ['SUPER_ADMIN', 'HR_MANAGER', 'DEPARTMENT_MANAGER', 'FINANCE_OFFICER'] },
  { to: '/departments', label: 'Departments & Roles', icon: Building2, roles: ['SUPER_ADMIN', 'HR_MANAGER'] },
  { to: '/recruitment', label: 'Recruitment', icon: Briefcase, roles: ['SUPER_ADMIN', 'HR_MANAGER', 'RECRUITER'] },
  { to: '/onboarding', label: 'Onboarding', icon: UserCheck, roles: ['SUPER_ADMIN', 'HR_MANAGER', 'RECRUITER'] },
  { to: '/attendance', label: 'Attendance', icon: Clock, roles: ['SUPER_ADMIN', 'HR_MANAGER', 'DEPARTMENT_MANAGER', 'FINANCE_OFFICER', 'EMPLOYEE', 'RECRUITER'] },
  { to: '/biometric', label: 'Biometric Sync', icon: Fingerprint, roles: ['SUPER_ADMIN', 'HR_MANAGER'] },
  { to: '/shifts', label: 'Shifts & Holidays', icon: CalendarClock, roles: ['SUPER_ADMIN', 'HR_MANAGER'] },
  { to: '/leaves', label: 'Leave Management', icon: CalendarDays, roles: ['SUPER_ADMIN', 'HR_MANAGER', 'DEPARTMENT_MANAGER', 'FINANCE_OFFICER', 'EMPLOYEE', 'RECRUITER'] },
  { to: '/payroll', label: 'Payroll Engine', icon: IndianRupee, roles: ['SUPER_ADMIN', 'FINANCE_OFFICER'] },
  { to: '/payslips', label: 'My Payslips', icon: FileText, roles: ['SUPER_ADMIN', 'HR_MANAGER', 'DEPARTMENT_MANAGER', 'FINANCE_OFFICER', 'EMPLOYEE', 'RECRUITER'] },
  { to: '/performance', label: 'Performance', icon: TrendingUp, roles: ['SUPER_ADMIN', 'HR_MANAGER', 'DEPARTMENT_MANAGER', 'FINANCE_OFFICER', 'EMPLOYEE', 'RECRUITER'] },
  { to: '/documents', label: 'Document Vault', icon: FolderLock, roles: ['SUPER_ADMIN', 'HR_MANAGER', 'DEPARTMENT_MANAGER', 'FINANCE_OFFICER', 'EMPLOYEE', 'RECRUITER'] },
  { to: '/announcements', label: 'Announcements', icon: Megaphone, roles: ['SUPER_ADMIN', 'HR_MANAGER', 'DEPARTMENT_MANAGER', 'FINANCE_OFFICER', 'EMPLOYEE', 'RECRUITER'] },
  { to: '/reports', label: 'Reports', icon: BarChart3, roles: ['SUPER_ADMIN', 'HR_MANAGER', 'DEPARTMENT_MANAGER', 'FINANCE_OFFICER', 'RECRUITER'] },
  { to: '/users', label: 'User Accounts', icon: UserCog, roles: ['SUPER_ADMIN'] },
  { to: '/audit-logs', label: 'Audit Logs', icon: ShieldCheck, roles: ['SUPER_ADMIN'] },
  { to: '/settings', label: 'System Settings', icon: Settings, roles: ['SUPER_ADMIN', 'HR_MANAGER'] },
];

interface NotificationItem {
  id: number;
  title: string;
  message: string;
  read: boolean;
  createdAt: string;
}

export function AppShell() {
  const { user, logout, backendReachable } = useAuth();
  const { notify } = useToast();
  const location = useLocation();
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);
  const [notifOpen, setNotifOpen] = useState(false);
  const [notifications, setNotifications] = useState<NotificationItem[]>([]);
  const [unreadCount, setUnreadCount] = useState(0);
  const [pwdModalOpen, setPwdModalOpen] = useState(false);
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');

  const allowedNav = NAV_ITEMS.filter((item) =>
    user?.roles.some((role) => item.roles.includes(role))
  );

  const activeNav = allowedNav.find((item) => location.pathname.startsWith(item.to));

  const fetchNotifications = async () => {
    try {
      const res = await apiClient.get<ApiEnvelope<{ items: NotificationItem[]; unreadCount: number }>>('/notifications');
      setNotifications(res.data.data.items);
      setUnreadCount(res.data.data.unreadCount);
    } catch {
      // Quietly handle when backend offline
    }
  };

  useEffect(() => {
    fetchNotifications();
  }, [location.pathname]);

  const markRead = async (id: number) => {
    try {
      await apiClient.put(`/notifications/${id}/read`);
      fetchNotifications();
    } catch (err) {
      notify(extractApiError(err), 'error');
    }
  };

  const handlePasswordChange = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await apiClient.post('/auth/change-password', { currentPassword, newPassword });
      notify('Password changed successfully.', 'success');
      setPwdModalOpen(false);
      setCurrentPassword('');
      setNewPassword('');
    } catch (err) {
      notify(extractApiError(err), 'error');
    }
  };

  const SidebarContent = ({ compact }: { compact: boolean }) => (
    <div className="flex h-full flex-col bg-slate-900 text-slate-200">
      <div className="flex h-16 items-center justify-between border-b border-slate-800 px-4">
        {!compact && (
          <div className="min-w-0">
            <div className="truncate font-display text-sm font-bold tracking-tight text-white">
              ISOLATIVE HRMS
            </div>
            <div className="truncate text-[11px] text-slate-400">
              Isolative Electrical Pvt. Ltd.
            </div>
          </div>
        )}
        <button
          type="button"
          onClick={() => setSidebarCollapsed(!sidebarCollapsed)}
          className="hidden rounded p-1.5 text-slate-400 hover:bg-slate-800 hover:text-white lg:block"
          aria-label="Toggle sidebar"
        >
          {compact ? <PanelLeftOpen className="h-4 w-4" /> : <PanelLeftClose className="h-4 w-4" />}
        </button>
      </div>

      <nav className="flex-1 space-y-0.5 overflow-y-auto px-2.5 py-3">
        {allowedNav.map((item) => {
          const Icon = item.icon;
          const active = location.pathname === item.to || location.pathname.startsWith(item.to + '/');
          return (
            <Link
              key={item.to}
              to={item.to}
              onClick={() => setMobileOpen(false)}
              title={compact ? item.label : undefined}
              className={`flex items-center gap-3 rounded-md px-3 py-2 text-sm font-medium transition-colors whitespace-nowrap ${
                active
                  ? 'bg-blue-700 text-white'
                  : 'text-slate-300 hover:bg-slate-800 hover:text-white'
              }`}
            >
              <Icon className="h-4 w-4 shrink-0" />
              {!compact && <span className="truncate">{item.label}</span>}
            </Link>
          );
        })}
      </nav>

      <div className="border-t border-slate-800 p-3">
        {!compact && user && (
          <div className="mb-2 px-2">
            <div className="truncate text-xs font-semibold text-white">{user.fullName}</div>
            <div className="truncate font-mono text-[11px] text-slate-400">
              {user.roles.join(', ')}
            </div>
          </div>
        )}
        <button
          type="button"
          onClick={() => setPwdModalOpen(true)}
          className="flex w-full items-center gap-2.5 rounded-md px-3 py-2 text-xs font-medium text-slate-300 hover:bg-slate-800 hover:text-white whitespace-nowrap"
        >
          <KeyRound className="h-4 w-4 shrink-0" />
          {!compact && <span>Change Password</span>}
        </button>
        <button
          type="button"
          onClick={logout}
          className="mt-0.5 flex w-full items-center gap-2.5 rounded-md px-3 py-2 text-xs font-medium text-red-300 hover:bg-slate-800 hover:text-red-200 whitespace-nowrap"
        >
          <LogOut className="h-4 w-4 shrink-0" />
          {!compact && <span>Sign Out</span>}
        </button>
      </div>
    </div>
  );

  return (
    <div className="flex min-h-screen bg-slate-50 text-slate-900">
      <aside
        className={`hidden shrink-0 border-r border-slate-200 transition-all duration-150 lg:block ${
          sidebarCollapsed ? 'w-16' : 'w-64'
        }`}
      >
        <div className="sticky top-0 h-screen">
          <SidebarContent compact={sidebarCollapsed} />
        </div>
      </aside>

      {mobileOpen && (
        <div className="fixed inset-0 z-50 flex lg:hidden">
          <div className="w-64">
            <SidebarContent compact={false} />
          </div>
          <div className="flex-1 bg-slate-900/50" onClick={() => setMobileOpen(false)}>
            <button
              type="button"
              onClick={() => setMobileOpen(false)}
              className="m-4 rounded-md bg-white p-2 text-slate-700"
              aria-label="Close navigation"
            >
              <X className="h-5 w-5" />
            </button>
          </div>
        </div>
      )}

      <div className="flex min-w-0 flex-1 flex-col">
        <header className="sticky top-0 z-30 flex h-16 items-center justify-between gap-4 border-b border-slate-200 bg-white px-4 sm:px-6">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setMobileOpen(true)}
              className="rounded-md p-2 text-slate-600 hover:bg-slate-100 lg:hidden"
              aria-label="Open menu"
            >
              <Menu className="h-5 w-5" />
            </button>
            <div className="flex items-center gap-2 text-sm text-slate-500 truncate">
              <span className="font-medium text-slate-700 whitespace-nowrap">Isolative HRMS</span>
              <span aria-hidden="true">/</span>
              <span className="font-semibold text-slate-900 truncate">
                {activeNav?.label || 'Portal'}
              </span>
            </div>
          </div>

          <div className="flex items-center gap-3 shrink-0">
            <div className="relative">
              <button
                type="button"
                onClick={() => {
                  setNotifOpen(!notifOpen);
                  fetchNotifications();
                }}
                className="relative flex items-center gap-1.5 rounded-md border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 whitespace-nowrap"
              >
                <Bell className="h-4 w-4 text-slate-600" />
                <span className="hidden sm:inline">Notifications</span>
                {unreadCount > 0 && (
                  <span className="font-mono font-semibold text-blue-700 tabular-nums">
                    ({unreadCount})
                  </span>
                )}
              </button>

              {notifOpen && (
                <div className="absolute right-0 mt-2 w-80 rounded-lg border border-slate-200 bg-white shadow-lg z-40">
                  <div className="flex items-center justify-between border-b border-slate-200 px-4 py-2.5">
                    <span className="text-xs font-semibold text-slate-900">Notifications</span>
                    <button
                      type="button"
                      onClick={async () => {
                        await apiClient.put('/notifications/read-all');
                        fetchNotifications();
                      }}
                      className="text-xs font-medium text-blue-700 hover:underline"
                    >
                      Mark all read
                    </button>
                  </div>
                  <div className="max-h-72 overflow-y-auto divide-y divide-slate-100">
                    {notifications.length === 0 ? (
                      <div className="px-4 py-6 text-center text-xs text-slate-500">
                        No notifications yet.
                      </div>
                    ) : (
                      notifications.map((n) => (
                        <div
                          key={n.id}
                          onClick={() => !n.read && markRead(n.id)}
                          className={`cursor-pointer px-4 py-3 text-xs hover:bg-slate-50 ${
                            n.read ? 'text-slate-500' : 'bg-blue-50/40 text-slate-900'
                          }`}
                        >
                          <div className="font-semibold">{n.title}</div>
                          <div className="mt-0.5 leading-relaxed">{n.message}</div>
                        </div>
                      ))
                    )}
                  </div>
                </div>
              )}
            </div>

            {user && (
              <div className="hidden sm:flex items-center gap-2 border-l border-slate-200 pl-3 text-xs text-slate-600">
                <span className="font-medium text-slate-900">{user.fullName}</span>
                {user.employeeCode && (
                  <>
                    <span aria-hidden="true">·</span>
                    <span className="font-mono tabular-nums">{user.employeeCode}</span>
                  </>
                )}
              </div>
            )}
          </div>
        </header>

        {!backendReachable && (
          <div className="flex items-center gap-2 border-b border-amber-200 bg-amber-50 px-6 py-2.5 text-xs text-amber-900">
            <AlertCircle className="h-4 w-4 shrink-0 text-amber-700" />
            <span>
              Spring Boot backend is unreachable at <code className="font-mono">/api</code>. Start MySQL 8 and the Java 21 Spring Boot server on port 8080 to load live records.
            </span>
          </div>
        )}

        <main className="mx-auto w-full max-w-[1360px] flex-1 p-4 sm:p-6">
          <Outlet />
        </main>
      </div>

      <Modal open={pwdModalOpen} title="Change Account Password" onClose={() => setPwdModalOpen(false)}>
        <form onSubmit={handlePasswordChange} className="space-y-4">
          <div>
            <label className="block text-xs font-medium text-slate-700">Current Password</label>
            <input
              type="password"
              required
              value={currentPassword}
              onChange={(e) => setCurrentPassword(e.target.value)}
              className="mt-1 w-full rounded-md border border-slate-300 px-3 py-2 text-sm focus:border-blue-700 focus:outline-none"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-700">
              New Password (min 8 chars, uppercase, lowercase, digit)
            </label>
            <input
              type="password"
              required
              value={newPassword}
              onChange={(e) => setNewPassword(e.target.value)}
              className="mt-1 w-full rounded-md border border-slate-300 px-3 py-2 text-sm focus:border-blue-700 focus:outline-none"
            />
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={() => setPwdModalOpen(false)}
              className="rounded-md border border-slate-300 px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="rounded-md bg-blue-700 px-4 py-2 text-sm font-medium text-white hover:bg-blue-800"
            >
              Update Password
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
