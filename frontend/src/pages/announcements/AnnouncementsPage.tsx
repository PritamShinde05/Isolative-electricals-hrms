import React, { useEffect, useState } from 'react';
import { CheckCircle, Megaphone, Plus } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { useToast } from '../../context/ToastContext';
import { apiClient, extractApiError } from '../../services/api';
import { EmptyState, formatDateTime, Modal, PageHeader, StatusLabel } from '../../components/ui/DataPrimitives';
import type { ApiEnvelope, Department } from '../../types/hrms';

interface AnnouncementItem {
  id: number;
  title: string;
  content: string;
  targetRole: string | null;
  targetDepartmentId: number | null;
  targetDepartmentName: string | null;
  published: boolean;
  publishedAt: string | null;
  createdAt: string;
}

interface HrRequestItem {
  id: number;
  employeeCode: string;
  employeeName: string;
  category: string;
  subject: string;
  description: string;
  status: string;
  resolutionNotes: string | null;
  createdAt: string;
}

export function AnnouncementsPage() {
  const { hasRole } = useAuth();
  const { notify } = useToast();
  const isHrOrAdmin = hasRole('SUPER_ADMIN', 'HR_MANAGER');

  const [tab, setTab] = useState<'announcements' | 'tickets'>('announcements');
  const [announcements, setAnnouncements] = useState<AnnouncementItem[]>([]);
  const [tickets, setTickets] = useState<HrRequestItem[]>([]);
  const [departments, setDepartments] = useState<Department[]>([]);
  const [loading, setLoading] = useState(true);

  const [createOpen, setCreateOpen] = useState(false);
  const [form, setForm] = useState({
    title: '',
    content: '',
    targetRole: '',
    targetDepartmentId: '',
    publishNow: true,
  });

  const [resolveTarget, setResolveTarget] = useState<HrRequestItem | null>(null);
  const [resolveForm, setResolveForm] = useState({ status: 'RESOLVED', resolutionNotes: '' });

  const loadAll = async () => {
    setLoading(true);
    try {
      const [annRes, deptRes] = await Promise.all([
        apiClient.get<ApiEnvelope<AnnouncementItem[]>>('/announcements'),
        apiClient.get<ApiEnvelope<Department[]>>('/departments').catch(() => ({ data: { data: [] } })),
      ]);
      setAnnouncements(annRes.data.data || []);
      setDepartments(deptRes.data.data || []);

      if (isHrOrAdmin) {
        const hrRes = await apiClient.get<ApiEnvelope<HrRequestItem[]>>('/hr-requests');
        setTickets(hrRes.data.data || []);
      }
    } catch (err) {
      notify(extractApiError(err), 'error');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadAll();
  }, []);

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await apiClient.post('/announcements', {
        title: form.title,
        content: form.content,
        targetRole: form.targetRole || null,
        targetDepartmentId: form.targetDepartmentId ? Number(form.targetDepartmentId) : null,
        publishNow: form.publishNow,
      });
      notify('Announcement saved.', 'success');
      setCreateOpen(false);
      setForm({ title: '', content: '', targetRole: '', targetDepartmentId: '', publishNow: true });
      loadAll();
    } catch (err) {
      notify(extractApiError(err), 'error');
    }
  };

  const togglePublish = async (a: AnnouncementItem) => {
    try {
      await apiClient.put(`/announcements/${a.id}/publish`, null, { params: { published: !a.published } });
      notify(`Announcement ${!a.published ? 'published' : 'unpublished'}.`, 'success');
      loadAll();
    } catch (err) {
      notify(extractApiError(err), 'error');
    }
  };

  const handleResolveTicket = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!resolveTarget) return;
    try {
      await apiClient.put(`/hr-requests/${resolveTarget.id}/resolve`, resolveForm);
      notify('HR request updated.', 'success');
      setResolveTarget(null);
      loadAll();
    } catch (err) {
      notify(extractApiError(err), 'error');
    }
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="Announcements & HR Helpdesk"
        subtitle="Broadcast role-targeted or department-targeted notices and resolve incoming employee HR inquiries"
        actions={
          isHrOrAdmin ? (
            <button
              type="button"
              onClick={() => setCreateOpen(true)}
              className="inline-flex items-center gap-1.5 rounded-md bg-blue-700 px-4 py-2 text-xs font-medium text-white hover:bg-blue-800 whitespace-nowrap"
            >
              <Plus className="h-4 w-4" /> New Announcement
            </button>
          ) : undefined
        }
      />

      {isHrOrAdmin && (
        <div className="flex gap-1 border-b border-slate-200">
          <button type="button" onClick={() => setTab('announcements')} className={`border-b-2 px-4 py-2.5 text-sm font-medium ${tab === 'announcements' ? 'border-blue-700 text-blue-700' : 'border-transparent text-slate-600'}`}>
            Announcements ({announcements.length})
          </button>
          <button type="button" onClick={() => setTab('tickets')} className={`border-b-2 px-4 py-2.5 text-sm font-medium ${tab === 'tickets' ? 'border-blue-700 text-blue-700' : 'border-transparent text-slate-600'}`}>
            Employee HR Requests ({tickets.length})
          </button>
        </div>
      )}

      {loading ? (
        <div className="h-48 animate-pulse rounded-lg border border-slate-200 bg-white" />
      ) : tab === 'announcements' ? (
        announcements.length === 0 ? (
          <EmptyState
            title="No announcements published"
            description="Official circulars, safety bulletins, and HR notices for Isolative Electrical Pvt. Ltd. appear here."
            actionLabel={isHrOrAdmin ? 'Publish Announcement' : undefined}
            onAction={isHrOrAdmin ? () => setCreateOpen(true) : undefined}
          />
        ) : (
          <div className="space-y-4">
            {announcements.map((a) => (
              <div key={a.id} className="rounded-lg border border-slate-200 bg-white p-5">
                <div className="flex items-start justify-between gap-4">
                  <div className="flex items-start gap-3">
                    <Megaphone className="mt-0.5 h-5 w-5 shrink-0 text-blue-700" />
                    <div>
                      <h3 className="text-base font-semibold text-slate-900">{a.title}</h3>
                      <div className="mt-0.5 text-xs text-slate-500">
                        Audience: {a.targetRole || 'All Roles'} · {a.targetDepartmentName || 'All Departments'} · {formatDateTime(a.publishedAt || a.createdAt)}
                      </div>
                    </div>
                  </div>
                  <div className="flex items-center gap-3">
                    <StatusLabel status={a.published ? 'ACTIVE' : 'INACTIVE'} />
                    {isHrOrAdmin && (
                      <button
                        type="button"
                        onClick={() => togglePublish(a)}
                        className="rounded border border-slate-300 px-2.5 py-1 text-xs font-medium text-slate-700 hover:bg-slate-50"
                      >
                        {a.published ? 'Unpublish' : 'Publish'}
                      </button>
                    )}
                  </div>
                </div>
                <p className="mt-3 whitespace-pre-wrap text-sm leading-relaxed text-slate-700">{a.content}</p>
              </div>
            ))}
          </div>
        )
      ) : tickets.length === 0 ? (
        <EmptyState title="No employee HR requests" description="Requests submitted via Employee Self-Service appear here for HR resolution." />
      ) : (
        <div className="overflow-x-auto rounded-lg border border-slate-200 bg-white">
          <table className="w-full text-left text-sm">
            <thead className="border-b border-slate-200 bg-slate-50 text-xs text-slate-600">
              <tr>
                <th className="px-4 py-3">Employee</th>
                <th className="px-4 py-3">Category / Subject</th>
                <th className="px-4 py-3">Details</th>
                <th className="px-4 py-3">Status</th>
                <th className="px-4 py-3 text-right">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {tickets.map((t) => (
                <tr key={t.id}>
                  <td className="px-4 py-3">
                    <div className="font-medium text-slate-900">{t.employeeName}</div>
                    <div className="font-mono text-xs text-slate-500">{t.employeeCode}</div>
                  </td>
                  <td className="px-4 py-3">
                    <div className="font-medium">{t.subject}</div>
                    <div className="text-xs text-slate-500">{t.category}</div>
                  </td>
                  <td className="px-4 py-3 text-xs text-slate-600">{t.description}</td>
                  <td className="px-4 py-3"><StatusLabel status={t.status} /></td>
                  <td className="px-4 py-3 text-right">
                    <button
                      type="button"
                      onClick={() => {
                        setResolveTarget(t);
                        setResolveForm({ status: 'RESOLVED', resolutionNotes: t.resolutionNotes || '' });
                      }}
                      className="inline-flex items-center gap-1 rounded border border-slate-300 px-2.5 py-1 text-xs font-medium text-blue-700 hover:bg-slate-50"
                    >
                      <CheckCircle className="h-3.5 w-3.5" /> Update
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      <Modal open={createOpen} title="Publish Company Announcement" onClose={() => setCreateOpen(false)}>
        <form onSubmit={handleCreate} className="space-y-3">
          <div>
            <label className="block text-xs font-medium text-slate-700">Title *</label>
            <input required value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} className="mt-1 w-full rounded-md border border-slate-300 px-3 py-2 text-sm" />
          </div>
          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <label className="block text-xs font-medium text-slate-700">Target Role (Optional)</label>
              <select value={form.targetRole} onChange={(e) => setForm({ ...form, targetRole: e.target.value })} className="mt-1 w-full rounded-md border border-slate-300 px-3 py-2 text-sm">
                <option value="">All Roles</option>
                <option value="EMPLOYEE">EMPLOYEE</option>
                <option value="DEPARTMENT_MANAGER">DEPARTMENT MANAGER</option>
                <option value="HR_MANAGER">HR MANAGER</option>
                <option value="FINANCE_OFFICER">FINANCE OFFICER</option>
                <option value="RECRUITER">RECRUITER</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700">Target Department (Optional)</label>
              <select value={form.targetDepartmentId} onChange={(e) => setForm({ ...form, targetDepartmentId: e.target.value })} className="mt-1 w-full rounded-md border border-slate-300 px-3 py-2 text-sm">
                <option value="">All Departments</option>
                {departments.map((d) => <option key={d.id} value={d.id}>{d.name}</option>)}
              </select>
            </div>
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-700">Announcement Body *</label>
            <textarea required rows={4} value={form.content} onChange={(e) => setForm({ ...form, content: e.target.value })} className="mt-1 w-full rounded-md border border-slate-300 px-3 py-2 text-sm" />
          </div>
          <label className="flex items-center gap-2 text-xs text-slate-700">
            <input type="checkbox" checked={form.publishNow} onChange={(e) => setForm({ ...form, publishNow: e.target.checked })} />
            Publish immediately
          </label>
          <div className="flex justify-end gap-2 pt-2">
            <button type="button" onClick={() => setCreateOpen(false)} className="rounded-md border border-slate-300 px-4 py-2 text-sm">Cancel</button>
            <button type="submit" className="rounded-md bg-blue-700 px-4 py-2 text-sm font-medium text-white hover:bg-blue-800">Save Announcement</button>
          </div>
        </form>
      </Modal>

      <Modal open={!!resolveTarget} title={`Resolve HR Ticket · ${resolveTarget?.employeeName || ''}`} onClose={() => setResolveTarget(null)}>
        <form onSubmit={handleResolveTicket} className="space-y-3">
          <div>
            <label className="block text-xs font-medium text-slate-700">Status</label>
            <select value={resolveForm.status} onChange={(e) => setResolveForm({ ...resolveForm, status: e.target.value })} className="mt-1 w-full rounded-md border border-slate-300 px-3 py-2 text-sm">
              <option value="IN_PROGRESS">IN PROGRESS</option>
              <option value="RESOLVED">RESOLVED</option>
              <option value="CLOSED">CLOSED</option>
            </select>
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-700">Resolution Notes *</label>
            <textarea required rows={3} value={resolveForm.resolutionNotes} onChange={(e) => setResolveForm({ ...resolveForm, resolutionNotes: e.target.value })} className="mt-1 w-full rounded-md border border-slate-300 px-3 py-2 text-sm" />
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <button type="button" onClick={() => setResolveTarget(null)} className="rounded-md border border-slate-300 px-4 py-2 text-sm">Cancel</button>
            <button type="submit" className="rounded-md bg-blue-700 px-4 py-2 text-sm font-medium text-white hover:bg-blue-800">Update Request</button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
