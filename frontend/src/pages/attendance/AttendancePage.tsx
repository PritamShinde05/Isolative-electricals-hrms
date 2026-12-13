import React, { useEffect, useState } from 'react';
import { Check, Clock, Edit3, X } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { useToast } from '../../context/ToastContext';
import { apiClient, extractApiError } from '../../services/api';
import { EmptyState, formatDateTime, Modal, PageHeader, StatusLabel } from '../../components/ui/DataPrimitives';
import type { ApiEnvelope } from '../../types/hrms';

interface AttendanceRow {
  id: number;
  employeeId: number;
  employeeCode: string;
  employeeName: string;
  attendanceDate: string;
  shiftName: string | null;
  checkInTime: string | null;
  checkOutTime: string | null;
  breakMinutes: number;
  workedMinutes: number;
  overtimeMinutes: number;
  lateMinutes: number;
  earlyDepartureMinutes: number;
  status: string;
  source: string;
  remarks: string | null;
}

interface CorrectionRow {
  id: number;
  employeeId: number;
  employeeCode: string;
  employeeName: string;
  attendanceDate: string;
  requestedCheckIn: string | null;
  requestedCheckOut: string | null;
  reason: string;
  status: string;
  reviewComment: string | null;
}

function fmtMinutes(mins: number) {
  const h = Math.floor(mins / 60);
  const m = mins % 60;
  return `${h}h ${String(m).padStart(2, '0')}m`;
}

export function AttendancePage() {
  const { hasRole } = useAuth();
  const { notify } = useToast();
  const canViewTeam = hasRole('SUPER_ADMIN', 'HR_MANAGER', 'DEPARTMENT_MANAGER');

  const now = new Date();
  const [year, setYear] = useState(now.getFullYear());
  const [month, setMonth] = useState(now.getMonth() + 1);
  const [teamDate, setTeamDate] = useState(now.toISOString().slice(0, 10));
  const [tab, setTab] = useState<'my' | 'team' | 'corrections'>('my');

  const [myRows, setMyRows] = useState<AttendanceRow[]>([]);
  const [teamRows, setTeamRows] = useState<AttendanceRow[]>([]);
  const [myCorrections, setMyCorrections] = useState<CorrectionRow[]>([]);
  const [pendingCorrections, setPendingCorrections] = useState<CorrectionRow[]>([]);
  const [loading, setLoading] = useState(true);

  const [breakMins, setBreakMins] = useState(30);
  const [corrModal, setCorrModal] = useState(false);
  const [corrForm, setCorrForm] = useState({
    attendanceDate: now.toISOString().slice(0, 10),
    requestedCheckIn: '',
    requestedCheckOut: '',
    reason: '',
  });

  const loadData = async () => {
    setLoading(true);
    try {
      const [myRes, myCorrRes] = await Promise.all([
        apiClient.get<ApiEnvelope<AttendanceRow[]>>('/attendance/monthly', { params: { year, month } }),
        apiClient.get<ApiEnvelope<CorrectionRow[]>>('/attendance/corrections/my'),
      ]);
      setMyRows(myRes.data.data || []);
      setMyCorrections(myCorrRes.data.data || []);

      if (canViewTeam) {
        const [teamRes, corrListRes] = await Promise.all([
          apiClient.get<ApiEnvelope<AttendanceRow[]>>('/attendance/team', { params: { date: teamDate } }),
          apiClient.get<ApiEnvelope<CorrectionRow[]>>('/attendance/corrections'),
        ]);
        setTeamRows(teamRes.data.data || []);
        setPendingCorrections(corrListRes.data.data || []);
      }
    } catch (err) {
      notify(extractApiError(err), 'error');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, [year, month, teamDate]);

  const handleCheckIn = async () => {
    try {
      await apiClient.post('/attendance/check-in');
      notify('Check-in recorded.', 'success');
      loadData();
    } catch (err) {
      notify(extractApiError(err), 'error');
    }
  };

  const handleCheckOut = async () => {
    try {
      await apiClient.post('/attendance/check-out', null, { params: { breakMinutes: breakMins } });
      notify('Check-out recorded and worked hours calculated.', 'success');
      loadData();
    } catch (err) {
      notify(extractApiError(err), 'error');
    }
  };

  const handleSubmitCorrection = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await apiClient.post('/attendance/corrections', {
        attendanceDate: corrForm.attendanceDate,
        requestedCheckIn: corrForm.requestedCheckIn ? new Date(corrForm.requestedCheckIn).toISOString() : null,
        requestedCheckOut: corrForm.requestedCheckOut ? new Date(corrForm.requestedCheckOut).toISOString() : null,
        reason: corrForm.reason,
      });
      notify('Attendance correction request submitted.', 'success');
      setCorrModal(false);
      setCorrForm({ attendanceDate: now.toISOString().slice(0, 10), requestedCheckIn: '', requestedCheckOut: '', reason: '' });
      loadData();
    } catch (err) {
      notify(extractApiError(err), 'error');
    }
  };

  const handleReviewCorrection = async (id: number, approve: boolean) => {
    try {
      await apiClient.put(`/attendance/corrections/${id}/review`, {
        approve,
        comment: approve ? 'Approved via Attendance portal' : 'Rejected after shift verification',
      });
      notify(`Correction ${approve ? 'approved' : 'rejected'}.`, 'success');
      loadData();
    } catch (err) {
      notify(extractApiError(err), 'error');
    }
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="Attendance Management"
        subtitle="Real-time check-in/out, shift-aware working hours, overtime tracking, and correction approvals"
        actions={
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={handleCheckIn}
              className="inline-flex items-center gap-1.5 rounded-md bg-blue-700 px-3.5 py-2 text-xs font-medium text-white hover:bg-blue-800 whitespace-nowrap"
            >
              <Clock className="h-4 w-4" /> Check In
            </button>
            <div className="inline-flex items-center gap-1 rounded-md border border-slate-300 bg-white px-2 py-1 text-xs">
              <span className="text-slate-500">Break (m):</span>
              <input
                type="number"
                min={0}
                max={180}
                value={breakMins}
                onChange={(e) => setBreakMins(Number(e.target.value))}
                className="w-12 text-center font-mono focus:outline-none"
              />
            </div>
            <button
              type="button"
              onClick={handleCheckOut}
              className="rounded-md border border-slate-300 bg-white px-3.5 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50 whitespace-nowrap"
            >
              Check Out
            </button>
            <button
              type="button"
              onClick={() => setCorrModal(true)}
              className="inline-flex items-center gap-1.5 rounded-md border border-slate-300 bg-white px-3.5 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50 whitespace-nowrap"
            >
              <Edit3 className="h-4 w-4" /> Request Correction
            </button>
          </div>
        }
      />

      <div className="flex gap-1 border-b border-slate-200">
        <button
          type="button"
          onClick={() => setTab('my')}
          className={`border-b-2 px-4 py-2.5 text-sm font-medium ${tab === 'my' ? 'border-blue-700 text-blue-700' : 'border-transparent text-slate-600'}`}
        >
          My Monthly Attendance
        </button>
        {canViewTeam && (
          <button
            type="button"
            onClick={() => setTab('team')}
            className={`border-b-2 px-4 py-2.5 text-sm font-medium ${tab === 'team' ? 'border-blue-700 text-blue-700' : 'border-transparent text-slate-600'}`}
          >
            Team Daily Attendance ({teamRows.length})
          </button>
        )}
        <button
          type="button"
          onClick={() => setTab('corrections')}
          className={`border-b-2 px-4 py-2.5 text-sm font-medium ${tab === 'corrections' ? 'border-blue-700 text-blue-700' : 'border-transparent text-slate-600'}`}
        >
          Corrections ({canViewTeam ? pendingCorrections.length : myCorrections.length})
        </button>
      </div>

      {loading ? (
        <div className="h-48 animate-pulse rounded-lg border border-slate-200 bg-white" />
      ) : tab === 'my' ? (
        <div className="space-y-4">
          <div className="flex items-center gap-3">
            <select value={month} onChange={(e) => setMonth(Number(e.target.value))} className="rounded-md border border-slate-300 bg-white px-3 py-2 text-sm">
              {Array.from({ length: 12 }, (_, idx) => idx + 1).map((m) => (
                <option key={m} value={m}>{new Date(2025, m - 1, 1).toLocaleString('en-IN', { month: 'long' })}</option>
              ))}
            </select>
            <input type="number" value={year} onChange={(e) => setYear(Number(e.target.value))} className="w-24 rounded-md border border-slate-300 bg-white px-3 py-2 font-mono text-sm" />
          </div>

          {myRows.length === 0 ? (
            <EmptyState title="No attendance records for selected month" description="Use Check In above or sync punches from a biometric terminal." />
          ) : (
            <div className="overflow-x-auto rounded-lg border border-slate-200 bg-white">
              <table className="w-full text-left text-sm">
                <thead className="border-b border-slate-200 bg-slate-50 text-xs font-semibold text-slate-600">
                  <tr>
                    <th className="px-4 py-3">Date</th>
                    <th className="px-4 py-3">Shift</th>
                    <th className="px-4 py-3">Check In</th>
                    <th className="px-4 py-3">Check Out</th>
                    <th className="px-4 py-3">Worked</th>
                    <th className="px-4 py-3">Late / OT</th>
                    <th className="px-4 py-3">Source</th>
                    <th className="px-4 py-3">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {myRows.map((r) => (
                    <tr key={r.id} className="hover:bg-slate-50">
                      <td className="px-4 py-3 font-mono text-xs">{r.attendanceDate}</td>
                      <td className="px-4 py-3 text-xs text-slate-700">{r.shiftName || 'Standard'}</td>
                      <td className="px-4 py-3 font-mono text-xs">{formatDateTime(r.checkInTime)}</td>
                      <td className="px-4 py-3 font-mono text-xs">{formatDateTime(r.checkOutTime)}</td>
                      <td className="px-4 py-3 font-mono text-xs tabular-nums">{fmtMinutes(r.workedMinutes)}</td>
                      <td className="px-4 py-3 font-mono text-xs tabular-nums text-slate-600">
                        {r.lateMinutes > 0 ? `Late ${r.lateMinutes}m` : 'On time'}
                        {r.overtimeMinutes > 0 ? ` · OT ${r.overtimeMinutes}m` : ''}
                      </td>
                      <td className="px-4 py-3 text-xs text-slate-600">{r.source}</td>
                      <td className="px-4 py-3"><StatusLabel status={r.status} /></td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      ) : tab === 'team' ? (
        <div className="space-y-4">
          <div className="flex items-center gap-3">
            <label className="text-xs font-medium text-slate-700">Attendance Date:</label>
            <input type="date" value={teamDate} onChange={(e) => setTeamDate(e.target.value)} className="rounded-md border border-slate-300 bg-white px-3 py-1.5 text-sm" />
          </div>
          {teamRows.length === 0 ? (
            <EmptyState title="No team attendance records for this date" description="Check-ins and synchronized biometric punches for your team will appear here." />
          ) : (
            <div className="overflow-x-auto rounded-lg border border-slate-200 bg-white">
              <table className="w-full text-left text-sm">
                <thead className="border-b border-slate-200 bg-slate-50 text-xs font-semibold text-slate-600">
                  <tr>
                    <th className="px-4 py-3">Employee</th>
                    <th className="px-4 py-3">Check In</th>
                    <th className="px-4 py-3">Check Out</th>
                    <th className="px-4 py-3">Worked</th>
                    <th className="px-4 py-3">Source</th>
                    <th className="px-4 py-3">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {teamRows.map((r) => (
                    <tr key={r.id}>
                      <td className="px-4 py-3">
                        <div className="font-medium text-slate-900">{r.employeeName}</div>
                        <div className="font-mono text-xs text-slate-500">{r.employeeCode}</div>
                      </td>
                      <td className="px-4 py-3 font-mono text-xs">{formatDateTime(r.checkInTime)}</td>
                      <td className="px-4 py-3 font-mono text-xs">{formatDateTime(r.checkOutTime)}</td>
                      <td className="px-4 py-3 font-mono text-xs tabular-nums">{fmtMinutes(r.workedMinutes)}</td>
                      <td className="px-4 py-3 text-xs">{r.source}</td>
                      <td className="px-4 py-3"><StatusLabel status={r.status} /></td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      ) : (
        <div className="space-y-6">
          {canViewTeam && (
            <div className="rounded-lg border border-slate-200 bg-white">
              <div className="border-b border-slate-200 px-5 py-3 text-sm font-semibold text-slate-900">
                Team &amp; Organization Correction Requests
              </div>
              {pendingCorrections.length === 0 ? (
                <div className="p-6 text-center text-xs text-slate-500">No attendance correction requests found.</div>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-sm">
                    <thead className="border-b border-slate-200 bg-slate-50 text-xs text-slate-600">
                      <tr>
                        <th className="px-4 py-2.5">Employee</th>
                        <th className="px-4 py-2.5">Date</th>
                        <th className="px-4 py-2.5">Requested Window</th>
                        <th className="px-4 py-2.5">Reason</th>
                        <th className="px-4 py-2.5">Status</th>
                        <th className="px-4 py-2.5 text-right">Action</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {pendingCorrections.map((c) => (
                        <tr key={c.id}>
                          <td className="px-4 py-2.5 font-medium">{c.employeeName} <span className="font-mono text-xs text-slate-500">({c.employeeCode})</span></td>
                          <td className="px-4 py-2.5 font-mono text-xs">{c.attendanceDate}</td>
                          <td className="px-4 py-2.5 font-mono text-xs">{formatDateTime(c.requestedCheckIn)} → {formatDateTime(c.requestedCheckOut)}</td>
                          <td className="px-4 py-2.5 text-xs text-slate-600">{c.reason}</td>
                          <td className="px-4 py-2.5"><StatusLabel status={c.status} /></td>
                          <td className="px-4 py-2.5 text-right">
                            {c.status === 'PENDING' && (
                              <div className="inline-flex gap-1.5">
                                <button type="button" onClick={() => handleReviewCorrection(c.id, true)} className="inline-flex items-center gap-1 rounded bg-emerald-700 px-2.5 py-1 text-xs font-medium text-white hover:bg-emerald-800"><Check className="h-3.5 w-3.5" /> Approve</button>
                                <button type="button" onClick={() => handleReviewCorrection(c.id, false)} className="inline-flex items-center gap-1 rounded border border-red-300 px-2.5 py-1 text-xs font-medium text-red-700 hover:bg-red-50"><X className="h-3.5 w-3.5" /> Reject</button>
                              </div>
                            )}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          )}

          <div className="rounded-lg border border-slate-200 bg-white">
            <div className="border-b border-slate-200 px-5 py-3 text-sm font-semibold text-slate-900">My Correction Submissions</div>
            {myCorrections.length === 0 ? (
              <div className="p-6 text-center text-xs text-slate-500">You have not submitted any attendance corrections.</div>
            ) : (
              <div className="divide-y divide-slate-100">
                {myCorrections.map((c) => (
                  <div key={c.id} className="flex items-center justify-between px-5 py-3 text-xs">
                    <div>
                      <div className="font-medium text-slate-900">{c.attendanceDate} · {c.reason}</div>
                      <div className="font-mono text-slate-500">{formatDateTime(c.requestedCheckIn)} → {formatDateTime(c.requestedCheckOut)}</div>
                    </div>
                    <StatusLabel status={c.status} />
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      <Modal open={corrModal} title="Submit Attendance Correction" onClose={() => setCorrModal(false)}>
        <form onSubmit={handleSubmitCorrection} className="space-y-3">
          <div>
            <label className="block text-xs font-medium text-slate-700">Attendance Date *</label>
            <input type="date" required value={corrForm.attendanceDate} onChange={(e) => setCorrForm({ ...corrForm, attendanceDate: e.target.value })} className="mt-1 w-full rounded-md border border-slate-300 px-3 py-2 text-sm" />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-700">Corrected Check-In</label>
            <input type="datetime-local" value={corrForm.requestedCheckIn} onChange={(e) => setCorrForm({ ...corrForm, requestedCheckIn: e.target.value })} className="mt-1 w-full rounded-md border border-slate-300 px-3 py-2 text-sm" />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-700">Corrected Check-Out</label>
            <input type="datetime-local" value={corrForm.requestedCheckOut} onChange={(e) => setCorrForm({ ...corrForm, requestedCheckOut: e.target.value })} className="mt-1 w-full rounded-md border border-slate-300 px-3 py-2 text-sm" />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-700">Reason *</label>
            <textarea required rows={3} value={corrForm.reason} onChange={(e) => setCorrForm({ ...corrForm, reason: e.target.value })} placeholder="Field client site visit / biometric reader offline" className="mt-1 w-full rounded-md border border-slate-300 px-3 py-2 text-sm" />
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <button type="button" onClick={() => setCorrModal(false)} className="rounded-md border border-slate-300 px-4 py-2 text-sm">Cancel</button>
            <button type="submit" className="rounded-md bg-blue-700 px-4 py-2 text-sm font-medium text-white hover:bg-blue-800">Submit Request</button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
