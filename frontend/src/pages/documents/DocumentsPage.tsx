import React, { useEffect, useState } from 'react';
import { FileDown, Trash2, Upload } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { useToast } from '../../context/ToastContext';
import { apiClient, downloadAuthenticatedBlob, extractApiError } from '../../services/api';
import { ConfirmDialog, EmptyState, formatDateTime, Modal, PageHeader } from '../../components/ui/DataPrimitives';
import type { ApiEnvelope, EmployeeSummary, PageResult } from '../../types/hrms';

interface DocumentCategory {
  id: number;
  code: string;
  name: string;
}

interface DocumentItem {
  id: number;
  categoryId: number;
  categoryName: string;
  employeeId: number | null;
  employeeCode: string | null;
  employeeName: string | null;
  title: string;
  originalFilename: string;
  contentType: string;
  fileSizeBytes: number;
  visibilityScope: string;
  createdAt: string;
}

export function DocumentsPage() {
  const { hasRole } = useAuth();
  const { notify } = useToast();
  const canUpload = hasRole('SUPER_ADMIN', 'HR_MANAGER', 'RECRUITER');
  const canDelete = hasRole('SUPER_ADMIN', 'HR_MANAGER');

  const [categories, setCategories] = useState<DocumentCategory[]>([]);
  const [docs, setDocs] = useState<DocumentItem[]>([]);
  const [employees, setEmployees] = useState<EmployeeSummary[]>([]);
  const [q, setQ] = useState('');
  const [catFilter, setCatFilter] = useState('');
  const [loading, setLoading] = useState(true);

  const [uploadOpen, setUploadOpen] = useState(false);
  const [file, setFile] = useState<File | null>(null);
  const [form, setForm] = useState({ categoryId: '', employeeId: '', title: '', visibilityScope: 'PRIVATE' });
  const [deleteTarget, setDeleteTarget] = useState<DocumentItem | null>(null);

  const loadDocs = async () => {
    setLoading(true);
    try {
      const [catRes, docRes] = await Promise.all([
        apiClient.get<ApiEnvelope<DocumentCategory[]>>('/documents/categories'),
        apiClient.get<ApiEnvelope<DocumentItem[]>>('/documents', {
          params: { q: q || undefined, categoryId: catFilter || undefined },
        }),
      ]);
      setCategories(catRes.data.data || []);
      setDocs(docRes.data.data || []);
      if (canUpload) {
        apiClient
          .get<ApiEnvelope<PageResult<EmployeeSummary>>>('/employees', { params: { activeOnly: true, size: 100 } })
          .then((r) => setEmployees(r.data.data.content || []))
          .catch(() => setEmployees([]));
      }
    } catch (err) {
      notify(extractApiError(err), 'error');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadDocs();
  }, [q, catFilter]);

  const handleUpload = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!file) {
      notify('Select a file to upload.', 'error');
      return;
    }
    const fd = new FormData();
    fd.append('file', file);
    fd.append('categoryId', form.categoryId);
    if (form.employeeId) fd.append('employeeId', form.employeeId);
    fd.append('title', form.title);
    fd.append('visibilityScope', form.visibilityScope);

    try {
      await apiClient.post('/documents/upload', fd, {
        headers: { 'Content-Type': 'multipart/form-data' },
      });
      notify('Document uploaded into private file vault.', 'success');
      setUploadOpen(false);
      setFile(null);
      setForm({ categoryId: '', employeeId: '', title: '', visibilityScope: 'PRIVATE' });
      loadDocs();
    } catch (err) {
      notify(extractApiError(err), 'error');
    }
  };

  const handleDelete = async () => {
    if (!deleteTarget) return;
    try {
      await apiClient.delete(`/documents/${deleteTarget.id}`);
      notify('Document removed.', 'success');
      setDeleteTarget(null);
      loadDocs();
    } catch (err) {
      notify(extractApiError(err), 'error');
    }
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="Secure Document Vault"
        subtitle="Access-controlled storage for offer letters, ID proofs, NDAs, policy manuals, and certificates"
        actions={
          canUpload ? (
            <button
              type="button"
              onClick={() => setUploadOpen(true)}
              className="inline-flex items-center gap-1.5 rounded-md bg-blue-700 px-4 py-2 text-xs font-medium text-white hover:bg-blue-800 whitespace-nowrap"
            >
              <Upload className="h-4 w-4" /> Upload Document
            </button>
          ) : undefined
        }
      />

      <div className="flex flex-wrap gap-3">
        <input
          type="search"
          value={q}
          onChange={(e) => setQ(e.target.value)}
          placeholder="Search title or filename..."
          className="w-full max-w-xs rounded-md border border-slate-300 bg-white px-3 py-2 text-sm"
        />
        <select value={catFilter} onChange={(e) => setCatFilter(e.target.value)} className="rounded-md border border-slate-300 bg-white px-3 py-2 text-sm">
          <option value="">All Categories</option>
          {categories.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
        </select>
      </div>

      {loading ? (
        <div className="h-48 animate-pulse rounded-lg border border-slate-200 bg-white" />
      ) : docs.length === 0 ? (
        <EmptyState
          title="No documents accessible"
          description="Company-wide manuals and your private employee documents will appear here."
          actionLabel={canUpload ? 'Upload Document' : undefined}
          onAction={canUpload ? () => setUploadOpen(true) : undefined}
        />
      ) : (
        <div className="overflow-x-auto rounded-lg border border-slate-200 bg-white">
          <table className="w-full text-left text-sm">
            <thead className="border-b border-slate-200 bg-slate-50 text-xs font-semibold text-slate-600">
              <tr>
                <th className="px-4 py-3">Document Title</th>
                <th className="px-4 py-3">Category</th>
                <th className="px-4 py-3">Employee</th>
                <th className="px-4 py-3">Visibility</th>
                <th className="px-4 py-3">Uploaded</th>
                <th className="px-4 py-3 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {docs.map((d) => (
                <tr key={d.id} className="hover:bg-slate-50">
                  <td className="px-4 py-3">
                    <div className="font-medium text-slate-900">{d.title}</div>
                    <div className="font-mono text-xs text-slate-500">{d.originalFilename} · {Math.max(1, Math.round(d.fileSizeBytes / 1024))} KB</div>
                  </td>
                  <td className="px-4 py-3 text-xs text-slate-700">{d.categoryName}</td>
                  <td className="px-4 py-3 text-xs text-slate-700">{d.employeeName ? `${d.employeeName} (${d.employeeCode})` : 'Company-Wide'}</td>
                  <td className="px-4 py-3 font-mono text-xs">{d.visibilityScope}</td>
                  <td className="px-4 py-3 text-xs text-slate-600">{formatDateTime(d.createdAt)}</td>
                  <td className="px-4 py-3 text-right">
                    <div className="inline-flex gap-2">
                      <button
                        type="button"
                        onClick={() => downloadAuthenticatedBlob(`/documents/${d.id}/download`, d.originalFilename)}
                        className="inline-flex items-center gap-1 rounded border border-slate-300 px-2.5 py-1 text-xs font-medium text-blue-700 hover:bg-slate-50"
                      >
                        <FileDown className="h-3.5 w-3.5" /> Download
                      </button>
                      {canDelete && (
                        <button
                          type="button"
                          onClick={() => setDeleteTarget(d)}
                          className="inline-flex items-center gap-1 rounded border border-red-200 px-2.5 py-1 text-xs font-medium text-red-700 hover:bg-red-50"
                        >
                          <Trash2 className="h-3.5 w-3.5" /> Remove
                        </button>
                      )}
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      <Modal open={uploadOpen} title="Upload Document to Private Vault" onClose={() => setUploadOpen(false)}>
        <form onSubmit={handleUpload} className="space-y-3">
          <div>
            <label className="block text-xs font-medium text-slate-700">Document Title *</label>
            <input required value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} placeholder="Offer Letter - Rajesh Sharma" className="mt-1 w-full rounded-md border border-slate-300 px-3 py-2 text-sm" />
          </div>
          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <label className="block text-xs font-medium text-slate-700">Category *</label>
              <select required value={form.categoryId} onChange={(e) => setForm({ ...form, categoryId: e.target.value })} className="mt-1 w-full rounded-md border border-slate-300 px-3 py-2 text-sm">
                <option value="">Select category</option>
                {categories.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700">Visibility Scope *</label>
              <select value={form.visibilityScope} onChange={(e) => setForm({ ...form, visibilityScope: e.target.value })} className="mt-1 w-full rounded-md border border-slate-300 px-3 py-2 text-sm">
                <option value="PRIVATE">PRIVATE (Employee + HR)</option>
                <option value="COMPANY_WIDE">COMPANY WIDE</option>
                <option value="HR_ONLY">HR ONLY</option>
              </select>
            </div>
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-700">Linked Employee (Optional for Company-Wide)</label>
            <select value={form.employeeId} onChange={(e) => setForm({ ...form, employeeId: e.target.value })} className="mt-1 w-full rounded-md border border-slate-300 px-3 py-2 text-sm">
              <option value="">None / General</option>
              {employees.map((e) => <option key={e.id} value={e.id}>{e.employeeCode} · {e.fullName}</option>)}
            </select>
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-700">Select File (PDF, DOCX, PNG, JPG) *</label>
            <input type="file" required onChange={(e) => setFile(e.target.files?.[0] || null)} className="mt-1 w-full text-xs" />
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <button type="button" onClick={() => setUploadOpen(false)} className="rounded-md border border-slate-300 px-4 py-2 text-sm">Cancel</button>
            <button type="submit" className="rounded-md bg-blue-700 px-4 py-2 text-sm font-medium text-white hover:bg-blue-800">Upload</button>
          </div>
        </form>
      </Modal>

      <ConfirmDialog
        open={!!deleteTarget}
        title="Remove Document?"
        message={`Soft-delete "${deleteTarget?.title || ''}"? It will no longer appear for employees or downloads.`}
        confirmLabel="Remove Document"
        destructive
        onCancel={() => setDeleteTarget(null)}
        onConfirm={handleDelete}
      />
    </div>
  );
}
