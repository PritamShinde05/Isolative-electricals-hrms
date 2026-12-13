import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Plus, Search, Upload } from 'lucide-react';
import { apiClient, extractApiError } from '../../services/api';
import { useAuth } from '../../context/AuthContext';
import { useToast } from '../../context/ToastContext';
import { EmptyState, Modal, PageHeader, StatusLabel } from '../../components/ui/DataPrimitives';
import type { ApiEnvelope, Department, Designation, EmployeeSummary, PageResult } from '../../types/hrms';

export function EmployeesPage() {
  const { hasRole } = useAuth();
  const { notify } = useToast();
  const canManage = hasRole('SUPER_ADMIN', 'HR_MANAGER');

  const [employees, setEmployees] = useState<EmployeeSummary[]>([]);
  const [departments, setDepartments] = useState<Department[]>([]);
  const [designations, setDesignations] = useState<Designation[]>([]);
  const [loading, setLoading] = useState(true);
  const [q, setQ] = useState('');
  const [departmentId, setDepartmentId] = useState('');
  const [status, setStatus] = useState('');
  const [page, setPage] = useState(0);
  const [totalPages, setTotalPages] = useState(1);

  const [addOpen, setAddOpen] = useState(false);
  const [importOpen, setImportOpen] = useState(false);
  const [csvFile, setCsvFile] = useState<File | null>(null);

  const [form, setForm] = useState({
    firstName: '',
    lastName: '',
    email: '',
    phone: '',
    joiningDate: new Date().toISOString().slice(0, 10),
    departmentId: '',
    designationId: '',
    reportingManagerId: '',
    employmentType: 'FULL_TIME',
    workLocation: '',
    createUserAccount: true,
    username: '',
    initialPassword: '',
    roleCode: 'EMPLOYEE',
  });

  const loadData = async () => {
    setLoading(true);
    try {
      const params: Record<string, any> = { page, size: 15 };
      if (q.trim()) params.q = q.trim();
      if (departmentId) params.departmentId = departmentId;
      if (status) params.status = status;

      const [empRes, deptRes, desigRes] = await Promise.all([
        apiClient.get<ApiEnvelope<PageResult<EmployeeSummary>>>('/employees', { params }),
        apiClient.get<ApiEnvelope<Department[]>>('/departments').catch(() => ({ data: { data: [] } })),
        apiClient.get<ApiEnvelope<Designation[]>>('/designations').catch(() => ({ data: { data: [] } })),
      ]);
      setEmployees(empRes.data.data.content);
      setTotalPages(Math.max(1, empRes.data.data.totalPages));
      setDepartments(deptRes.data.data || []);
      setDesignations(desigRes.data.data || []);
    } catch (err) {
      notify(extractApiError(err), 'error');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, [page, departmentId, status]);

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await apiClient.post('/employees', {
        ...form,
        departmentId: form.departmentId ? Number(form.departmentId) : null,
        designationId: form.designationId ? Number(form.designationId) : null,
        reportingManagerId: form.reportingManagerId ? Number(form.reportingManagerId) : null,
      });
      notify('Employee record created successfully.', 'success');
      setAddOpen(false);
      loadData();
    } catch (err) {
      notify(extractApiError(err), 'error');
    }
  };

  const handleImport = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!csvFile) return;
    const fd = new FormData();
    fd.append('file', csvFile);
    try {
      const res = await apiClient.post<ApiEnvelope<{ totalRows: number; importedCount: number; errors: string[] }>>(
        '/employees/import',
        fd,
        { headers: { 'Content-Type': 'multipart/form-data' } }
      );
      notify(`Imported ${res.data.data.importedCount} of ${res.data.data.totalRows} rows.`, 'success');
      setImportOpen(false);
      loadData();
    } catch (err) {
      notify(extractApiError(err), 'error');
    }
  };

  return (
    <div className="space-y-5">
      <PageHeader
        title="Employee Directory"
        subtitle="Search, filter, and manage Isolative Electrical Pvt. Ltd. personnel records."
        actions={
          canManage ? (
            <>
              <button
                type="button"
                onClick={() => setImportOpen(true)}
                className="inline-flex items-center gap-1.5 rounded-md border border-slate-300 bg-white px-3.5 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50"
              >
                <Upload className="h-4 w-4" />
                <span>Import CSV</span>
              </button>
              <button
                type="button"
                onClick={() => setAddOpen(true)}
                className="inline-flex items-center gap-1.5 rounded-md bg-blue-700 px-3.5 py-2 text-xs font-medium text-white hover:bg-blue-800"
              >
                <Plus className="h-4 w-4" />
                <span>Add Employee</span>
              </button>
            </>
          ) : undefined
        }
      />

      <div className="flex flex-wrap items-center gap-3 rounded-lg border border-slate-200 bg-white p-4">
        <div className="relative flex-1 min-w-[220px]">
          <Search className="absolute left-3 top-2.5 h-4 w-4 text-slate-400" />
          <input
            type="text"
            placeholder="Search by name, employee code, or email..."
            value={q}
            onChange={(e) => setQ(e.target.value)}
            onKeyDown={(e) => e.key === 'Enter' && loadData()}
            className="w-full rounded-md border border-slate-300 pl-9 pr-3 py-1.5 text-sm focus:border-blue-700 focus:outline-none"
          />
        </div>
        <select
          value={departmentId}
          onChange={(e) => { setDepartmentId(e.target.value); setPage(0); }}
          className="rounded-md border border-slate-300 px-3 py-1.5 text-sm"
        >
          <option value="">All Departments</option>
          {departments.map((d) => (
            <option key={d.id} value={d.id}>{d.name}</option>
          ))}
        </select>
        <select
          value={status}
          onChange={(e) => { setStatus(e.target.value); setPage(0); }}
          className="rounded-md border border-slate-300 px-3 py-1.5 text-sm"
        >
          <option value="">All Statuses</option>
          <option value="ACTIVE">Active</option>
          <option value="INACTIVE">Inactive</option>
          <option value="PROBATION">Probation</option>
        </select>
        <button
          type="button"
          onClick={() => { setPage(0); loadData(); }}
          className="rounded-md border border-slate-300 bg-slate-50 px-3.5 py-1.5 text-sm font-medium text-slate-700 hover:bg-slate-100"
        >
          Search
        </button>
      </div>

      {loading ? (
        <div className="h-48 animate-pulse rounded-lg border border-slate-200 bg-white" />
      ) : employees.length === 0 ? (
        <EmptyState
          title="No employee records found"
          description="Add your first employee or import a validated CSV roster to populate the directory."
          actionLabel={canManage ? 'Add First Employee' : undefined}
          onAction={canManage ? () => setAddOpen(true) : undefined}
        />
      ) : (
        <div className="overflow-hidden rounded-lg border border-slate-200 bg-white">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-slate-200 bg-slate-50 text-xs font-medium text-slate-600">
                <tr>
                  <th className="px-4 py-3">Employee ID</th>
                  <th className="px-4 py-3">Full Name</th>
                  <th className="px-4 py-3">Department</th>
                  <th className="px-4 py-3">Designation</th>
                  <th className="px-4 py-3">Joining Date</th>
                  <th className="px-4 py-3">Status</th>
                  <th className="px-4 py-3 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {employees.map((e) => (
                  <tr key={e.id} className="hover:bg-slate-50">
                    <td className="px-4 py-3 font-mono text-xs font-medium text-slate-900 tabular-nums">{e.employeeCode}</td>
                    <td className="px-4 py-3">
                      <div className="font-medium text-slate-900">{e.fullName}</div>
                      <div className="text-xs text-slate-500">{e.email}</div>
                    </td>
                    <td className="px-4 py-3 text-slate-700">{e.departmentName || '—'}</td>
                    <td className="px-4 py-3 text-slate-700">{e.designationTitle || '—'}</td>
                    <td className="px-4 py-3 font-mono text-xs text-slate-600 tabular-nums">{e.joiningDate}</td>
                    <td className="px-4 py-3"><StatusLabel status={e.employmentStatus} /></td>
                    <td className="px-4 py-3 text-right">
                      <Link to={`/employees/${e.id}`} className="text-xs font-medium text-blue-700 hover:underline">
                        View Profile
                      </Link>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <div className="flex items-center justify-between border-t border-slate-200 px-4 py-3 text-xs text-slate-600">
            <span>Page {page + 1} of {totalPages}</span>
            <div className="flex gap-2">
              <button
                type="button"
                disabled={page === 0}
                onClick={() => setPage((p) => Math.max(0, p - 1))}
                className="rounded border border-slate-300 px-2.5 py-1 disabled:opacity-40"
              >
                Previous
              </button>
              <button
                type="button"
                disabled={page + 1 >= totalPages}
                onClick={() => setPage((p) => p + 1)}
                className="rounded border border-slate-300 px-2.5 py-1 disabled:opacity-40"
              >
                Next
              </button>
            </div>
          </div>
        </div>
      )}

      <Modal open={addOpen} title="Add New Employee" onClose={() => setAddOpen(false)} maxWidth="max-w-2xl">
        <form onSubmit={handleCreate} className="grid gap-4 sm:grid-cols-2">
          <div>
            <label className="block text-xs font-medium text-slate-700">First Name</label>
            <input required value={form.firstName} onChange={(e) => setForm({ ...form, firstName: e.target.value })} className="mt-1 w-full rounded-md border border-slate-300 px-3 py-1.5 text-sm" />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-700">Last Name</label>
            <input required value={form.lastName} onChange={(e) => setForm({ ...form, lastName: e.target.value })} className="mt-1 w-full rounded-md border border-slate-300 px-3 py-1.5 text-sm" />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-700">Work Email</label>
            <input type="email" required value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} className="mt-1 w-full rounded-md border border-slate-300 px-3 py-1.5 text-sm" />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-700">Phone</label>
            <input value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} className="mt-1 w-full rounded-md border border-slate-300 px-3 py-1.5 text-sm" />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-700">Joining Date</label>
            <input type="date" required value={form.joiningDate} onChange={(e) => setForm({ ...form, joiningDate: e.target.value })} className="mt-1 w-full rounded-md border border-slate-300 px-3 py-1.5 text-sm" />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-700">Employment Type</label>
            <select value={form.employmentType} onChange={(e) => setForm({ ...form, employmentType: e.target.value })} className="mt-1 w-full rounded-md border border-slate-300 px-3 py-1.5 text-sm">
              <option value="FULL_TIME">Full Time</option>
              <option value="CONTRACT">Contract</option>
              <option value="INTERN">Intern</option>
            </select>
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-700">Department</label>
            <select value={form.departmentId} onChange={(e) => setForm({ ...form, departmentId: e.target.value })} className="mt-1 w-full rounded-md border border-slate-300 px-3 py-1.5 text-sm">
              <option value="">Select department</option>
              {departments.map((d) => <option key={d.id} value={d.id}>{d.name}</option>)}
            </select>
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-700">Designation</label>
            <select value={form.designationId} onChange={(e) => setForm({ ...form, designationId: e.target.value })} className="mt-1 w-full rounded-md border border-slate-300 px-3 py-1.5 text-sm">
              <option value="">Select designation</option>
              {designations.map((d) => <option key={d.id} value={d.id}>{d.title}</option>)}
            </select>
          </div>
          <div className="sm:col-span-2 border-t border-slate-200 pt-3">
            <label className="flex items-center gap-2 text-xs font-medium text-slate-800">
              <input type="checkbox" checked={form.createUserAccount} onChange={(e) => setForm({ ...form, createUserAccount: e.target.checked })} />
              <span>Provision HRMS Login Account Automatically</span>
            </label>
          </div>
          {form.createUserAccount && (
            <>
              <div>
                <label className="block text-xs font-medium text-slate-700">Username (optional)</label>
                <input value={form.username} onChange={(e) => setForm({ ...form, username: e.target.value })} className="mt-1 w-full rounded-md border border-slate-300 px-3 py-1.5 text-sm" placeholder="Defaults to email" />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700">Initial Password</label>
                <input type="password" required={form.createUserAccount} value={form.initialPassword} onChange={(e) => setForm({ ...form, initialPassword: e.target.value })} className="mt-1 w-full rounded-md border border-slate-300 px-3 py-1.5 text-sm" />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700">Account Role</label>
                <select value={form.roleCode} onChange={(e) => setForm({ ...form, roleCode: e.target.value })} className="mt-1 w-full rounded-md border border-slate-300 px-3 py-1.5 text-sm">
                  <option value="EMPLOYEE">Employee</option>
                  <option value="DEPARTMENT_MANAGER">Department Manager</option>
                  <option value="HR_MANAGER">HR Manager</option>
                  <option value="FINANCE_OFFICER">Finance Officer</option>
                  <option value="RECRUITER">Recruiter</option>
                </select>
              </div>
            </>
          )}
          <div className="sm:col-span-2 flex justify-end gap-2 pt-2">
            <button type="button" onClick={() => setAddOpen(false)} className="rounded-md border border-slate-300 px-4 py-2 text-sm">Cancel</button>
            <button type="submit" className="rounded-md bg-blue-700 px-4 py-2 text-sm font-medium text-white hover:bg-blue-800">Create Employee</button>
          </div>
        </form>
      </Modal>

      <Modal open={importOpen} title="Import Employees via CSV" onClose={() => setImportOpen(false)}>
        <form onSubmit={handleImport} className="space-y-4">
          <p className="text-xs text-slate-600">
            Required CSV columns: <code className="font-mono">firstName,lastName,email,joiningDate</code>. Optional: <code className="font-mono">phone,departmentCode,employmentType</code>.
          </p>
          <input type="file" accept=".csv" required onChange={(e) => setCsvFile(e.target.files?.[0] || null)} className="block w-full text-sm" />
          <div className="flex justify-end gap-2">
            <button type="button" onClick={() => setImportOpen(false)} className="rounded-md border border-slate-300 px-4 py-2 text-sm">Cancel</button>
            <button type="submit" className="rounded-md bg-blue-700 px-4 py-2 text-sm font-medium text-white">Upload &amp; Import</button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
