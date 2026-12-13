import React, { useEffect, useState } from 'react';
import { Fingerprint, Link2, Plus, RefreshCw } from 'lucide-react';
import { useToast } from '../../context/ToastContext';
import { apiClient, extractApiError } from '../../services/api';
import { EmptyState, formatDateTime, Modal, PageHeader, StatusLabel } from '../../components/ui/DataPrimitives';
import type { ApiEnvelope, EmployeeSummary, PageResult } from '../../types/hrms';

interface BiometricDevice {
  id: number;
  deviceCode: string;
  deviceName: string;
  vendorAdapter: string;
  ipAddress: string | null;
  port: number | null;
  location: string | null;
  timezone: string;
  active: boolean;
  lastSyncAt: string | null;
  lastSyncStatus: string | null;
}

interface MappingRow {
  id: number;
  deviceId: number;
  deviceCode: string;
  employeeId: number;
  employeeCode: string;
  employeeName: string;
  deviceUserCode: string;
}

interface EventRow {
  id: number;
  deviceCode: string;
  deviceUserCode: string;
  employeeCode: string | null;
  employeeName: string | null;
  eventTimestamp: string;
  punchType: string;
  processingStatus: string;
  errorMessage: string | null;
}

interface SyncLogRow {
  id: number;
  syncStartedAt: string;
  eventsFetched: number;
  eventsProcessed: number;
  duplicatesSkipped: number;
  failuresCount: number;
  status: string;
  message: string;
  triggeredBy: string;
}

export function BiometricPage() {
  const { notify } = useToast();
  const [devices, setDevices] = useState<BiometricDevice[]>([]);
  const [selectedDeviceId, setSelectedDeviceId] = useState<number | null>(null);
  const [mappings, setMappings] = useState<MappingRow[]>([]);
  const [events, setEvents] = useState<EventRow[]>([]);
  const [syncLogs, setSyncLogs] = useState<SyncLogRow[]>([]);
  const [employees, setEmployees] = useState<EmployeeSummary[]>([]);
  const [loading, setLoading] = useState(true);

  const [devModal, setDevModal] = useState(false);
  const [devForm, setDevForm] = useState({
    deviceCode: '',
    deviceName: '',
    vendorAdapter: 'SIMULATED',
    ipAddress: '',
    port: '4370',
    location: '',
    timezone: 'Asia/Kolkata',
  });

  const [mapModal, setMapModal] = useState(false);
  const [mapForm, setMapForm] = useState({ deviceId: '', employeeId: '', deviceUserCode: '' });

  const [simModal, setSimModal] = useState(false);
  const [simForm, setSimForm] = useState({
    deviceId: '',
    deviceUserCode: '',
    timestamp: new Date().toISOString().slice(0, 16),
    punchType: 'IN',
    syncImmediately: true,
  });

  const loadAll = async () => {
    setLoading(true);
    try {
      const [devRes, evtRes, logRes, empRes] = await Promise.all([
        apiClient.get<ApiEnvelope<BiometricDevice[]>>('/biometric/devices'),
        apiClient.get<ApiEnvelope<EventRow[]>>('/biometric/events'),
        apiClient.get<ApiEnvelope<SyncLogRow[]>>('/biometric/sync-logs'),
        apiClient.get<ApiEnvelope<PageResult<EmployeeSummary>>>('/employees', { params: { activeOnly: true, size: 100 } }),
      ]);
      const devs = devRes.data.data || [];
      setDevices(devs);
      setEvents(evtRes.data.data || []);
      setSyncLogs(logRes.data.data || []);
      setEmployees(empRes.data.data.content || []);

      const activeId = selectedDeviceId || devs[0]?.id || null;
      if (activeId) {
        setSelectedDeviceId(activeId);
        const mapRes = await apiClient.get<ApiEnvelope<MappingRow[]>>('/biometric/mappings', {
          params: { deviceId: activeId },
        });
        setMappings(mapRes.data.data || []);
      } else {
        setMappings([]);
      }
    } catch (err) {
      notify(extractApiError(err), 'error');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadAll();
  }, [selectedDeviceId]);

  const handleRegisterDevice = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await apiClient.post('/biometric/devices', {
        ...devForm,
        port: devForm.port ? Number(devForm.port) : null,
      });
      notify('Biometric terminal registered.', 'success');
      setDevModal(false);
      setDevForm({ deviceCode: '', deviceName: '', vendorAdapter: 'SIMULATED', ipAddress: '', port: '4370', location: '', timezone: 'Asia/Kolkata' });
      loadAll();
    } catch (err) {
      notify(extractApiError(err), 'error');
    }
  };

  const handleCreateMapping = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await apiClient.post('/biometric/mappings', {
        deviceId: Number(mapForm.deviceId),
        employeeId: Number(mapForm.employeeId),
        deviceUserCode: mapForm.deviceUserCode,
      });
      notify('Employee mapped to biometric terminal user code.', 'success');
      setMapModal(false);
      setMapForm({ deviceId: '', employeeId: '', deviceUserCode: '' });
      loadAll();
    } catch (err) {
      notify(extractApiError(err), 'error');
    }
  };

  const handleSync = async (deviceId: number) => {
    try {
      const res = await apiClient.post<ApiEnvelope<SyncLogRow>>('/biometric/sync', null, { params: { deviceId } });
      notify(res.data.data?.message || 'Synchronization finished.', 'success');
      loadAll();
    } catch (err) {
      notify(extractApiError(err), 'error');
    }
  };

  const handleSimulatePunch = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await apiClient.post('/biometric/simulate', {
        deviceId: Number(simForm.deviceId),
        deviceUserCode: simForm.deviceUserCode,
        timestamp: new Date(simForm.timestamp).toISOString(),
        punchType: simForm.punchType,
        syncImmediately: simForm.syncImmediately,
      });
      notify('Biometric punch simulated.', 'success');
      setSimModal(false);
      loadAll();
    } catch (err) {
      notify(extractApiError(err), 'error');
    }
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="Biometric Terminal Integration & Sync"
        subtitle="Adapter-based integration with duplicate SHA-256 punch deduplication and real-time attendance calculation"
        actions={
          <>
            <button
              type="button"
              onClick={() => setDevModal(true)}
              className="inline-flex items-center gap-1.5 rounded-md bg-blue-700 px-3.5 py-2 text-xs font-medium text-white hover:bg-blue-800 whitespace-nowrap"
            >
              <Plus className="h-4 w-4" /> Register Device
            </button>
            <button
              type="button"
              onClick={() => {
                setMapForm({ deviceId: String(selectedDeviceId || devices[0]?.id || ''), employeeId: '', deviceUserCode: '' });
                setMapModal(true);
              }}
              className="inline-flex items-center gap-1.5 rounded-md border border-slate-300 bg-white px-3.5 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50 whitespace-nowrap"
            >
              <Link2 className="h-4 w-4" /> Map Employee
            </button>
            <button
              type="button"
              onClick={() => {
                setSimForm({
                  deviceId: String(selectedDeviceId || devices[0]?.id || ''),
                  deviceUserCode: '',
                  timestamp: new Date().toISOString().slice(0, 16),
                  punchType: 'IN',
                  syncImmediately: true,
                });
                setSimModal(true);
              }}
              className="inline-flex items-center gap-1.5 rounded-md border border-slate-300 bg-white px-3.5 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50 whitespace-nowrap"
            >
              <Fingerprint className="h-4 w-4" /> Simulate Device Punch
            </button>
          </>
        }
      />

      <div className="rounded-lg border border-slate-200 bg-white p-4 text-xs text-slate-600">
        Hardware Note: Physical vendor terminals (ZKTeco / eSSL / Hikvision) connect via the <code className="font-mono text-slate-800">BiometricDeviceAdapter</code> interface. Use the <code className="font-mono text-slate-800">SIMULATED</code> adapter to test punch ingestion, deduplication, and attendance updates end-to-end without hardware connected.
      </div>

      {loading ? (
        <div className="h-48 animate-pulse rounded-lg border border-slate-200 bg-white" />
      ) : devices.length === 0 ? (
        <EmptyState
          title="No biometric terminals registered"
          description="Register a SIMULATED or vendor biometric device and map employee badge IDs to sync attendance punches."
          actionLabel="Register Device"
          onAction={() => setDevModal(true)}
        />
      ) : (
        <>
          <div className="grid gap-4 lg:grid-cols-2">
            <div className="rounded-lg border border-slate-200 bg-white">
              <div className="border-b border-slate-200 px-5 py-3 text-sm font-semibold text-slate-900">Registered Terminals</div>
              <div className="divide-y divide-slate-100">
                {devices.map((d) => (
                  <div
                    key={d.id}
                    onClick={() => setSelectedDeviceId(d.id)}
                    className={`flex cursor-pointer items-center justify-between px-5 py-3.5 text-xs ${
                      selectedDeviceId === d.id ? 'bg-blue-50/50' : 'hover:bg-slate-50'
                    }`}
                  >
                    <div>
                      <div className="font-semibold text-slate-900">{d.deviceName} <span className="font-mono text-slate-500">({d.deviceCode})</span></div>
                      <div className="text-slate-600">Adapter: {d.vendorAdapter} · {d.location || 'Plant Gate'} · TZ: {d.timezone}</div>
                      <div className="text-slate-500">Last Sync: {formatDateTime(d.lastSyncAt)} {d.lastSyncStatus ? `(${d.lastSyncStatus})` : ''}</div>
                    </div>
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        handleSync(d.id);
                      }}
                      className="inline-flex items-center gap-1 rounded border border-slate-300 bg-white px-3 py-1.5 font-medium text-slate-700 hover:bg-slate-100"
                    >
                      <RefreshCw className="h-3.5 w-3.5" /> Sync Now
                    </button>
                  </div>
                ))}
              </div>
            </div>

            <div className="rounded-lg border border-slate-200 bg-white">
              <div className="border-b border-slate-200 px-5 py-3 text-sm font-semibold text-slate-900">Employee Device Mappings</div>
              {mappings.length === 0 ? (
                <div className="p-6 text-center text-xs text-slate-500">No employees mapped to the selected terminal yet.</div>
              ) : (
                <table className="w-full text-left text-xs">
                  <thead className="border-b border-slate-200 bg-slate-50 text-slate-600">
                    <tr>
                      <th className="px-4 py-2.5">Device User Code</th>
                      <th className="px-4 py-2.5">Employee Code</th>
                      <th className="px-4 py-2.5">Employee Name</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {mappings.map((m) => (
                      <tr key={m.id}>
                        <td className="px-4 py-2.5 font-mono font-semibold">{m.deviceUserCode}</td>
                        <td className="px-4 py-2.5 font-mono">{m.employeeCode}</td>
                        <td className="px-4 py-2.5">{m.employeeName}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              )}
            </div>
          </div>

          <div className="grid gap-6 lg:grid-cols-2">
            <div className="rounded-lg border border-slate-200 bg-white">
              <div className="border-b border-slate-200 px-5 py-3 text-sm font-semibold text-slate-900">Recent Raw Punch Events</div>
              {events.length === 0 ? (
                <div className="p-6 text-center text-xs text-slate-500">No biometric events recorded.</div>
              ) : (
                <div className="max-h-72 overflow-y-auto">
                  <table className="w-full text-left text-xs">
                    <thead className="border-b border-slate-200 bg-slate-50 text-slate-600">
                      <tr>
                        <th className="px-4 py-2">Timestamp</th>
                        <th className="px-4 py-2">User</th>
                        <th className="px-4 py-2">Type</th>
                        <th className="px-4 py-2">Status</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {events.map((ev) => (
                        <tr key={ev.id}>
                          <td className="px-4 py-2 font-mono">{formatDateTime(ev.eventTimestamp)}</td>
                          <td className="px-4 py-2">{ev.employeeName || ev.deviceUserCode}</td>
                          <td className="px-4 py-2 font-mono">{ev.punchType}</td>
                          <td className="px-4 py-2"><StatusLabel status={ev.processingStatus} /></td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>

            <div className="rounded-lg border border-slate-200 bg-white">
              <div className="border-b border-slate-200 px-5 py-3 text-sm font-semibold text-slate-900">Synchronization Logs</div>
              {syncLogs.length === 0 ? (
                <div className="p-6 text-center text-xs text-slate-500">No sync runs logged yet.</div>
              ) : (
                <div className="max-h-72 overflow-y-auto divide-y divide-slate-100 text-xs">
                  {syncLogs.map((l) => (
                    <div key={l.id} className="px-5 py-3">
                      <div className="flex items-center justify-between">
                        <span className="font-mono text-slate-700">{formatDateTime(l.syncStartedAt)}</span>
                        <StatusLabel status={l.status} />
                      </div>
                      <div className="mt-1 text-slate-600">{l.message} · by {l.triggeredBy}</div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        </>
      )}

      <Modal open={devModal} title="Register Biometric Device" onClose={() => setDevModal(false)}>
        <form onSubmit={handleRegisterDevice} className="space-y-3">
          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <label className="block text-xs font-medium text-slate-700">Device Code *</label>
              <input required value={devForm.deviceCode} onChange={(e) => setDevForm({ ...devForm, deviceCode: e.target.value })} placeholder="GATE-01" className="mt-1 w-full rounded-md border border-slate-300 px-3 py-2 text-sm" />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700">Device Name *</label>
              <input required value={devForm.deviceName} onChange={(e) => setDevForm({ ...devForm, deviceName: e.target.value })} placeholder="Main Plant Entrance" className="mt-1 w-full rounded-md border border-slate-300 px-3 py-2 text-sm" />
            </div>
          </div>
          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <label className="block text-xs font-medium text-slate-700">Vendor Adapter *</label>
              <select value={devForm.vendorAdapter} onChange={(e) => setDevForm({ ...devForm, vendorAdapter: e.target.value })} className="mt-1 w-full rounded-md border border-slate-300 px-3 py-2 text-sm">
                <option value="SIMULATED">SIMULATED (Built-in Emulator)</option>
                <option value="ZKTECO_REST">ZKTECO REST (Adapter Required)</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700">Timezone</label>
              <input value={devForm.timezone} onChange={(e) => setDevForm({ ...devForm, timezone: e.target.value })} className="mt-1 w-full rounded-md border border-slate-300 px-3 py-2 text-sm" />
            </div>
          </div>
          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <label className="block text-xs font-medium text-slate-700">IP Address</label>
              <input value={devForm.ipAddress} onChange={(e) => setDevForm({ ...devForm, ipAddress: e.target.value })} placeholder="192.168.1.201" className="mt-1 w-full rounded-md border border-slate-300 px-3 py-2 text-sm" />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700">Location</label>
              <input value={devForm.location} onChange={(e) => setDevForm({ ...devForm, location: e.target.value })} placeholder="Switchgear Assembly Floor" className="mt-1 w-full rounded-md border border-slate-300 px-3 py-2 text-sm" />
            </div>
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <button type="button" onClick={() => setDevModal(false)} className="rounded-md border border-slate-300 px-4 py-2 text-sm">Cancel</button>
            <button type="submit" className="rounded-md bg-blue-700 px-4 py-2 text-sm font-medium text-white hover:bg-blue-800">Register Device</button>
          </div>
        </form>
      </Modal>

      <Modal open={mapModal} title="Map Employee to Biometric User Code" onClose={() => setMapModal(false)}>
        <form onSubmit={handleCreateMapping} className="space-y-3">
          <div>
            <label className="block text-xs font-medium text-slate-700">Device *</label>
            <select required value={mapForm.deviceId} onChange={(e) => setMapForm({ ...mapForm, deviceId: e.target.value })} className="mt-1 w-full rounded-md border border-slate-300 px-3 py-2 text-sm">
              <option value="">Select device</option>
              {devices.map((d) => <option key={d.id} value={d.id}>{d.deviceName} ({d.deviceCode})</option>)}
            </select>
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-700">Employee *</label>
            <select required value={mapForm.employeeId} onChange={(e) => setMapForm({ ...mapForm, employeeId: e.target.value })} className="mt-1 w-full rounded-md border border-slate-300 px-3 py-2 text-sm">
              <option value="">Select employee</option>
              {employees.map((e) => <option key={e.id} value={e.id}>{e.employeeCode} · {e.fullName}</option>)}
            </select>
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-700">Biometric Device User Code *</label>
            <input required value={mapForm.deviceUserCode} onChange={(e) => setMapForm({ ...mapForm, deviceUserCode: e.target.value })} placeholder="1001" className="mt-1 w-full rounded-md border border-slate-300 px-3 py-2 text-sm" />
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <button type="button" onClick={() => setMapModal(false)} className="rounded-md border border-slate-300 px-4 py-2 text-sm">Cancel</button>
            <button type="submit" className="rounded-md bg-blue-700 px-4 py-2 text-sm font-medium text-white hover:bg-blue-800">Save Mapping</button>
          </div>
        </form>
      </Modal>

      <Modal open={simModal} title="Simulate Biometric Punch" onClose={() => setSimModal(false)}>
        <form onSubmit={handleSimulatePunch} className="space-y-3">
          <div>
            <label className="block text-xs font-medium text-slate-700">Simulated Terminal *</label>
            <select required value={simForm.deviceId} onChange={(e) => setSimForm({ ...simForm, deviceId: e.target.value })} className="mt-1 w-full rounded-md border border-slate-300 px-3 py-2 text-sm">
              <option value="">Select SIMULATED device</option>
              {devices.filter((d) => d.vendorAdapter === 'SIMULATED').map((d) => (
                <option key={d.id} value={d.id}>{d.deviceName} ({d.deviceCode})</option>
              ))}
            </select>
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-700">Device User Code *</label>
            <input required value={simForm.deviceUserCode} onChange={(e) => setSimForm({ ...simForm, deviceUserCode: e.target.value })} placeholder="1001" className="mt-1 w-full rounded-md border border-slate-300 px-3 py-2 text-sm" />
          </div>
          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <label className="block text-xs font-medium text-slate-700">Punch Timestamp *</label>
              <input type="datetime-local" required value={simForm.timestamp} onChange={(e) => setSimForm({ ...simForm, timestamp: e.target.value })} className="mt-1 w-full rounded-md border border-slate-300 px-3 py-2 text-sm" />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700">Punch Type *</label>
              <select value={simForm.punchType} onChange={(e) => setSimForm({ ...simForm, punchType: e.target.value })} className="mt-1 w-full rounded-md border border-slate-300 px-3 py-2 text-sm">
                <option value="IN">IN (Check-In)</option>
                <option value="OUT">OUT (Check-Out)</option>
              </select>
            </div>
          </div>
          <label className="flex items-center gap-2 text-xs text-slate-700">
            <input type="checkbox" checked={simForm.syncImmediately} onChange={(e) => setSimForm({ ...simForm, syncImmediately: e.target.checked })} />
            Synchronize immediately into attendance engine
          </label>
          <div className="flex justify-end gap-2 pt-2">
            <button type="button" onClick={() => setSimModal(false)} className="rounded-md border border-slate-300 px-4 py-2 text-sm">Cancel</button>
            <button type="submit" className="rounded-md bg-blue-700 px-4 py-2 text-sm font-medium text-white hover:bg-blue-800">Send Punch</button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
