import React, { useEffect, useState } from 'react';
import { CheckSquare, Plus, Square, UserCheck } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { useToast } from '../../context/ToastContext';
import { apiClient, extractApiError } from '../../services/api';
import { EmptyState, Modal, PageHeader, StatusLabel } from '../../components/ui/DataPrimitives';
import type { ApiEnvelope, Department, Designation, EmployeeSummary, PageResult } from '../../types/hrms';

interface OnboardingTask {
  id: number;
  taskTitle: string;
  category: string;
  mandatory: boolean;
  completed: boolean;
  completedBy: string | null;
}

interface OnboardingRecord {
  id: number;
  proposedFullName: string;
  proposedEmail: string;
  departmentId: number;
  departmentName: string;
  designationId: number | null;
  designationTitle: string | null;
  joiningDate: string;
  status: string;
  employeeId: number | null;
  tasks: OnboardingTask[];
}

export function OnboardingPage() {
  const { hasRole } = useAuth();
  const { notify } = useToast();
  const canComplete = hasRole('SUPER_ADMIN', 'HR_MANAGER');

  const [records, setRecords] = useState<OnboardingRecord[]>([]);
  const [departments, setDepartments] = useState<Department[]>([]);
  const [designations, setDesignations] = useState<Designation[]>([]);
  const [managers, setManagers] = useState<EmployeeSummary[]>([]);
  const [loading, setLoading] = useState(true);

  const [createOpen, setCreateOpen] = useState(false);
  const [form, setForm] = useState({
    proposedFullName: '',
    proposedEmail: '',
    departmentId: '',
    designationId: '',
    reportingManagerId: '',
    joiningDate: new Date().toISOString().slice(0, 10),
  });

  const [taskModalRecord, setTaskModalRecord] = useState<OnboardingRecord | null>(null);
  const [taskForm, setTaskForm] = useState({ taskTitle: '', category: 'DOCUMENTATION', mandatory: true });

  const [completeTarget, setCompleteTarget] = useState<OnboardingRecord | null>(null);
  const [completeForm, setCompleteForm] = useState({
    firstName: '',
    lastName: '',
    phone: '',
    employmentType: 'FULL_TIME',
    initialPassword: '',
  });

  const loadData = async () => {
    setLoading(true);
    try {
      const [recRes, deptRes, desigRes] = await Promise.all([
        apiClient.get<ApiEnvelope<OnboardingRecord[]>>('/onboarding'),
        apiClient.get<ApiEnvelope<Department[]>>('/departments'),
        apiClient.get<ApiEnvelope<Designation[]>>('/designations'),
      ]);
      setRecords(recRes.data.data || []);
      setDepartments(deptRes.data.data || []);
      setDesignations(desigRes.data.data || []);
      apiClient
        .get<ApiEnvelope<PageResult<EmployeeSummary>>>('/employees', { params: { activeOnly: true, size: 100 } })
        .then((r) => setManagers(r.data.data.content || []))
        .catch(() => setManagers([]));
    } catch (err) {
      notify(extractApiError(err), 'error');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, []);

  const handleInitiate = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await apiClient.post('/onboarding', {
        proposedFullName: form.proposedFullName,
        proposedEmail: form.proposedEmail,
        departmentId: Number(form.departmentId),
        designationId: form.designationId ? Number(form.designationId) : null,
        reportingManagerId: form.reportingManagerId ? Number(form.reportingManagerId) : null,
        joiningDate: form.joiningDate,
      });
      notify('Onboarding checklist initiated.', 'success');
      setCreateOpen(false);
      setForm({
        proposedFullName: '', proposedEmail: '', departmentId: '', designationId: '',
        reportingManagerId: '', joiningDate: new Date().toISOString().slice(0, 10),
      });
      loadData();
    } catch (err) {
      notify(extractApiError(err), 'error');
    }
  };

  const handleToggleTask = async (task: OnboardingTask) => {
    try {
      await apiClient.put(`/onboarding/tasks/${task.id}/toggle`, null, {
        params: { completed: !task.completed },
      });
      loadData();
    } catch (err) {
      notify(extractApiError(err), 'error');
    }
  };

  const handleAddTask = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!taskModalRecord) return;
    try {
      await apiClient.post(`/onboarding/${taskModalRecord.id}/tasks`, taskForm);
      notify('Checklist item added.', 'success');
      setTaskModalRecord(null);
      setTaskForm({ taskTitle: '', category: 'DOCUMENTATION', mandatory: true });
      loadData();
    } catch (err) {
      notify(extractApiError(err), 'error');
    }
  };

  const openCompleteModal = (r: OnboardingRecord) => {
    const parts = r.proposedFullName.trim().split(/\s+/);
    setCompleteTarget(r);
    setCompleteForm({
      firstName: parts[0] || r.proposedFullName,
      lastName: parts.slice(1).join(' ') || 'Employee',
      phone: '',
      employmentType: 'FULL_TIME',
      initialPassword: '',
    });
  };

  const handleCompleteOnboarding = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!completeTarget) return;
    try {
      await apiClient.post(`/onboarding/${completeTarget.id}/complete`, completeForm);
      notify('Onboarding completed and employee profile + user account activated.', 'success');
      setCompleteTarget(null);
      loadData();
    } catch (err) {
      notify(extractApiError(err), 'error');
    }
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="Employee Onboarding"
        subtitle="Track mandatory joining checklists and activate new employee profiles with system access"
        actions={
          <button
            type="button"
            onClick={() => setCreateOpen(true)}
            className="inline-flex items-center gap-1.5 rounded-md bg-blue-700 px-4 py-2 text-xs font-medium text-white hover:bg-blue-800 whitespace-nowrap"
          >
            <Plus className="h-4 w-4" /> Initiate Onboarding
          </button>
        }
      />

      {loading ? (
        <div className="h-48 animate-pulse rounded-lg border border-slate-200 bg-white" />
      ) : records.length === 0 ? (
        <EmptyState
          title="No active onboarding workflows"
          description="Initiate onboarding for a selected hire to verify documents, issue assets, and activate their employee profile."
          actionLabel="Initiate Onboarding"
          onAction={() => setCreateOpen(true)}
        />
      ) : (
        <div className="grid gap-4 lg:grid-cols-2">
          {records.map((r) => {
            const doneCount = r.tasks.filter((t) => t.completed).length;
            return (
              <div key={r.id} className="rounded-lg border border-slate-200 bg-white p-5">
                <div className="flex items-start justify-between gap-4">
                  <div>
                    <div className="text-base font-semibold text-slate-900">{r.proposedFullName}</div>
                    <div className="text-xs text-slate-600">
                      {r.proposedEmail} · {r.departmentName}
                      {r.designationTitle ? ` · ${r.designationTitle}` : ''}
                    </div>
                    <div className="mt-1 font-mono text-xs text-slate-500">Joining: {r.joiningDate}</div>
                  </div>
                  <StatusLabel status={r.status} />
                </div>

                <div className="mt-4 border-t border-slate-100 pt-3">
                  <div className="mb-2 flex items-center justify-between text-xs font-medium text-slate-700">
                    <span>Checklist ({doneCount}/{r.tasks.length} completed)</span>
                    {r.status !== 'COMPLETED' && (
                      <button
                        type="button"
                        onClick={() => setTaskModalRecord(r)}
                        className="text-blue-700 hover:underline"
                      >
                        + Add Task
                      </button>
                    )}
                  </div>
                  <div className="space-y-2">
                    {r.tasks.map((t) => (
                      <button
                        key={t.id}
                        type="button"
                        disabled={r.status === 'COMPLETED'}
                        onClick={() => handleToggleTask(t)}
                        className="flex w-full items-center justify-between rounded border border-slate-100 px-3 py-2 text-left text-xs hover:bg-slate-50 disabled:cursor-default"
                      >
                        <span className="flex items-center gap-2">
                          {t.completed ? (
                            <CheckSquare className="h-4 w-4 text-emerald-700" />
                          ) : (
                            <Square className="h-4 w-4 text-slate-400" />
                          )}
                          <span className={t.completed ? 'line-through text-slate-500' : 'text-slate-800'}>
                            {t.taskTitle}
                          </span>
                        </span>
                        <span className="text-[11px] text-slate-400">
                          {t.mandatory ? 'Mandatory' : 'Optional'}
                        </span>
                      </button>
                    ))}
                  </div>
                </div>

                {canComplete && r.status !== 'COMPLETED' && (
                  <div className="mt-4 flex justify-end border-t border-slate-100 pt-3">
                    <button
                      type="button"
                      onClick={() => openCompleteModal(r)}
                      className="inline-flex items-center gap-1.5 rounded-md bg-blue-700 px-3.5 py-2 text-xs font-medium text-white hover:bg-blue-800"
                    >
                      <UserCheck className="h-4 w-4" /> Complete &amp; Activate Employee
                    </button>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}

      <Modal open={createOpen} title="Initiate Employee Onboarding" onClose={() => setCreateOpen(false)}>
        <form onSubmit={handleInitiate} className="space-y-3">
          <div>
            <label className="block text-xs font-medium text-slate-700">Proposed Full Name *</label>
            <input required value={form.proposedFullName} onChange={(e) => setForm({ ...form, proposedFullName: e.target.value })} className="mt-1 w-full rounded-md border border-slate-300 px-3 py-2 text-sm" />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-700">Work / Login Email *</label>
            <input type="email" required value={form.proposedEmail} onChange={(e) => setForm({ ...form, proposedEmail: e.target.value })} className="mt-1 w-full rounded-md border border-slate-300 px-3 py-2 text-sm" />
          </div>
          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <label className="block text-xs font-medium text-slate-700">Department *</label>
              <select required value={form.departmentId} onChange={(e) => setForm({ ...form, departmentId: e.target.value })} className="mt-1 w-full rounded-md border border-slate-300 px-3 py-2 text-sm">
                <option value="">Select department</option>
                {departments.map((d) => <option key={d.id} value={d.id}>{d.name}</option>)}
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700">Designation</label>
              <select value={form.designationId} onChange={(e) => setForm({ ...form, designationId: e.target.value })} className="mt-1 w-full rounded-md border border-slate-300 px-3 py-2 text-sm">
                <option value="">Optional</option>
                {designations.map((d) => <option key={d.id} value={d.id}>{d.title}</option>)}
              </select>
            </div>
          </div>
          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <label className="block text-xs font-medium text-slate-700">Reporting Manager</label>
              <select value={form.reportingManagerId} onChange={(e) => setForm({ ...form, reportingManagerId: e.target.value })} className="mt-1 w-full rounded-md border border-slate-300 px-3 py-2 text-sm">
                <option value="">None</option>
                {managers.map((m) => <option key={m.id} value={m.id}>{m.fullName}</option>)}
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700">Joining Date *</label>
              <input type="date" required value={form.joiningDate} onChange={(e) => setForm({ ...form, joiningDate: e.target.value })} className="mt-1 w-full rounded-md border border-slate-300 px-3 py-2 text-sm" />
            </div>
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <button type="button" onClick={() => setCreateOpen(false)} className="rounded-md border border-slate-300 px-4 py-2 text-sm">Cancel</button>
            <button type="submit" className="rounded-md bg-blue-700 px-4 py-2 text-sm font-medium text-white hover:bg-blue-800">Start Onboarding</button>
          </div>
        </form>
      </Modal>

      <Modal open={!!taskModalRecord} title="Add Checklist Task" onClose={() => setTaskModalRecord(null)}>
        <form onSubmit={handleAddTask} className="space-y-3">
          <div>
            <label className="block text-xs font-medium text-slate-700">Task Title *</label>
            <input required value={taskForm.taskTitle} onChange={(e) => setTaskForm({ ...taskForm, taskTitle: e.target.value })} placeholder="Assign Safety Helmet & PPE Kit" className="mt-1 w-full rounded-md border border-slate-300 px-3 py-2 text-sm" />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-700">Category *</label>
            <select value={taskForm.category} onChange={(e) => setTaskForm({ ...taskForm, category: e.target.value })} className="mt-1 w-full rounded-md border border-slate-300 px-3 py-2 text-sm">
              <option value="DOCUMENTATION">DOCUMENTATION</option>
              <option value="IT_ACCESS">IT ACCESS</option>
              <option value="ASSET_ALLOCATION">ASSET ALLOCATION</option>
              <option value="SAFETY_INDUCTION">SAFETY INDUCTION</option>
            </select>
          </div>
          <label className="flex items-center gap-2 text-xs text-slate-700">
            <input type="checkbox" checked={taskForm.mandatory} onChange={(e) => setTaskForm({ ...taskForm, mandatory: e.target.checked })} />
            Mandatory before activation
          </label>
          <div className="flex justify-end gap-2 pt-2">
            <button type="button" onClick={() => setTaskModalRecord(null)} className="rounded-md border border-slate-300 px-4 py-2 text-sm">Cancel</button>
            <button type="submit" className="rounded-md bg-blue-700 px-4 py-2 text-sm font-medium text-white hover:bg-blue-800">Add Task</button>
          </div>
        </form>
      </Modal>

      <Modal open={!!completeTarget} title="Complete Onboarding & Activate Account" onClose={() => setCompleteTarget(null)}>
        <form onSubmit={handleCompleteOnboarding} className="space-y-3">
          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <label className="block text-xs font-medium text-slate-700">First Name *</label>
              <input required value={completeForm.firstName} onChange={(e) => setCompleteForm({ ...completeForm, firstName: e.target.value })} className="mt-1 w-full rounded-md border border-slate-300 px-3 py-2 text-sm" />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700">Last Name *</label>
              <input required value={completeForm.lastName} onChange={(e) => setCompleteForm({ ...completeForm, lastName: e.target.value })} className="mt-1 w-full rounded-md border border-slate-300 px-3 py-2 text-sm" />
            </div>
          </div>
          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <label className="block text-xs font-medium text-slate-700">Phone</label>
              <input value={completeForm.phone} onChange={(e) => setCompleteForm({ ...completeForm, phone: e.target.value })} className="mt-1 w-full rounded-md border border-slate-300 px-3 py-2 text-sm" />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700">Employment Type</label>
              <select value={completeForm.employmentType} onChange={(e) => setCompleteForm({ ...completeForm, employmentType: e.target.value })} className="mt-1 w-full rounded-md border border-slate-300 px-3 py-2 text-sm">
                <option value="FULL_TIME">FULL TIME</option>
                <option value="PROBATION">PROBATION</option>
                <option value="CONTRACT">CONTRACT</option>
              </select>
            </div>
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-700">Initial Login Password (min 8 chars, mixed case + digit) *</label>
            <input type="password" required value={completeForm.initialPassword} onChange={(e) => setCompleteForm({ ...completeForm, initialPassword: e.target.value })} className="mt-1 w-full rounded-md border border-slate-300 px-3 py-2 text-sm" />
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <button type="button" onClick={() => setCompleteTarget(null)} className="rounded-md border border-slate-300 px-4 py-2 text-sm">Cancel</button>
            <button type="submit" className="rounded-md bg-blue-700 px-4 py-2 text-sm font-medium text-white hover:bg-blue-800">Activate Employee</button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
