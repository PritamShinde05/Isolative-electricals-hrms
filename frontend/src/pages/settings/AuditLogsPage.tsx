import React, { useEffect, useState } from 'react';
import { useToast } from '../../context/ToastContext';
import { apiClient, extractApiError } from '../../services/api';
import { EmptyState, formatDateTime, PageHeader } from '../../components/ui/DataPrimitives';
import type { ApiEnvelope, PageResult } from '../../types/hrms';

interface AuditLogRow {
  id: number;
  actorUserId: number | null;
  actorUsername: string;
  action: string;
  entityType: string;
  entityId: string | null;
  details: string | null;
  createdAt: string;
}

export function AuditLogsPage() {
  const { notify } = useToast();
  const [logs, setLogs] = useState<AuditLogRow[]>([]);
  const [q, setQ] = useState('');
  const [entityType, setEntityType] = useState('');
  const [page, setPage] = useState(0);
  const [totalPages, setTotalPages] = useState(0);
  const [loading, setLoading] = useState(true);

  const loadLogs = async () => {
    setLoading(true);
    try {
      const res = await apiClient.get<ApiEnvelope<PageResult<AuditLogRow>>>('/audit-logs', {
        params: { q: q || undefined, entityType: entityType || undefined, page, size: 25 },
      });
      setLogs(res.data.data.content || []);
      setTotalPages(res.data.data.totalPages || 0);
    } catch (err) {
      notify(extractApiError(err), 'error');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadLogs();
  }, [q, entityType, page]);

  return (
    <div className="space-y-6">
      <PageHeader
        title="Security & Compliance Audit Logs"
        subtitle="Immutable chronological trail of administrative, payroll, employee lifecycle, and access-control events"
      />

      <div className="flex flex-wrap gap-3">
        <input
          type="search"
          value={q}
          onChange={(e) => { setPage(0); setQ(e.target.value); }}
          placeholder="Search actor, action, or details..."
          className="w-full max-w-sm rounded-md border border-slate-300 bg-white px-3 py-2 text-sm"
        />
        <select
          value={entityType}
          onChange={(e) => { setPage(0); setEntityType(e.target.value); }}
          className="rounded-md border border-slate-300 bg-white px-3 py-2 text-sm"
        >
          <option value="">All Entities</option>
          <option value="SYSTEM">SYSTEM</option>
          <option value="USER">USER</option>
          <option value="EMPLOYEE">EMPLOYEE</option>
          <option value="PAYROLL_RUN">PAYROLL RUN</option>
          <option value="LEAVE_REQUEST">LEAVE REQUEST</option>
          <option value="DOCUMENT">DOCUMENT</option>
          <option value="BIOMETRIC_DEVICE">BIOMETRIC DEVICE</option>
          <option value="SYSTEM_SETTING">SYSTEM SETTING</option>
        </select>
      </div>

      {loading ? (
        <div className="h-48 animate-pulse rounded-lg border border-slate-200 bg-white" />
      ) : logs.length === 0 ? (
        <EmptyState title="No audit events matched" description="System actions and security operations are logged automatically." />
      ) : (
        <div className="space-y-4">
          <div className="overflow-x-auto rounded-lg border border-slate-200 bg-white">
            <table className="w-full text-left text-xs">
              <thead className="border-b border-slate-200 bg-slate-50 font-semibold text-slate-600">
                <tr>
                  <th className="px-4 py-3">Timestamp</th>
                  <th className="px-4 py-3">Actor</th>
                  <th className="px-4 py-3">Action</th>
                  <th className="px-4 py-3">Entity</th>
                  <th className="px-4 py-3">Details</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {logs.map((l) => (
                  <tr key={l.id}>
                    <td className="px-4 py-2.5 font-mono text-slate-600 whitespace-nowrap">{formatDateTime(l.createdAt)}</td>
                    <td className="px-4 py-2.5 font-mono font-medium text-slate-900">{l.actorUsername}</td>
                    <td className="px-4 py-2.5 font-mono text-blue-700">{l.action}</td>
                    <td className="px-4 py-2.5 font-mono text-slate-600">{l.entityType}{l.entityId ? ` #${l.entityId}` : ''}</td>
                    <td className="px-4 py-2.5 text-slate-700">{l.details || '—'}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {totalPages > 1 && (
            <div className="flex items-center justify-between text-xs text-slate-600">
              <span>Page {page + 1} of {totalPages}</span>
              <div className="flex gap-2">
                <button type="button" disabled={page === 0} onClick={() => setPage(page - 1)} className="rounded border border-slate-300 bg-white px-3 py-1 disabled:opacity-50">Previous</button>
                <button type="button" disabled={page + 1 >= totalPages} onClick={() => setPage(page + 1)} className="rounded border border-slate-300 bg-white px-3 py-1 disabled:opacity-50">Next</button>
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
