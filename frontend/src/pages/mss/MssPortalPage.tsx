import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Check, X } from 'lucide-react';
import { useToast } from '../../context/ToastContext';
import { apiClient, extractApiError } from '../../services/api';
import { EmptyState, formatDateTime, PageHeader, StatCard, StatusLabel } from '../../components/ui/DataPrimitives';
import type { ApiEnvelope, EmployeeSummary, PageResult } from '../../types/hrms';

export function MssPortalPage() {
  const { notify } = useToast();
  const [summary, setSummary] = useState<Record<string, any> | null>(null);
  const [team, setTeam] = useState<EmployeeSummary[]>([]);
  const [teamAtt, setTeamAtt] = useState<any[]>([]);
  const [pendingLeaves, setPendingLeaves] = useState<any[]>([]);
  const [pendingCorr, setPendingCorr] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);

  const loadMss = async () => {
    setLoading(true);
    try {
      const [sRes, eRes, aRes, lRes, cRes] = await Promise.all([
        apiClient.get<ApiEnvelope<Record<string, any>>>('/dashboard/manager'),
        apiClient.get<ApiEnvelope<PageResult<EmployeeSummary>>>('/employees', { params: { activeOnly: true, size: 50 } }),
        apiClient.get<ApiEnvelope<any[]>>('/attendance/team'),
        apiClient.get<ApiEnvelope<any[]>>('/leaves/pending'),
        apiClient.get<ApiEnvelope<any[]>>('/attendance/corrections', { params: { status: 'PENDING' } }),
      ]);
      setSummary(sRes.data.data);
      setTeam(eRes.data.data.content || []);
      setTeamAtt(aRes.data.data || []);
      setPendingLeaves(lRes.data.data || []);
      setPendingCorr(cRes.data.data || []);
    } catch (err) {
      notify(extractApiError(err), 'error');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadMss();
  }, []);

  const decideLeave = async (id: number, action: 'approve' | 'reject') => {
    try {
      await apiClient.put(`/leaves/${id}/${action}`, { comments: `${action === 'approve' ? 'Approved' : 'Rejected'} by manager` });
      notify(`Leave ${action}d.`, 'success');
      loadMss();
    } catch (err) {
      notify(extractApiError(err), 'error');
    }
  };

  const reviewCorrection = async (id: number, approve: boolean) => {
    try {
      await apiClient.put(`/attendance/corrections/${id}/review`, { approve, comment: approve ? 'Approved by manager' : 'Rejected by manager' });
      notify(`Correction ${approve ? 'approved' : 'rejected'}.`, 'success');
      loadMss();
    } catch (err) {
      notify(extractApiError(err), 'error');
    }
  };

  if (loading) {
    return <div className="h-48 animate-pulse rounded-lg border border-slate-200 bg-white" />;
  }

  return (
    <div className="space-y-6">
      <PageHeader
        title="Manager Self-Service (MSS)"
        subtitle="Supervise direct reports, monitor daily attendance, and process leave & correction approvals"
        actions={
          <Link to="/performance" className="rounded-md bg-blue-700 px-3.5 py-2 text-xs font-medium text-white hover:bg-blue-800">
            Team Performance Reviews
          </Link>
        }
      />

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <StatCard label="Team Size" value={summary?.teamSize ?? team.length} />
        <StatCard label="Present Today" value={summary?.presentToday ?? 0} />
        <StatCard label="On Leave Today" value={summary?.onLeaveToday ?? 0} />
        <StatCard label="Pending Leave Approvals" value={pendingLeaves.length} />
      </div>

      <div className="grid gap-6 lg:grid-cols-2">
        <div className="rounded-lg border border-slate-200 bg-white">
          <div className="border-b border-slate-200 px-5 py-3 text-sm font-semibold text-slate-900">Pending Leave Requests</div>
          {pendingLeaves.length === 0 ? (
            <div className="p-6 text-center text-xs text-slate-500">No pending leave approvals in your team.</div>
          ) : (
            <div className="divide-y divide-slate-100">
              {pendingLeaves.map((l) => (
                <div key={l.id} className="flex items-center justify-between gap-3 px-5 py-3 text-xs">
                  <div>
                    <div className="font-semibold text-slate-900">{l.employeeName} · {l.leaveTypeName}</div>
                    <div className="font-mono text-slate-600">{l.startDate} → {l.endDate} ({l.totalDays}d)</div>
                    <div className="text-slate-500">{l.reason}</div>
                  </div>
                  <div className="flex gap-1.5 shrink-0">
                    <button type="button" onClick={() => decideLeave(l.id, 'approve')} className="inline-flex items-center gap-1 rounded bg-emerald-700 px-2.5 py-1 text-white"><Check className="h-3.5 w-3.5" /> Approve</button>
                    <button type="button" onClick={() => decideLeave(l.id, 'reject')} className="inline-flex items-center gap-1 rounded border border-red-300 px-2.5 py-1 text-red-700"><X className="h-3.5 w-3.5" /> Reject</button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="rounded-lg border border-slate-200 bg-white">
          <div className="border-b border-slate-200 px-5 py-3 text-sm font-semibold text-slate-900">Pending Attendance Corrections</div>
          {pendingCorr.length === 0 ? (
            <div className="p-6 text-center text-xs text-slate-500">No pending attendance corrections.</div>
          ) : (
            <div className="divide-y divide-slate-100">
              {pendingCorr.map((c) => (
                <div key={c.id} className="flex items-center justify-between gap-3 px-5 py-3 text-xs">
                  <div>
                    <div className="font-semibold text-slate-900">{c.employeeName} ({c.attendanceDate})</div>
                    <div className="text-slate-600">{c.reason}</div>
                  </div>
                  <div className="flex gap-1.5 shrink-0">
                    <button type="button" onClick={() => reviewCorrection(c.id, true)} className="rounded bg-emerald-700 px-2.5 py-1 text-white">Approve</button>
                    <button type="button" onClick={() => reviewCorrection(c.id, false)} className="rounded border border-red-300 px-2.5 py-1 text-red-700">Reject</button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      <div className="rounded-lg border border-slate-200 bg-white">
        <div className="border-b border-slate-200 px-5 py-3 text-sm font-semibold text-slate-900">Team Members &amp; Today's Attendance</div>
        {team.length === 0 ? (
          <div className="p-6"><EmptyState title="No team members assigned" description="Employees reporting to you or in your department appear here." /></div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="border-b border-slate-200 bg-slate-50 text-slate-600">
                <tr>
                  <th className="px-4 py-2.5">Code</th>
                  <th className="px-4 py-2.5">Employee</th>
                  <th className="px-4 py-2.5">Department / Designation</th>
                  <th className="px-4 py-2.5">Today Check-In</th>
                  <th className="px-4 py-2.5">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {team.map((m) => {
                  const att = teamAtt.find((a) => a.employeeId === m.id);
                  return (
                    <tr key={m.id}>
                      <td className="px-4 py-2.5 font-mono">{m.employeeCode}</td>
                      <td className="px-4 py-2.5 font-medium text-slate-900"><Link to={`/employees/${m.id}`} className="text-blue-700 hover:underline">{m.fullName}</Link></td>
                      <td className="px-4 py-2.5 text-slate-600">{m.departmentName || '—'} · {m.designationTitle || '—'}</td>
                      <td className="px-4 py-2.5 font-mono">{att?.checkInTime ? formatDateTime(att.checkInTime) : '—'}</td>
                      <td className="px-4 py-2.5"><StatusLabel status={att?.status || 'NOT_MARKED'} /></td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
