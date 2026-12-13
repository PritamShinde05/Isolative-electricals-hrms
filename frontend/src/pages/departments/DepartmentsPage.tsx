import React, { useEffect, useState } from 'react';
import { Plus } from 'lucide-react';
import { apiClient, extractApiError } from '../../services/api';
import { useToast } from '../../context/ToastContext';
import { EmptyState, Modal, PageHeader, StatusLabel } from '../../components/ui/DataPrimitives';
import type { ApiEnvelope, Department, Designation } from '../../types/hrms';

export function DepartmentsPage() {
  const { notify } = useToast();
  const [departments, setDepartments] = useState<Department[]>([]);
  const [designations, setDesignations] = useState<Designation[]>([]);
  const [deptModal, setDeptModal] = useState(false);
  const [desigModal, setDesigModal] = useState(false);

  const [deptForm, setDeptForm] = useState({ code: '', name: '', description: '' });
  const [desigForm, setDesigForm] = useState({ code: '', title: '', levelRank: 1, departmentId: '', description: '' });

  const load = async () => {
    try {
      const [dRes, dgRes] = await Promise.all([
        apiClient.get<ApiEnvelope<Department[]>>('/departments'),
        apiClient.get<ApiEnvelope<Designation[]>>('/designations'),
      ]);
      setDepartments(dRes.data.data);
      setDesignations(dgRes.data.data);
    } catch (err) {
      notify(extractApiError(err), 'error');
    }
  };

  useEffect(() => {
    load();
  }, []);

  const saveDept = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await apiClient.post('/departments', deptForm);
      notify('Department created.', 'success');
      setDeptModal(false);
      setDeptForm({ code: '', name: '', description: '' });
      load();
    } catch (err) {
      notify(extractApiError(err), 'error');
    }
  };

  const saveDesig = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await apiClient.post('/designations', {
        ...desigForm,
        departmentId: desigForm.departmentId ? Number(desigForm.departmentId) : null,
      });
      notify('Designation created.', 'success');
      setDesigModal(false);
      setDesigForm({ code: '', title: '', levelRank: 1, departmentId: '', description: '' });
      load();
    } catch (err) {
      notify(extractApiError(err), 'error');
    }
  };

  const toggleDeptStatus = async (d: Department) => {
    try {
      await apiClient.put(`/departments/${d.id}/status?active=${!d.active}`);
      notify('Department status updated.', 'success');
      load();
    } catch (err) {
      notify(extractApiError(err), 'error');
    }
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="Departments & Designations"
        subtitle="Configure Isolative Electrical Pvt. Ltd. organizational structure and hierarchy levels."
        actions={
          <>
            <button type="button" onClick={() => setDesigModal(true)} className="inline-flex items-center gap-1.5 rounded-md border border-slate-300 bg-white px-3.5 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50">
              <Plus className="h-4 w-4" /><span>Add Designation</span>
            </button>
            <button type="button" onClick={() => setDeptModal(true)} className="inline-flex items-center gap-1.5 rounded-md bg-blue-700 px-3.5 py-2 text-xs font-medium text-white hover:bg-blue-800">
              <Plus className="h-4 w-4" /><span>Add Department</span>
            </button>
          </>
        }
      />

      <div className="grid gap-6 lg:grid-cols-2">
        <div className="rounded-lg border border-slate-200 bg-white p-5">
          <h2 className="mb-3 text-sm font-semibold text-slate-900">Departments</h2>
          {departments.length === 0 ? (
            <EmptyState title="No departments configured" description="Create your first department to organize employees." actionLabel="Create Department" onAction={() => setDeptModal(true)} />
          ) : (
            <table className="w-full text-left text-sm">
              <thead className="border-b border-slate-200 text-xs text-slate-500">
                <tr>
                  <th className="py-2">Code</th>
                  <th className="py-2">Name</th>
                  <th className="py-2 text-right">Headcount</th>
                  <th className="py-2">Status</th>
                  <th className="py-2 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {departments.map((d) => (
                  <tr key={d.id}>
                    <td className="py-2.5 font-mono text-xs">{d.code}</td>
                    <td className="py-2.5 font-medium text-slate-900">{d.name}</td>
                    <td className="py-2.5 text-right font-mono tabular-nums">{d.activeEmployeeCount}</td>
                    <td className="py-2.5"><StatusLabel status={d.active ? 'ACTIVE' : 'INACTIVE'} /></td>
                    <td className="py-2.5 text-right">
                      <button type="button" onClick={() => toggleDeptStatus(d)} className="text-xs font-medium text-blue-700 hover:underline">
                        {d.active ? 'Deactivate' : 'Activate'}
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>

        <div className="rounded-lg border border-slate-200 bg-white p-5">
          <h2 className="mb-3 text-sm font-semibold text-slate-900">Designations</h2>
          {designations.length === 0 ? (
            <EmptyState title="No designations configured" description="Add job titles and reporting levels." actionLabel="Create Designation" onAction={() => setDesigModal(true)} />
          ) : (
            <table className="w-full text-left text-sm">
              <thead className="border-b border-slate-200 text-xs text-slate-500">
                <tr>
                  <th className="py-2">Code</th>
                  <th className="py-2">Title</th>
                  <th className="py-2">Department</th>
                  <th className="py-2 text-right">Level</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {designations.map((dg) => (
                  <tr key={dg.id}>
                    <td className="py-2.5 font-mono text-xs">{dg.code}</td>
                    <td className="py-2.5 font-medium text-slate-900">{dg.title}</td>
                    <td className="py-2.5 text-slate-600">{dg.departmentName || 'All'}</td>
                    <td className="py-2.5 text-right font-mono tabular-nums">L{dg.levelRank}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>
      </div>

      <Modal open={deptModal} title="Create Department" onClose={() => setDeptModal(false)}>
        <form onSubmit={saveDept} className="space-y-4">
          <div>
            <label className="block text-xs font-medium text-slate-700">Department Code</label>
            <input required value={deptForm.code} onChange={(e) => setDeptForm({ ...deptForm, code: e.target.value })} placeholder="e.g., MFG" className="mt-1 w-full rounded-md border border-slate-300 px-3 py-1.5 text-sm font-mono" />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-700">Department Name</label>
            <input required value={deptForm.name} onChange={(e) => setDeptForm({ ...deptForm, name: e.target.value })} placeholder="e.g., Switchgear Manufacturing" className="mt-1 w-full rounded-md border border-slate-300 px-3 py-1.5 text-sm" />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-700">Description</label>
            <textarea value={deptForm.description} onChange={(e) => setDeptForm({ ...deptForm, description: e.target.value })} className="mt-1 w-full rounded-md border border-slate-300 px-3 py-1.5 text-sm" rows={2} />
          </div>
          <div className="flex justify-end gap-2">
            <button type="button" onClick={() => setDeptModal(false)} className="rounded-md border border-slate-300 px-4 py-2 text-sm">Cancel</button>
            <button type="submit" className="rounded-md bg-blue-700 px-4 py-2 text-sm font-medium text-white">Save Department</button>
          </div>
        </form>
      </Modal>

      <Modal open={desigModal} title="Create Designation" onClose={() => setDesigModal(false)}>
        <form onSubmit={saveDesig} className="space-y-4">
          <div>
            <label className="block text-xs font-medium text-slate-700">Code</label>
            <input required value={desigForm.code} onChange={(e) => setDesigForm({ ...desigForm, code: e.target.value })} className="mt-1 w-full rounded-md border border-slate-300 px-3 py-1.5 text-sm font-mono" />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-700">Title</label>
            <input required value={desigForm.title} onChange={(e) => setDesigForm({ ...desigForm, title: e.target.value })} className="mt-1 w-full rounded-md border border-slate-300 px-3 py-1.5 text-sm" />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-medium text-slate-700">Hierarchy Level</label>
              <input type="number" min={1} required value={desigForm.levelRank} onChange={(e) => setDesigForm({ ...desigForm, levelRank: Number(e.target.value) })} className="mt-1 w-full rounded-md border border-slate-300 px-3 py-1.5 text-sm" />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700">Department</label>
              <select value={desigForm.departmentId} onChange={(e) => setDesigForm({ ...desigForm, departmentId: e.target.value })} className="mt-1 w-full rounded-md border border-slate-300 px-3 py-1.5 text-sm">
                <option value="">Company-wide</option>
                {departments.map((d) => <option key={d.id} value={d.id}>{d.name}</option>)}
              </select>
            </div>
          </div>
          <div className="flex justify-end gap-2">
            <button type="button" onClick={() => setDesigModal(false)} className="rounded-md border border-slate-300 px-4 py-2 text-sm">Cancel</button>
            <button type="submit" className="rounded-md bg-blue-700 px-4 py-2 text-sm font-medium text-white">Save Designation</button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
