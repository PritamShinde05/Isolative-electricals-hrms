import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Clock, FileDown, MessageSquarePlus, Save } from 'lucide-react';
import { useToast } from '../../context/ToastContext';
import { apiClient, downloadAuthenticatedBlob, extractApiError } from '../../services/api';
import { EmptyState, formatDateTime, Modal, PageHeader, StatCard, StatusLabel } from '../../components/ui/DataPrimitives';
import type { ApiEnvelope, EmployeeDetail } from '../../types/hrms';

interface HrRequestItem {
  id: number;
  category: string;
  subject: string;
  description: string;
  status: string;
  resolutionNotes: string | null;
  createdAt: string;
}

export function EssPortalPage() {
  const { notify } = useToast();
  const [profile, setProfile] = useState<EmployeeDetail | null>(null);
  const [dash, setDash] = useState<Record<string, any> | null>(null);
  const [hrRequests, setHrRequests] = useState<HrRequestItem[]>([]);
  const [loading, setLoading] = useState(true);

  const [phone, setPhone] = useState('');
  const [address, setAddress] = useState('');

  const [reqModal, setReqModal] = useState(false);
  const [reqForm, setReqForm] = useState({ category: 'DOCUMENT_REQUEST', subject: '', description: '' });

  const loadEss = async () => {
    setLoading(true);
    try {
      const [dashRes, reqRes] = await Promise.all([
        apiClient.get<ApiEnvelope<Record<string, any>>>('/dashboard/employee'),
        apiClient.get<ApiEnvelope<HrRequestItem[]>>('/hr-requests/my'),
      ]);
      setDash(dashRes.data.data);
      setHrRequests(reqRes.data.data || []);

      if (dashRes.data.data?.employeeLinked) {
        const meRes = await apiClient.get<ApiEnvelope<EmployeeDetail>>('/employees/me');
        setProfile(meRes.data.data);
        setPhone(meRes.data.data.phone || '');
        setAddress(meRes.data.data.residentialAddress || '');
      }
    } catch (err) {
      notify(extractApiError(err), 'error');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadEss();
  }, []);

  const handleSaveSelfProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await apiClient.put('/employees/me', { phone, residentialAddress: address });
      notify('Personal contact details updated.', 'success');
      loadEss();
    } catch (err) {
      notify(extractApiError(err), 'error');
    }
  };

  const handleAttendance = async (action: 'check-in' | 'check-out') => {
    try {
      await apiClient.post(`/attendance/${action}`);
      notify(action === 'check-in' ? 'Checked in successfully.' : 'Checked out successfully.', 'success');
      loadEss();
    } catch (err) {
      notify(extractApiError(err), 'error');
    }
  };

  const handleSubmitHrRequest = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await apiClient.post('/hr-requests', reqForm);
      notify('HR request submitted.', 'success');
      setReqModal(false);
      setReqForm({ category: 'DOCUMENT_REQUEST', subject: '', description: '' });
      loadEss();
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
        title="Employee Self-Service (ESS)"
        subtitle="Manage your personal contact information, daily attendance, leave balances, payslips, and HR helpdesk requests"
        actions={
          dash?.employeeLinked ? (
            <>
              <button type="button" onClick={() => handleAttendance('check-in')} className="inline-flex items-center gap-1.5 rounded-md bg-blue-700 px-3.5 py-2 text-xs font-medium text-white hover:bg-blue-800">
                <Clock className="h-4 w-4" /> Check In
              </button>
              <button type="button" onClick={() => handleAttendance('check-out')} className="rounded-md border border-slate-300 bg-white px-3.5 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50">
                Check Out
              </button>
              <button type="button" onClick={() => setReqModal(true)} className="inline-flex items-center gap-1.5 rounded-md border border-slate-300 bg-white px-3.5 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50">
                <MessageSquarePlus className="h-4 w-4" /> New HR Request
              </button>
            </>
          ) : undefined
        }
      />

      {!dash?.employeeLinked ? (
        <EmptyState
          title="No Employee Profile Linked"
          description="Your system account is an administrative or standalone login without an associated employee HR profile."
        />
      ) : (
        <>
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <StatCard label="Employee Code" value={profile?.employeeCode || '—'} hint={profile?.designationTitle || 'No designation'} />
            <StatCard label="Department" value={profile?.departmentName || '—'} hint={`Joined ${profile?.joiningDate || ''}`} />
            <StatCard label="Today's Attendance" value={dash.todayAttendance?.status || 'NOT_MARKED'} hint={dash.todayAttendance?.checkInTime ? `In: ${formatDateTime(dash.todayAttendance.checkInTime)}` : 'Not punched in yet'} />
            <StatCard label="Latest Payslip" value={dash.latestPayslipNumber || 'None'} />
          </div>

          <div className="grid gap-6 lg:grid-cols-2">
            <form onSubmit={handleSaveSelfProfile} className="rounded-lg border border-slate-200 bg-white p-5 space-y-4">
              <h2 className="text-sm font-semibold text-slate-900">Personal Profile &amp; Contact Details</h2>
              <div className="grid gap-3 text-xs text-slate-600 sm:grid-cols-2">
                <div>Full Name: <span className="font-medium text-slate-900">{profile?.fullName}</span></div>
                <div>Email: <span className="font-medium text-slate-900">{profile?.email}</span></div>
                <div>Reporting Manager: <span className="font-medium text-slate-900">{profile?.reportingManagerName || '—'}</span></div>
                <div>Employment Status: <StatusLabel status={profile?.employmentStatus || 'ACTIVE'} /></div>
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700">Phone Number</label>
                <input value={phone} onChange={(e) => setPhone(e.target.value)} className="mt-1 w-full rounded-md border border-slate-300 px-3 py-2 text-sm" />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700">Residential Address</label>
                <textarea rows={2} value={address} onChange={(e) => setAddress(e.target.value)} className="mt-1 w-full rounded-md border border-slate-300 px-3 py-2 text-sm" />
              </div>
              <div className="flex justify-end">
                <button type="submit" className="inline-flex items-center gap-1.5 rounded-md bg-blue-700 px-4 py-2 text-xs font-medium text-white hover:bg-blue-800">
                  <Save className="h-3.5 w-3.5" /> Update Contact Info
                </button>
              </div>
            </form>

            <div className="space-y-6">
              <div className="rounded-lg border border-slate-200 bg-white p-5">
                <div className="flex items-center justify-between">
                  <h2 className="text-sm font-semibold text-slate-900">Leave Balances &amp; Payslip</h2>
                  <Link to="/leaves" className="text-xs font-medium text-blue-700 hover:underline">Apply Leave</Link>
                </div>
                <div className="mt-3 divide-y divide-slate-100 text-xs">
                  {(dash.leaveBalances || []).length === 0 ? (
                    <p className="py-2 text-slate-500">No leave balances allocated yet.</p>
                  ) : (
                    (dash.leaveBalances || []).map((b: any) => (
                      <div key={b.id} className="flex justify-between py-2">
                        <span>{b.leaveType?.name}</span>
                        <span className="font-mono font-semibold tabular-nums">{b.availableDays} days available</span>
                      </div>
                    ))
                  )}
                </div>
                {dash.latestPayslipId && (
                  <div className="mt-4 flex items-center justify-between rounded border border-slate-200 p-3">
                    <span className="font-mono text-xs font-medium">{dash.latestPayslipNumber}</span>
                    <button
                      type="button"
                      onClick={() => downloadAuthenticatedBlob(`/payroll/payslips/${dash.latestPayslipId}/download`, `${dash.latestPayslipNumber}.pdf`)}
                      className="inline-flex items-center gap-1 rounded bg-blue-700 px-3 py-1.5 text-xs font-medium text-white hover:bg-blue-800"
                    >
                      <FileDown className="h-3.5 w-3.5" /> Download PDF
                    </button>
                  </div>
                )}
              </div>

              <div className="rounded-lg border border-slate-200 bg-white p-5">
                <h2 className="text-sm font-semibold text-slate-900">My HR Requests</h2>
                {hrRequests.length === 0 ? (
                  <p className="mt-3 text-xs text-slate-500">No HR tickets submitted yet.</p>
                ) : (
                  <div className="mt-3 divide-y divide-slate-100 text-xs">
                    {hrRequests.map((r) => (
                      <div key={r.id} className="py-2.5">
                        <div className="flex items-center justify-between">
                          <span className="font-medium text-slate-900">{r.subject}</span>
                          <StatusLabel status={r.status} />
                        </div>
                        <div className="text-slate-600">{r.category} · {r.description}</div>
                        {r.resolutionNotes && <div className="mt-1 text-emerald-700">HR Response: {r.resolutionNotes}</div>}
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          </div>
        </>
      )}

      <Modal open={reqModal} title="Submit HR Helpdesk Request" onClose={() => setReqModal(false)}>
        <form onSubmit={handleSubmitHrRequest} className="space-y-3">
          <div>
            <label className="block text-xs font-medium text-slate-700">Category *</label>
            <select value={reqForm.category} onChange={(e) => setReqForm({ ...reqForm, category: e.target.value })} className="mt-1 w-full rounded-md border border-slate-300 px-3 py-2 text-sm">
              <option value="DOCUMENT_REQUEST">Document / Experience Letter</option>
              <option value="DATA_CORRECTION">Employee Record Correction</option>
              <option value="PAYROLL_QUERY">Payroll / Tax Query</option>
              <option value="GENERAL_HR">General HR Inquiry</option>
            </select>
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-700">Subject *</label>
            <input required value={reqForm.subject} onChange={(e) => setReqForm({ ...reqForm, subject: e.target.value })} className="mt-1 w-full rounded-md border border-slate-300 px-3 py-2 text-sm" />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-700">Details *</label>
            <textarea required rows={3} value={reqForm.description} onChange={(e) => setReqForm({ ...reqForm, description: e.target.value })} className="mt-1 w-full rounded-md border border-slate-300 px-3 py-2 text-sm" />
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <button type="button" onClick={() => setReqModal(false)} className="rounded-md border border-slate-300 px-4 py-2 text-sm">Cancel</button>
            <button type="submit" className="rounded-md bg-blue-700 px-4 py-2 text-sm font-medium text-white hover:bg-blue-800">Submit Request</button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
