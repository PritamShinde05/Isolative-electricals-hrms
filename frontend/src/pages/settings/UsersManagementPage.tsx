import React, { useEffect, useState } from 'react';
import { KeyRound, Plus, Shield, UserCheck, UserX } from 'lucide-react';
import { useToast } from '../../context/ToastContext';
import { apiClient, extractApiError } from '../../services/api';
import { ConfirmDialog, EmptyState, formatDateTime, Modal, PageHeader, StatusLabel } from '../../components/ui/DataPrimitives';
import type { ApiEnvelope, PageResult, RoleCode } from '../../types/hrms';

interface UserAccount {
  id: number;
  username: string;
  email: string;
  fullName: string;
  active: boolean;
  accountLocked: boolean;
  roles: RoleCode[];
  lastLoginAt: string | null;
  createdAt: string;
}

interface RoleItem {
  id: number;
  code: RoleCode;
  name: string;
}

interface LoginHistoryItem {
  id: number;
  username: string;
  ipAddress: string | null;
  status: string;
  failureReason: string | null;
  loginAt: string;
}

export function UsersManagementPage() {
  const { notify } = useToast();
  const [tab, setTab] = useState<'users' | 'history'>('users');
  const [users, setUsers] = useState<UserAccount[]>([]);
  const [roles, setRoles] = useState<RoleItem[]>([]);
  const [history, setHistory] = useState<LoginHistoryItem[]>([]);
  const [q, setQ] = useState('');
  const [loading, setLoading] = useState(true);

  const [createOpen, setCreateOpen] = useState(false);
  const [createForm, setCreateForm] = useState({
    username: '',
    email: '',
    fullName: '',
    password: '',
    roleCodes: ['HR_MANAGER'] as RoleCode[],
  });

  const [editRolesUser, setEditRolesUser] = useState<UserAccount | null>(null);
  const [selectedRoles, setSelectedRoles] = useState<RoleCode[]>([]);

  const [statusConfirmUser, setStatusConfirmUser] = useState<UserAccount | null>(null);
  const [issuedTokenInfo, setIssuedTokenInfo] = useState<{ username: string; token: string } | null>(null);

  const loadData = async () => {
    setLoading(true);
    try {
      const [uRes, rRes, hRes] = await Promise.all([
        apiClient.get<ApiEnvelope<PageResult<UserAccount>>>('/users', { params: { q: q || undefined, size: 50 } }),
        apiClient.get<ApiEnvelope<RoleItem[]>>('/users/roles'),
        apiClient.get<ApiEnvelope<PageResult<LoginHistoryItem>>>('/auth/login-history/all', { params: { size: 50 } }),
      ]);
      setUsers(uRes.data.data.content || []);
      setRoles(rRes.data.data || []);
      setHistory(hRes.data.data.content || []);
    } catch (err) {
      notify(extractApiError(err), 'error');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, [q]);

  const handleCreateUser = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await apiClient.post('/users', createForm);
      notify('User account provisioned.', 'success');
      setCreateOpen(false);
      setCreateForm({ username: '', email: '', fullName: '', password: '', roleCodes: ['HR_MANAGER'] });
      loadData();
    } catch (err) {
      notify(extractApiError(err), 'error');
    }
  };

  const handleSaveRoles = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editRolesUser) return;
    try {
      await apiClient.put(`/users/${editRolesUser.id}/roles`, { roleCodes: selectedRoles });
      notify('User roles updated.', 'success');
      setEditRolesUser(null);
      loadData();
    } catch (err) {
      notify(extractApiError(err), 'error');
    }
  };

  const handleToggleStatus = async () => {
    if (!statusConfirmUser) return;
    try {
      await apiClient.put(`/users/${statusConfirmUser.id}/status`, null, {
        params: { active: !statusConfirmUser.active },
      });
      notify(`User ${statusConfirmUser.active ? 'deactivated' : 'activated'}.`, 'success');
      setStatusConfirmUser(null);
      loadData();
    } catch (err) {
      notify(extractApiError(err), 'error');
    }
  };

  const handleIssueResetToken = async (user: UserAccount) => {
    try {
      const res = await apiClient.post<ApiEnvelope<{ resetToken: string }>>(`/users/${user.id}/reset-token`);
      setIssuedTokenInfo({ username: user.username, token: res.data.data.resetToken });
    } catch (err) {
      notify(extractApiError(err), 'error');
    }
  };

  const toggleRoleInArray = (list: RoleCode[], code: RoleCode): RoleCode[] =>
    list.includes(code) ? list.filter((r) => r !== code) : [...list, code];

  return (
    <div className="space-y-6">
      <PageHeader
        title="User Accounts & Access Control"
        subtitle="Manage RBAC roles, user provisioning, account lockouts, password reset tokens, and authentication logs"
        actions={
          <button
            type="button"
            onClick={() => setCreateOpen(true)}
            className="inline-flex items-center gap-1.5 rounded-md bg-blue-700 px-4 py-2 text-xs font-medium text-white hover:bg-blue-800 whitespace-nowrap"
          >
            <Plus className="h-4 w-4" /> Provision User
          </button>
        }
      />

      <div className="flex gap-1 border-b border-slate-200">
        <button type="button" onClick={() => setTab('users')} className={`border-b-2 px-4 py-2.5 text-sm font-medium ${tab === 'users' ? 'border-blue-700 text-blue-700' : 'border-transparent text-slate-600'}`}>
          System Users ({users.length})
        </button>
        <button type="button" onClick={() => setTab('history')} className={`border-b-2 px-4 py-2.5 text-sm font-medium ${tab === 'history' ? 'border-blue-700 text-blue-700' : 'border-transparent text-slate-600'}`}>
          Authentication History
        </button>
      </div>

      {loading ? (
        <div className="h-48 animate-pulse rounded-lg border border-slate-200 bg-white" />
      ) : tab === 'users' ? (
        <div className="space-y-4">
          <input
            type="search"
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder="Search username, email, or name..."
            className="w-full max-w-md rounded-md border border-slate-300 bg-white px-3 py-2 text-sm"
          />

          {users.length === 0 ? (
            <EmptyState title="No users found" description="Provision additional HR, Finance, Manager, or Recruiter accounts." actionLabel="Provision User" onAction={() => setCreateOpen(true)} />
          ) : (
            <div className="overflow-x-auto rounded-lg border border-slate-200 bg-white">
              <table className="w-full text-left text-sm">
                <thead className="border-b border-slate-200 bg-slate-50 text-xs font-semibold text-slate-600">
                  <tr>
                    <th className="px-4 py-3">User</th>
                    <th className="px-4 py-3">Roles</th>
                    <th className="px-4 py-3">Status</th>
                    <th className="px-4 py-3">Last Login</th>
                    <th className="px-4 py-3 text-right">Administration</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {users.map((u) => (
                    <tr key={u.id} className="hover:bg-slate-50">
                      <td className="px-4 py-3">
                        <div className="font-medium text-slate-900">{u.fullName}</div>
                        <div className="font-mono text-xs text-slate-500">{u.username} · {u.email}</div>
                      </td>
                      <td className="px-4 py-3 font-mono text-xs text-slate-700">{u.roles.join(', ')}</td>
                      <td className="px-4 py-3">
                        <StatusLabel status={u.accountLocked ? 'LOCKED' : u.active ? 'ACTIVE' : 'INACTIVE'} />
                      </td>
                      <td className="px-4 py-3 text-xs text-slate-600">{formatDateTime(u.lastLoginAt)}</td>
                      <td className="px-4 py-3 text-right">
                        <div className="inline-flex flex-wrap justify-end gap-1.5">
                          <button
                            type="button"
                            onClick={() => {
                              setEditRolesUser(u);
                              setSelectedRoles(u.roles);
                            }}
                            className="inline-flex items-center gap-1 rounded border border-slate-300 px-2.5 py-1 text-xs font-medium text-slate-700 hover:bg-slate-50"
                          >
                            <Shield className="h-3.5 w-3.5" /> Roles
                          </button>
                          <button
                            type="button"
                            onClick={() => handleIssueResetToken(u)}
                            className="inline-flex items-center gap-1 rounded border border-slate-300 px-2.5 py-1 text-xs font-medium text-slate-700 hover:bg-slate-50"
                          >
                            <KeyRound className="h-3.5 w-3.5" /> Reset Token
                          </button>
                          <button
                            type="button"
                            onClick={() => setStatusConfirmUser(u)}
                            className={`inline-flex items-center gap-1 rounded border px-2.5 py-1 text-xs font-medium ${
                              u.active ? 'border-red-200 text-red-700 hover:bg-red-50' : 'border-emerald-200 text-emerald-700 hover:bg-emerald-50'
                            }`}
                          >
                            {u.active ? <><UserX className="h-3.5 w-3.5" /> Deactivate</> : <><UserCheck className="h-3.5 w-3.5" /> Activate</>}
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      ) : (
        <div className="overflow-x-auto rounded-lg border border-slate-200 bg-white">
          <table className="w-full text-left text-xs">
            <thead className="border-b border-slate-200 bg-slate-50 text-slate-600">
              <tr>
                <th className="px-4 py-2.5">Timestamp</th>
                <th className="px-4 py-2.5">Username</th>
                <th className="px-4 py-2.5">IP Address</th>
                <th className="px-4 py-2.5">Result</th>
                <th className="px-4 py-2.5">Reason</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {history.map((h) => (
                <tr key={h.id}>
                  <td className="px-4 py-2.5 font-mono">{formatDateTime(h.loginAt)}</td>
                  <td className="px-4 py-2.5 font-mono font-medium">{h.username}</td>
                  <td className="px-4 py-2.5 font-mono">{h.ipAddress || '—'}</td>
                  <td className="px-4 py-2.5"><StatusLabel status={h.status} /></td>
                  <td className="px-4 py-2.5 text-slate-600">{h.failureReason || '—'}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      <Modal open={createOpen} title="Provision System User Account" onClose={() => setCreateOpen(false)}>
        <form onSubmit={handleCreateUser} className="space-y-3">
          <div>
            <label className="block text-xs font-medium text-slate-700">Full Name *</label>
            <input required value={createForm.fullName} onChange={(e) => setCreateForm({ ...createForm, fullName: e.target.value })} className="mt-1 w-full rounded-md border border-slate-300 px-3 py-2 text-sm" />
          </div>
          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <label className="block text-xs font-medium text-slate-700">Username *</label>
              <input required value={createForm.username} onChange={(e) => setCreateForm({ ...createForm, username: e.target.value })} className="mt-1 w-full rounded-md border border-slate-300 px-3 py-2 text-sm" />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700">Email *</label>
              <input type="email" required value={createForm.email} onChange={(e) => setCreateForm({ ...createForm, email: e.target.value })} className="mt-1 w-full rounded-md border border-slate-300 px-3 py-2 text-sm" />
            </div>
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-700">Initial Password (min 8 chars, mixed case + digit) *</label>
            <input type="password" required value={createForm.password} onChange={(e) => setCreateForm({ ...createForm, password: e.target.value })} className="mt-1 w-full rounded-md border border-slate-300 px-3 py-2 text-sm" />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1.5">Assign Roles *</label>
            <div className="grid grid-cols-2 gap-2 text-xs">
              {roles.map((r) => (
                <label key={r.id} className="flex items-center gap-2 rounded border border-slate-200 px-2.5 py-1.5">
                  <input
                    type="checkbox"
                    checked={createForm.roleCodes.includes(r.code)}
                    onChange={() => setCreateForm({ ...createForm, roleCodes: toggleRoleInArray(createForm.roleCodes, r.code) })}
                  />
                  <span>{r.code}</span>
                </label>
              ))}
            </div>
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <button type="button" onClick={() => setCreateOpen(false)} className="rounded-md border border-slate-300 px-4 py-2 text-sm">Cancel</button>
            <button type="submit" className="rounded-md bg-blue-700 px-4 py-2 text-sm font-medium text-white hover:bg-blue-800">Create Account</button>
          </div>
        </form>
      </Modal>

      <Modal open={!!editRolesUser} title={`Assign Roles · ${editRolesUser?.username || ''}`} onClose={() => setEditRolesUser(null)}>
        <form onSubmit={handleSaveRoles} className="space-y-4">
          <div className="grid grid-cols-2 gap-2 text-xs">
            {roles.map((r) => (
              <label key={r.id} className="flex items-center gap-2 rounded border border-slate-200 px-3 py-2">
                <input
                  type="checkbox"
                  checked={selectedRoles.includes(r.code)}
                  onChange={() => setSelectedRoles(toggleRoleInArray(selectedRoles, r.code))}
                />
                <span>{r.code}</span>
              </label>
            ))}
          </div>
          <div className="flex justify-end gap-2">
            <button type="button" onClick={() => setEditRolesUser(null)} className="rounded-md border border-slate-300 px-4 py-2 text-sm">Cancel</button>
            <button type="submit" className="rounded-md bg-blue-700 px-4 py-2 text-sm font-medium text-white hover:bg-blue-800">Save Roles</button>
          </div>
        </form>
      </Modal>

      <ConfirmDialog
        open={!!statusConfirmUser}
        title={statusConfirmUser?.active ? 'Deactivate User Account?' : 'Activate & Unlock User Account?'}
        message={
          statusConfirmUser?.active
            ? `Deactivating ${statusConfirmUser?.username} immediately revokes login access.`
            : `Activating ${statusConfirmUser?.username} restores portal sign-in and clears any login lockout.`
        }
        confirmLabel={statusConfirmUser?.active ? 'Deactivate' : 'Activate'}
        destructive={!!statusConfirmUser?.active}
        onCancel={() => setStatusConfirmUser(null)}
        onConfirm={handleToggleStatus}
      />

      <Modal open={!!issuedTokenInfo} title="Single-Use Password Reset Token" onClose={() => setIssuedTokenInfo(null)}>
        <div className="space-y-3 text-xs">
          <p className="text-slate-600">
            Provide this single-use reset token securely to <strong>{issuedTokenInfo?.username}</strong>. It expires in 30 minutes and can be redeemed on the Reset Password screen.
          </p>
          <div className="rounded-md border border-slate-300 bg-slate-50 p-3 font-mono text-sm font-semibold text-slate-900 break-all">
            {issuedTokenInfo?.token}
          </div>
          <div className="flex justify-end">
            <button type="button" onClick={() => setIssuedTokenInfo(null)} className="rounded-md bg-blue-700 px-4 py-2 text-xs font-medium text-white">Done</button>
          </div>
        </div>
      </Modal>
    </div>
  );
}
