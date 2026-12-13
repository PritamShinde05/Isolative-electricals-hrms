import React, { useEffect, useState } from 'react';
import { CalendarDays, Check, Plus, X } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { useToast } from '../../context/ToastContext';
import { apiClient, extractApiError } from '../../services/api';
import { EmptyState, Modal, PageHeader, StatusLabel } from '../../components/ui/DataPrimitives';
import type { ApiEnvelope, EmployeeSummary, PageResult } from '../../types/hrms';

interface LeaveTypeItem {
  id: number;
  code: string;
  name: string;
  paid: boolean;
  allowHalfDay: boolean;
  defaultAnnualQuota: number;
}

interface LeavePolicyItem {
  id: number;
  name: string;
  annualEntitlement: number;
  accrualFrequency: string;
  requireManagerApproval: boolean;
  requireHrApproval: boolean;
}

interface LeaveBalanceItem {
  id: number;
  leaveTypeId: number;
  leaveTypeCode: string;
  leaveTypeName: string;
  leaveYear: number;
  allocatedDays: number;
  usedDays: number;
  pendingDays: number;
  availableDays: number;
}

interface LeaveRequestItem {
  id: number;
  employeeId: number;
  employeeCode: string;
  employeeName: string;
  departmentName: string | null;
  leaveTypeId: number;
  leaveTypeCode: string;
  leaveTypeName: string;
  startDate: string;
  endDate: string;
  partialDay: boolean;
  halfDaySession: string | null;
  totalDays: number;
  reason: string;
  status: string;
  currentApproverRole: string | null;
}

export function LeavePage() {
  const { hasRole } = useAuth();
  const { notify } = useToast();
  const canApprove = hasRole('SUPER_ADMIN', 'HR_MANAGER', 'DEPARTMENT_MANAGER');
  const canConfigure = hasRole('SUPER_ADMIN', 'HR_MANAGER');

  const [tab, setTab] = useState<'my' | 'approvals' | 'calendar' | 'config'>('my');
  const [types, setTypes] = useState<LeaveTypeItem[]>([]);
  const [policies, setPolicies] = useState<LeavePolicyItem[]>([]);
  const [balances, setBalances] = useState<LeaveBalanceItem[]>([]);
  const [myRequests, setMyRequests] = useState<LeaveRequestItem[]>([]);
  const [pending, setPending] = useState<LeaveRequestItem[]>([]);
  const [calendarLeaves, setCalendarLeaves] = useState<LeaveRequestItem[]>([]);
  const [employees, setEmployees] = useState<EmployeeSummary[]>([]);
  const [loading, setLoading] = useState(true);

  const today = new Date().toISOString().slice(0, 10);
  const [calStart, setCalStart] = useState(today.slice(0, 8) + '01');
  const [calEnd, setCalEnd] = useState(new Date(new Date().getFullYear(), new Date().getMonth() + 1, 0).toISOString().slice(0, 10));

  const [applyModal, setApplyModal] = useState(false);
  const [applyForm, setApplyForm] = useState({
    leaveTypeId: '',
    startDate: today,
    endDate: today,
    partialDay: false,
    halfDaySession: 'FIRST_HALF',
    reason: '',
  });

  const [typeModal, setTypeModal] = useState(false);
  const [typeForm, setTypeForm] = useState({
    code: '',
    name: '',
    paid: true,
    allowHalfDay: true,
    requiresDocument: false,
    defaultAnnualQuota: '12',
    carryForwardAllowed: false,
    maxCarryForward: '0',
  });

  const [policyModal, setPolicyModal] = useState(false);
  const [policyForm, setPolicyForm] = useState({
    name: '',
    leaveTypeId: '',
    employeeCategory: '',
    annualEntitlement: '12',
    accrualFrequency: 'ANNUAL',
    requireManagerApproval: true,
    requireHrApproval: true,
    minNoticeDays: 1,
  });

  const [allocModal, setAllocModal] = useState(false);
  const [allocForm, setAllocForm] = useState({
    employeeId: '',
    leaveTypeId: '',
    year: new Date().getFullYear(),
    days: '12',
  });

  const loadAll = async () => {
    setLoading(true);
    try {
      const [tRes, bRes, myRes, calRes] = await Promise.all([
        apiClient.get<ApiEnvelope<LeaveTypeItem[]>>('/leaves/types'),
        apiClient.get<ApiEnvelope<LeaveBalanceItem[]>>('/leaves/balances/my'),
        apiClient.get<ApiEnvelope<LeaveRequestItem[]>>('/leaves/my-requests'),
        apiClient.get<ApiEnvelope<LeaveRequestItem[]>>('/leaves/calendar', { params: { startDate: calStart, endDate: calEnd } }),
      ]);
      setTypes(tRes.data.data || []);
      setBalances(bRes.data.data || []);
      setMyRequests(myRes.data.data || []);
      setCalendarLeaves(calRes.data.data || []);

      if (canApprove) {
        const pRes = await apiClient.get<ApiEnvelope<LeaveRequestItem[]>>('/leaves/pending');
        setPending(pRes.data.data || []);
      }
      if (canConfigure) {
        const [polRes, empRes] = await Promise.all([
          apiClient.get<ApiEnvelope<LeavePolicyItem[]>>('/leaves/policies'),
          apiClient.get<ApiEnvelope<PageResult<EmployeeSummary>>>('/employees', { params: { activeOnly: true, size: 100 } }),
        ]);
        setPolicies(polRes.data.data || []);
        setEmployees(empRes.data.data.content || []);
      }
    } catch (err) {
      notify(extractApiError(err), 'error');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadAll();
  }, [calStart, calEnd]);

  const handleApplyLeave = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await apiClient.post('/leaves', {
        leaveTypeId: Number(applyForm.leaveTypeId),
        startDate: applyForm.startDate,
        endDate: applyForm.partialDay ? applyForm.startDate : applyForm.endDate,
        partialDay: applyForm.partialDay,
        halfDaySession: applyForm.partialDay ? applyForm.halfDaySession : null,
        reason: applyForm.reason,
      });
      notify('Leave request submitted.', 'success');
      setApplyModal(false);
      setApplyForm({ leaveTypeId: '', startDate: today, endDate: today, partialDay: false, halfDaySession: 'FIRST_HALF', reason: '' });
      loadAll();
    } catch (err) {
      notify(extractApiError(err), 'error');
    }
  };

  const handleDecision = async (id: number, action: 'approve' | 'reject' | 'cancel') => {
    try {
      if (action === 'cancel') {
        await apiClient.put(`/leaves/${id}/cancel`);
      } else {
        await apiClient.put(`/leaves/${id}/${action}`, { comments: action === 'approve' ? 'Approved' : 'Rejected' });
      }
      notify(`Leave request ${action}d.`, 'success');
      loadAll();
    } catch (err) {
      notify(extractApiError(err), 'error');
    }
  };

  const handleCreateType = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await apiClient.post('/leaves/types', {
        ...typeForm,
        defaultAnnualQuota: Number(typeForm.defaultAnnualQuota),
        maxCarryForward: Number(typeForm.maxCarryForward),
      });
      notify('Leave type created.', 'success');
      setTypeModal(false);
      loadAll();
    } catch (err) {
      notify(extractApiError(err), 'error');
    }
  };

  const handleCreatePolicy = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await apiClient.post('/leaves/policies', {
        ...policyForm,
        leaveTypeId: Number(policyForm.leaveTypeId),
        annualEntitlement: Number(policyForm.annualEntitlement),
        minNoticeDays: Number(policyForm.minNoticeDays),
      });
      notify('Leave policy saved.', 'success');
      setPolicyModal(false);
      loadAll();
    } catch (err) {
      notify(extractApiError(err), 'error');
    }
  };

  const handleAllocate = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await apiClient.post('/leaves/allocate', {
        employeeId: Number(allocForm.employeeId),
        leaveTypeId: Number(allocForm.leaveTypeId),
        year: Number(allocForm.year),
        days: Number(allocForm.days),
      });
      notify('Leave balance allocated.', 'success');
      setAllocModal(false);
      loadAll();
    } catch (err) {
      notify(extractApiError(err), 'error');
    }
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="Leave Management"
        subtitle="Configurable leave types, balance tracking, multi-level manager/HR approvals, and team leave calendar"
        actions={
          <button
            type="button"
            onClick={() => setApplyModal(true)}
            className="inline-flex items-center gap-1.5 rounded-md bg-blue-700 px-4 py-2 text-xs font-medium text-white hover:bg-blue-800 whitespace-nowrap"
          >
            <Plus className="h-4 w-4" /> Apply for Leave
          </button>
        }
      />

      <div className="flex flex-wrap gap-1 border-b border-slate-200">
        <button type="button" onClick={() => setTab('my')} className={`border-b-2 px-4 py-2.5 text-sm font-medium ${tab === 'my' ? 'border-blue-700 text-blue-700' : 'border-transparent text-slate-600'}`}>
          My Balances &amp; Requests
        </button>
        {canApprove && (
          <button type="button" onClick={() => setTab('approvals')} className={`border-b-2 px-4 py-2.5 text-sm font-medium ${tab === 'approvals' ? 'border-blue-700 text-blue-700' : 'border-transparent text-slate-600'}`}>
            Pending Approvals ({pending.length})
          </button>
        )}
        <button type="button" onClick={() => setTab('calendar')} className={`border-b-2 px-4 py-2.5 text-sm font-medium ${tab === 'calendar' ? 'border-blue-700 text-blue-700' : 'border-transparent text-slate-600'}`}>
          Leave Calendar
        </button>
        {canConfigure && (
          <button type="button" onClick={() => setTab('config')} className={`border-b-2 px-4 py-2.5 text-sm font-medium ${tab === 'config' ? 'border-blue-700 text-blue-700' : 'border-transparent text-slate-600'}`}>
            Policies &amp; Allocations
          </button>
        )}
      </div>

      {loading ? (
        <div className="h-48 animate-pulse rounded-lg border border-slate-200 bg-white" />
      ) : tab === 'my' ? (
        <div className="space-y-6">
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {balances.map((b) => (
              <div key={b.id} className="rounded-lg border border-slate-200 bg-white p-4">
                <div className="text-xs font-medium text-slate-500">{b.leaveTypeName} ({b.leaveTypeCode})</div>
                <div className="mt-2 font-mono text-2xl font-semibold text-slate-900 tabular-nums">{b.availableDays} d</div>
                <div className="mt-1 text-xs text-slate-500">
                  Allocated {b.allocatedDays} · Used {b.usedDays} · Pending {b.pendingDays}
                </div>
              </div>
            ))}
          </div>

          <div className="rounded-lg border border-slate-200 bg-white">
            <div className="border-b border-slate-200 px-5 py-3 text-sm font-semibold text-slate-900">My Leave Requests</div>
            {myRequests.length === 0 ? (
              <div className="p-6"><EmptyState title="No leave requests submitted" description="Click Apply for Leave above when planning time off." /></div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left text-sm">
                  <thead className="border-b border-slate-200 bg-slate-50 text-xs text-slate-600">
                    <tr>
                      <th className="px-4 py-3">Leave Type</th>
                      <th className="px-4 py-3">Period</th>
                      <th className="px-4 py-3">Days</th>
                      <th className="px-4 py-3">Reason</th>
                      <th className="px-4 py-3">Status</th>
                      <th className="px-4 py-3 text-right">Action</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {myRequests.map((r) => (
                      <tr key={r.id}>
                        <td className="px-4 py-3 font-medium">{r.leaveTypeName}</td>
                        <td className="px-4 py-3 font-mono text-xs">{r.startDate} → {r.endDate}</td>
                        <td className="px-4 py-3 font-mono text-xs tabular-nums">{r.totalDays}</td>
                        <td className="px-4 py-3 text-xs text-slate-600">{r.reason}</td>
                        <td className="px-4 py-3"><StatusLabel status={r.status} /></td>
                        <td className="px-4 py-3 text-right">
                          {r.status.startsWith('PENDING') && (
                            <button type="button" onClick={() => handleDecision(r.id, 'cancel')} className="text-xs font-medium text-red-700 hover:underline">
                              Cancel
                            </button>
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </div>
      ) : tab === 'approvals' ? (
        pending.length === 0 ? (
          <EmptyState title="No pending leave approvals" description="All team and organization leave requests have been processed." />
        ) : (
          <div className="overflow-x-auto rounded-lg border border-slate-200 bg-white">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-slate-200 bg-slate-50 text-xs text-slate-600">
                <tr>
                  <th className="px-4 py-3">Employee</th>
                  <th className="px-4 py-3">Leave Type</th>
                  <th className="px-4 py-3">Dates</th>
                  <th className="px-4 py-3">Days</th>
                  <th className="px-4 py-3">Reason</th>
                  <th className="px-4 py-3">Stage</th>
                  <th className="px-4 py-3 text-right">Decision</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {pending.map((r) => (
                  <tr key={r.id}>
                    <td className="px-4 py-3">
                      <div className="font-medium text-slate-900">{r.employeeName}</div>
                      <div className="text-xs text-slate-500">{r.employeeCode} · {r.departmentName || '—'}</div>
                    </td>
                    <td className="px-4 py-3">{r.leaveTypeName}</td>
                    <td className="px-4 py-3 font-mono text-xs">{r.startDate} → {r.endDate}</td>
                    <td className="px-4 py-3 font-mono text-xs tabular-nums">{r.totalDays}</td>
                    <td className="px-4 py-3 text-xs text-slate-600">{r.reason}</td>
                    <td className="px-4 py-3"><StatusLabel status={r.status} /></td>
                    <td className="px-4 py-3 text-right">
                      <div className="inline-flex gap-1.5">
                        <button type="button" onClick={() => handleDecision(r.id, 'approve')} className="inline-flex items-center gap-1 rounded bg-emerald-700 px-2.5 py-1 text-xs font-medium text-white hover:bg-emerald-800"><Check className="h-3.5 w-3.5" /> Approve</button>
                        <button type="button" onClick={() => handleDecision(r.id, 'reject')} className="inline-flex items-center gap-1 rounded border border-red-300 px-2.5 py-1 text-xs font-medium text-red-700 hover:bg-red-50"><X className="h-3.5 w-3.5" /> Reject</button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )
      ) : tab === 'calendar' ? (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center gap-3">
            <input type="date" value={calStart} onChange={(e) => setCalStart(e.target.value)} className="rounded-md border border-slate-300 bg-white px-3 py-1.5 text-sm" />
            <span className="text-xs text-slate-500">to</span>
            <input type="date" value={calEnd} onChange={(e) => setCalEnd(e.target.value)} className="rounded-md border border-slate-300 bg-white px-3 py-1.5 text-sm" />
          </div>
          {calendarLeaves.length === 0 ? (
            <EmptyState title="No approved leaves in selected range" description="Approved employee leaves will appear on the team calendar." />
          ) : (
            <div className="divide-y divide-slate-200 rounded-lg border border-slate-200 bg-white">
              {calendarLeaves.map((l) => (
                <div key={l.id} className="flex items-center justify-between px-5 py-3 text-xs">
                  <div>
                    <div className="font-semibold text-slate-900">{l.employeeName} <span className="font-mono text-slate-500">({l.employeeCode})</span></div>
                    <div className="text-slate-600">{l.leaveTypeName} · {l.departmentName || '—'}</div>
                  </div>
                  <div className="font-mono text-slate-700">{l.startDate} → {l.endDate} ({l.totalDays}d)</div>
                </div>
              ))}
            </div>
          )}
        </div>
      ) : (
        <div className="space-y-6">
          <div className="flex flex-wrap gap-2">
            <button type="button" onClick={() => setTypeModal(true)} className="rounded-md bg-blue-700 px-3.5 py-2 text-xs font-medium text-white hover:bg-blue-800">+ New Leave Type</button>
            <button type="button" onClick={() => setPolicyModal(true)} className="rounded-md border border-slate-300 bg-white px-3.5 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50">+ New Leave Policy</button>
            <button type="button" onClick={() => setAllocModal(true)} className="rounded-md border border-slate-300 bg-white px-3.5 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50">Allocate Employee Balance</button>
          </div>

          <div className="grid gap-6 lg:grid-cols-2">
            <div className="rounded-lg border border-slate-200 bg-white p-5">
              <h3 className="text-sm font-semibold text-slate-900">Leave Types</h3>
              {types.length === 0 ? <p className="mt-3 text-xs text-slate-500">No leave types configured yet.</p> : (
                <div className="mt-3 divide-y divide-slate-100 text-xs">
                  {types.map((t) => (
                    <div key={t.id} className="flex items-center justify-between py-2.5">
                      <div><span className="font-mono font-semibold">{t.code}</span> · {t.name}</div>
                      <span className="text-slate-600">{t.paid ? 'Paid' : 'Unpaid (LWP)'} · Quota {t.defaultAnnualQuota}d</span>
                    </div>
                  ))}
                </div>
              )}
            </div>

            <div className="rounded-lg border border-slate-200 bg-white p-5">
              <h3 className="text-sm font-semibold text-slate-900">Approval Policies</h3>
              {policies.length === 0 ? <p className="mt-3 text-xs text-slate-500">No policies configured yet.</p> : (
                <div className="mt-3 divide-y divide-slate-100 text-xs">
                  {policies.map((p) => (
                    <div key={p.id} className="py-2.5">
                      <div className="font-semibold text-slate-900">{p.name}</div>
                      <div className="text-slate-600">Entitlement: {p.annualEntitlement}d ({p.accrualFrequency}) · Manager: {p.requireManagerApproval ? 'Yes' : 'No'} · HR: {p.requireHrApproval ? 'Yes' : 'No'}</div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      <Modal open={applyModal} title="Apply for Leave" onClose={() => setApplyModal(false)}>
        <form onSubmit={handleApplyLeave} className="space-y-3">
          <div>
            <label className="block text-xs font-medium text-slate-700">Leave Type *</label>
            <select required value={applyForm.leaveTypeId} onChange={(e) => setApplyForm({ ...applyForm, leaveTypeId: e.target.value })} className="mt-1 w-full rounded-md border border-slate-300 px-3 py-2 text-sm">
              <option value="">Select leave type</option>
              {types.map((t) => <option key={t.id} value={t.id}>{t.name} ({t.code})</option>)}
            </select>
          </div>
          <label className="flex items-center gap-2 text-xs text-slate-700">
            <input type="checkbox" checked={applyForm.partialDay} onChange={(e) => setApplyForm({ ...applyForm, partialDay: e.target.checked })} />
            Half-day leave (0.5 day)
          </label>
          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <label className="block text-xs font-medium text-slate-700">Start Date *</label>
              <input type="date" required value={applyForm.startDate} onChange={(e) => setApplyForm({ ...applyForm, startDate: e.target.value })} className="mt-1 w-full rounded-md border border-slate-300 px-3 py-2 text-sm" />
            </div>
            {applyForm.partialDay ? (
              <div>
                <label className="block text-xs font-medium text-slate-700">Half-Day Session</label>
                <select value={applyForm.halfDaySession} onChange={(e) => setApplyForm({ ...applyForm, halfDaySession: e.target.value })} className="mt-1 w-full rounded-md border border-slate-300 px-3 py-2 text-sm">
                  <option value="FIRST_HALF">First Half</option>
                  <option value="SECOND_HALF">Second Half</option>
                </select>
              </div>
            ) : (
              <div>
                <label className="block text-xs font-medium text-slate-700">End Date *</label>
                <input type="date" required value={applyForm.endDate} onChange={(e) => setApplyForm({ ...applyForm, endDate: e.target.value })} className="mt-1 w-full rounded-md border border-slate-300 px-3 py-2 text-sm" />
              </div>
            )}
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-700">Reason *</label>
            <textarea required rows={3} value={applyForm.reason} onChange={(e) => setApplyForm({ ...applyForm, reason: e.target.value })} className="mt-1 w-full rounded-md border border-slate-300 px-3 py-2 text-sm" />
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <button type="button" onClick={() => setApplyModal(false)} className="rounded-md border border-slate-300 px-4 py-2 text-sm">Cancel</button>
            <button type="submit" className="rounded-md bg-blue-700 px-4 py-2 text-sm font-medium text-white hover:bg-blue-800">Submit Leave</button>
          </div>
        </form>
      </Modal>

      <Modal open={typeModal} title="Create Leave Type" onClose={() => setTypeModal(false)}>
        <form onSubmit={handleCreateType} className="space-y-3">
          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <label className="block text-xs font-medium text-slate-700">Code *</label>
              <input required value={typeForm.code} onChange={(e) => setTypeForm({ ...typeForm, code: e.target.value })} placeholder="CL" className="mt-1 w-full rounded-md border border-slate-300 px-3 py-2 text-sm" />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700">Name *</label>
              <input required value={typeForm.name} onChange={(e) => setTypeForm({ ...typeForm, name: e.target.value })} placeholder="Casual Leave" className="mt-1 w-full rounded-md border border-slate-300 px-3 py-2 text-sm" />
            </div>
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-700">Default Annual Quota (Days) *</label>
            <input type="number" step="0.5" required value={typeForm.defaultAnnualQuota} onChange={(e) => setTypeForm({ ...typeForm, defaultAnnualQuota: e.target.value })} className="mt-1 w-full rounded-md border border-slate-300 px-3 py-2 text-sm" />
          </div>
          <div className="flex flex-wrap gap-4 text-xs text-slate-700">
            <label className="flex items-center gap-1.5"><input type="checkbox" checked={typeForm.paid} onChange={(e) => setTypeForm({ ...typeForm, paid: e.target.checked })} /> Paid Leave</label>
            <label className="flex items-center gap-1.5"><input type="checkbox" checked={typeForm.allowHalfDay} onChange={(e) => setTypeForm({ ...typeForm, allowHalfDay: e.target.checked })} /> Allow Half-Day</label>
            <label className="flex items-center gap-1.5"><input type="checkbox" checked={typeForm.carryForwardAllowed} onChange={(e) => setTypeForm({ ...typeForm, carryForwardAllowed: e.target.checked })} /> Carry Forward</label>
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <button type="button" onClick={() => setTypeModal(false)} className="rounded-md border border-slate-300 px-4 py-2 text-sm">Cancel</button>
            <button type="submit" className="rounded-md bg-blue-700 px-4 py-2 text-sm font-medium text-white hover:bg-blue-800">Save Leave Type</button>
          </div>
        </form>
      </Modal>

      <Modal open={policyModal} title="Create Leave Policy" onClose={() => setPolicyModal(false)}>
        <form onSubmit={handleCreatePolicy} className="space-y-3">
          <div>
            <label className="block text-xs font-medium text-slate-700">Policy Name *</label>
            <input required value={policyForm.name} onChange={(e) => setPolicyForm({ ...policyForm, name: e.target.value })} placeholder="Standard Full-Time CL Policy" className="mt-1 w-full rounded-md border border-slate-300 px-3 py-2 text-sm" />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-700">Leave Type *</label>
            <select required value={policyForm.leaveTypeId} onChange={(e) => setPolicyForm({ ...policyForm, leaveTypeId: e.target.value })} className="mt-1 w-full rounded-md border border-slate-300 px-3 py-2 text-sm">
              <option value="">Select leave type</option>
              {types.map((t) => <option key={t.id} value={t.id}>{t.name}</option>)}
            </select>
          </div>
          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <label className="block text-xs font-medium text-slate-700">Annual Entitlement *</label>
              <input type="number" step="0.5" required value={policyForm.annualEntitlement} onChange={(e) => setPolicyForm({ ...policyForm, annualEntitlement: e.target.value })} className="mt-1 w-full rounded-md border border-slate-300 px-3 py-2 text-sm" />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700">Accrual Frequency</label>
              <select value={policyForm.accrualFrequency} onChange={(e) => setPolicyForm({ ...policyForm, accrualFrequency: e.target.value })} className="mt-1 w-full rounded-md border border-slate-300 px-3 py-2 text-sm">
                <option value="ANNUAL">ANNUAL</option>
                <option value="MONTHLY">MONTHLY</option>
              </select>
            </div>
          </div>
          <div className="flex gap-4 text-xs text-slate-700">
            <label className="flex items-center gap-1.5"><input type="checkbox" checked={policyForm.requireManagerApproval} onChange={(e) => setPolicyForm({ ...policyForm, requireManagerApproval: e.target.checked })} /> Manager Approval</label>
            <label className="flex items-center gap-1.5"><input type="checkbox" checked={policyForm.requireHrApproval} onChange={(e) => setPolicyForm({ ...policyForm, requireHrApproval: e.target.checked })} /> HR Approval</label>
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <button type="button" onClick={() => setPolicyModal(false)} className="rounded-md border border-slate-300 px-4 py-2 text-sm">Cancel</button>
            <button type="submit" className="rounded-md bg-blue-700 px-4 py-2 text-sm font-medium text-white hover:bg-blue-800">Save Policy</button>
          </div>
        </form>
      </Modal>

      <Modal open={allocModal} title="Allocate Employee Leave Balance" onClose={() => setAllocModal(false)}>
        <form onSubmit={handleAllocate} className="space-y-3">
          <div>
            <label className="block text-xs font-medium text-slate-700">Employee *</label>
            <select required value={allocForm.employeeId} onChange={(e) => setAllocForm({ ...allocForm, employeeId: e.target.value })} className="mt-1 w-full rounded-md border border-slate-300 px-3 py-2 text-sm">
              <option value="">Select employee</option>
              {employees.map((e) => <option key={e.id} value={e.id}>{e.employeeCode} · {e.fullName}</option>)}
            </select>
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-700">Leave Type *</label>
            <select required value={allocForm.leaveTypeId} onChange={(e) => setAllocForm({ ...allocForm, leaveTypeId: e.target.value })} className="mt-1 w-full rounded-md border border-slate-300 px-3 py-2 text-sm">
              <option value="">Select leave type</option>
              {types.map((t) => <option key={t.id} value={t.id}>{t.name}</option>)}
            </select>
          </div>
          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <label className="block text-xs font-medium text-slate-700">Leave Year *</label>
              <input type="number" required value={allocForm.year} onChange={(e) => setAllocForm({ ...allocForm, year: Number(e.target.value) })} className="mt-1 w-full rounded-md border border-slate-300 px-3 py-2 text-sm" />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700">Days *</label>
              <input type="number" step="0.5" required value={allocForm.days} onChange={(e) => setAllocForm({ ...allocForm, days: e.target.value })} className="mt-1 w-full rounded-md border border-slate-300 px-3 py-2 text-sm" />
            </div>
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <button type="button" onClick={() => setAllocModal(false)} className="rounded-md border border-slate-300 px-4 py-2 text-sm">Cancel</button>
            <button type="submit" className="rounded-md bg-blue-700 px-4 py-2 text-sm font-medium text-white hover:bg-blue-800">Allocate Balance</button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
