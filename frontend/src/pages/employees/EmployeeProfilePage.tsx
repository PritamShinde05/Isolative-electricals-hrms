import React, { useEffect, useState } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { apiClient, extractApiError } from '../../services/api';
import { useAuth } from '../../context/AuthContext';
import { useToast } from '../../context/ToastContext';
import { ConfirmDialog, Modal, PageHeader, StatusLabel } from '../../components/ui/DataPrimitives';
import type { ApiEnvelope, Department, Designation, EmployeeDetail } from '../../types/hrms';

export function EmployeeProfilePage() {
  const { id } = useParams();
  const navigate = useNavigate();
  const { hasRole } = useAuth();
  const { notify } = useToast();
  const canEdit = hasRole('SUPER_ADMIN', 'HR_MANAGER');

  const [emp, setEmp] = useState<EmployeeDetail | null>(null);
  const [departments, setDepartments] = useState<Department[]>([]);
  const [designations, setDesignations] = useState<Designation[]>([]);
  const [promoteOpen, setPromoteOpen] = useState(false);
  const [deactivateOpen, setDeactivateOpen] = useState(false);
  const [promoForm, setPromoForm] = useState({
    departmentId: '',
    designationId: '',
    effectiveDate: new Date().toISOString().slice(0, 10),
    remarks: '',
  });

  const load = async () => {
    try {
      const [eRes, dRes, dgRes] = await Promise.all([
        apiClient.get<ApiEnvelope<EmployeeDetail>>(`/employees/${id}`),
        apiClient.get<ApiEnvelope<Department[]>>('/departments').catch(() => ({ data: { data: [] } })),
        apiClient.get<ApiEnvelope<Designation[]>>('/designations').catch(() => ({ data: { data: [] } })),
      ]);
      setEmp(eRes.data.data);
      setDepartments(dRes.data.data || []);
      setDesignations(dgRes.data.data || []);
    } catch (err) {
      notify(extractApiError(err), 'error');
    }
  };

  useEffect(() => {
    load();
  }, [id]);

  const handlePromote = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await apiClient.post(`/employees/${id}/promote-transfer`, {
        departmentId: promoForm.departmentId ? Number(promoForm.departmentId) : null,
        designationId: promoForm.designationId ? Number(promoForm.designationId) : null,
        reportingManagerId: null,
        effectiveDate: promoForm.effectiveDate,
        remarks: promoForm.remarks,
      });
      notify('Employee lifecycle updated.', 'success');
      setPromoteOpen(false);
      load();
    } catch (err) {
      notify(extractApiError(err), 'error');
    }
  };

  const handleDeactivate = async () => {
    try {
      await apiClient.delete(`/employees/${id}?reason=Deactivated+by+HR`);
      notify('Employee soft-deactivated.', 'success');
      setDeactivateOpen(false);
      navigate('/employees');
    } catch (err) {
      notify(extractApiError(err), 'error');
    }
  };

  if (!emp) {
    return <div className="h-48 animate-pulse rounded-lg border border-slate-200 bg-white" />;
  }

  return (
    <div className="space-y-6">
      <PageHeader
        title={emp.fullName}
        subtitle={`${emp.employeeCode} · ${emp.departmentName || 'Unassigned Department'} · ${emp.designationTitle || 'No Designation'}`}
        actions={
          canEdit ? (
            <>
              <button
                type="button"
                onClick={() => setPromoteOpen(true)}
                className="rounded-md border border-slate-300 bg-white px-3.5 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50"
              >
                Promote / Transfer
              </button>
              {emp.active && (
                <button
                  type="button"
                  onClick={() => setDeactivateOpen(true)}
                  className="rounded-md bg-red-600 px-3.5 py-2 text-xs font-medium text-white hover:bg-red-700"
                >
                  Deactivate
                </button>
              )}
            </>
          ) : undefined
        }
      />

      <div className="grid gap-6 lg:grid-cols-2">
        <div className="rounded-lg border border-slate-200 bg-white p-5">
          <h2 className="text-sm font-semibold text-slate-900">Employment &amp; Contact Overview</h2>
          <dl className="mt-4 grid grid-cols-2 gap-y-3 text-sm">
            <dt className="text-slate-500">Status</dt>
            <dd><StatusLabel status={emp.employmentStatus} /></dd>
            <dt className="text-slate-500">Email</dt>
            <dd>{emp.email}</dd>
            <dt className="text-slate-500">Phone</dt>
            <dd>{emp.phone || '—'}</dd>
            <dt className="text-slate-500">Joining Date</dt>
            <dd className="font-mono tabular-nums">{emp.joiningDate}</dd>
            <dt className="text-slate-500">Reporting Manager</dt>
            <dd>{emp.reportingManagerName || '—'}</dd>
            <dt className="text-slate-500">Employment Type</dt>
            <dd>{emp.employmentType}</dd>
          </dl>
        </div>

        <div className="rounded-lg border border-slate-200 bg-white p-5">
          <h2 className="text-sm font-semibold text-slate-900">Banking &amp; Statutory Identifiers</h2>
          <dl className="mt-4 grid grid-cols-2 gap-y-3 text-sm">
            <dt className="text-slate-500">Bank Name</dt>
            <dd>{emp.bankName || '—'}</dd>
            <dt className="text-slate-500">Account Number</dt>
            <dd className="font-mono tabular-nums">{emp.bankAccountNumber || '—'}</dd>
            <dt className="text-slate-500">IFSC</dt>
            <dd className="font-mono">{emp.ifscCode || '—'}</dd>
            <dt className="text-slate-500">PAN</dt>
            <dd className="font-mono">{emp.panNumber || '—'}</dd>
            <dt className="text-slate-500">UAN (PF)</dt>
            <dd className="font-mono">{emp.uanNumber || '—'}</dd>
          </dl>
        </div>
      </div>

      <div className="rounded-lg border border-slate-200 bg-white p-5">
        <h2 className="text-sm font-semibold text-slate-900">Lifecycle History</h2>
        {emp.lifecycleHistory.length === 0 ? (
          <p className="mt-3 text-xs text-slate-500">No lifecycle events recorded.</p>
        ) : (
          <div className="mt-3 divide-y divide-slate-100 text-sm">
            {emp.lifecycleHistory.map((h) => (
              <div key={h.id} className="flex flex-wrap items-center justify-between gap-2 py-2.5">
                <div>
                  <span className="font-medium text-slate-900">{h.eventType.replaceAll('_', ' ')}</span>
                  <span className="ml-2 text-xs text-slate-600">
                    {h.previousValue ? `${h.previousValue} -> ` : ''}{h.newValue}
                  </span>
                  {h.remarks && <div className="text-xs text-slate-500">{h.remarks}</div>}
                </div>
                <div className="font-mono text-xs text-slate-500 tabular-nums">
                  {h.effectiveDate} · {h.recordedBy}
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      <Modal open={promoteOpen} title="Promote or Transfer Employee" onClose={() => setPromoteOpen(false)}>
        <form onSubmit={handlePromote} className="space-y-4">
          <div>
            <label className="block text-xs font-medium text-slate-700">New Department (optional)</label>
            <select value={promoForm.departmentId} onChange={(e) => setPromoForm({ ...promoForm, departmentId: e.target.value })} className="mt-1 w-full rounded-md border border-slate-300 px-3 py-1.5 text-sm">
              <option value="">Keep current</option>
              {departments.map((d) => <option key={d.id} value={d.id}>{d.name}</option>)}
            </select>
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-700">New Designation (optional)</label>
            <select value={promoForm.designationId} onChange={(e) => setPromoForm({ ...promoForm, designationId: e.target.value })} className="mt-1 w-full rounded-md border border-slate-300 px-3 py-1.5 text-sm">
              <option value="">Keep current</option>
              {designations.map((d) => <option key={d.id} value={d.id}>{d.title}</option>)}
            </select>
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-700">Effective Date</label>
            <input type="date" required value={promoForm.effectiveDate} onChange={(e) => setPromoForm({ ...promoForm, effectiveDate: e.target.value })} className="mt-1 w-full rounded-md border border-slate-300 px-3 py-1.5 text-sm" />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-700">Remarks</label>
            <input required value={promoForm.remarks} onChange={(e) => setPromoForm({ ...promoForm, remarks: e.target.value })} className="mt-1 w-full rounded-md border border-slate-300 px-3 py-1.5 text-sm" />
          </div>
          <div className="flex justify-end gap-2">
            <button type="button" onClick={() => setPromoteOpen(false)} className="rounded-md border border-slate-300 px-4 py-2 text-sm">Cancel</button>
            <button type="submit" className="rounded-md bg-blue-700 px-4 py-2 text-sm font-medium text-white">Apply Change</button>
          </div>
        </form>
      </Modal>

      <ConfirmDialog
        open={deactivateOpen}
        title="Deactivate Employee Record"
        message={`Soft-deactivate ${emp.fullName} (${emp.employeeCode})? Historical payroll and attendance records will remain preserved while login access is revoked.`}
        confirmLabel="Deactivate Employee"
        destructive
        onConfirm={handleDeactivate}
        onCancel={() => setDeactivateOpen(false)}
      />
    </div>
  );
}
