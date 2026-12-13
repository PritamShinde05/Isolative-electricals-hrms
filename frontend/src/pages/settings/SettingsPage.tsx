import React, { useEffect, useState } from 'react';
import { Edit2, Plus } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { useToast } from '../../context/ToastContext';
import { apiClient, extractApiError } from '../../services/api';
import { EmptyState, Modal, PageHeader } from '../../components/ui/DataPrimitives';
import type { ApiEnvelope } from '../../types/hrms';

interface SystemSettingItem {
  id: number;
  settingKey: string;
  settingValue: string;
  category: string;
  description: string | null;
  updatedBy: string | null;
}

export function SettingsPage() {
  const { hasRole } = useAuth();
  const { notify } = useToast();
  const isSuperAdmin = hasRole('SUPER_ADMIN');

  const [settings, setSettings] = useState<SystemSettingItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [modalOpen, setModalOpen] = useState(false);
  const [form, setForm] = useState({ settingKey: '', settingValue: '', category: 'COMPANY', description: '' });

  const loadSettings = async () => {
    setLoading(true);
    try {
      const res = await apiClient.get<ApiEnvelope<SystemSettingItem[]>>('/settings');
      setSettings(res.data.data || []);
    } catch (err) {
      notify(extractApiError(err), 'error');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadSettings();
  }, []);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await apiClient.put('/settings', form);
      notify('System setting saved.', 'success');
      setModalOpen(false);
      loadSettings();
    } catch (err) {
      notify(extractApiError(err), 'error');
    }
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="System Configuration Settings"
        subtitle="Manage dynamic company, timezone, working-hour, and payroll policy parameters without code changes"
        actions={
          isSuperAdmin ? (
            <button
              type="button"
              onClick={() => {
                setForm({ settingKey: '', settingValue: '', category: 'COMPANY', description: '' });
                setModalOpen(true);
              }}
              className="inline-flex items-center gap-1.5 rounded-md bg-blue-700 px-4 py-2 text-xs font-medium text-white hover:bg-blue-800 whitespace-nowrap"
            >
              <Plus className="h-4 w-4" /> Add / Update Setting
            </button>
          ) : undefined
        }
      />

      {loading ? (
        <div className="h-40 animate-pulse rounded-lg border border-slate-200 bg-white" />
      ) : settings.length === 0 ? (
        <EmptyState title="No custom settings defined" description="Company settings configured during setup or by Super Admin appear here." />
      ) : (
        <div className="overflow-x-auto rounded-lg border border-slate-200 bg-white">
          <table className="w-full text-left text-sm">
            <thead className="border-b border-slate-200 bg-slate-50 text-xs font-semibold text-slate-600">
              <tr>
                <th className="px-4 py-3">Key</th>
                <th className="px-4 py-3">Value</th>
                <th className="px-4 py-3">Category</th>
                <th className="px-4 py-3">Description</th>
                {isSuperAdmin && <th className="px-4 py-3 text-right">Edit</th>}
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {settings.map((s) => (
                <tr key={s.id}>
                  <td className="px-4 py-3 font-mono text-xs font-semibold text-slate-900">{s.settingKey}</td>
                  <td className="px-4 py-3 font-mono text-xs text-slate-800">{s.settingValue}</td>
                  <td className="px-4 py-3 text-xs text-slate-600">{s.category}</td>
                  <td className="px-4 py-3 text-xs text-slate-600">{s.description || '—'}</td>
                  {isSuperAdmin && (
                    <td className="px-4 py-3 text-right">
                      <button
                        type="button"
                        onClick={() => {
                          setForm({
                            settingKey: s.settingKey,
                            settingValue: s.settingValue,
                            category: s.category,
                            description: s.description || '',
                          });
                          setModalOpen(true);
                        }}
                        className="inline-flex items-center gap-1 rounded border border-slate-300 px-2.5 py-1 text-xs font-medium text-slate-700 hover:bg-slate-50"
                      >
                        <Edit2 className="h-3.5 w-3.5" /> Edit
                      </button>
                    </td>
                  )}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      <Modal open={modalOpen} title="Upsert System Setting" onClose={() => setModalOpen(false)}>
        <form onSubmit={handleSave} className="space-y-3">
          <div>
            <label className="block text-xs font-medium text-slate-700">Setting Key *</label>
            <input required value={form.settingKey} onChange={(e) => setForm({ ...form, settingKey: e.target.value })} placeholder="company.timezone" className="mt-1 w-full rounded-md border border-slate-300 px-3 py-2 font-mono text-sm" />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-700">Value *</label>
            <input required value={form.settingValue} onChange={(e) => setForm({ ...form, settingValue: e.target.value })} className="mt-1 w-full rounded-md border border-slate-300 px-3 py-2 text-sm" />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-700">Category *</label>
            <select value={form.category} onChange={(e) => setForm({ ...form, category: e.target.value })} className="mt-1 w-full rounded-md border border-slate-300 px-3 py-2 text-sm">
              <option value="COMPANY">COMPANY</option>
              <option value="ATTENDANCE">ATTENDANCE</option>
              <option value="PAYROLL">PAYROLL</option>
              <option value="SECURITY">SECURITY</option>
            </select>
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-700">Description</label>
            <input value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} className="mt-1 w-full rounded-md border border-slate-300 px-3 py-2 text-sm" />
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <button type="button" onClick={() => setModalOpen(false)} className="rounded-md border border-slate-300 px-4 py-2 text-sm">Cancel</button>
            <button type="submit" className="rounded-md bg-blue-700 px-4 py-2 text-sm font-medium text-white hover:bg-blue-800">Save Setting</button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
