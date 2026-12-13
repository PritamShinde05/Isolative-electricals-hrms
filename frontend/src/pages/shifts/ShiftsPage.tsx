import React, { useEffect, useState } from 'react';
import { CalendarDays, Clock, Plus, UserCheck } from 'lucide-react';
import { useToast } from '../../context/ToastContext';
import { apiClient, extractApiError } from '../../services/api';
import { EmptyState, Modal, PageHeader } from '../../components/ui/DataPrimitives';
import type { ApiEnvelope, EmployeeSummary, PageResult } from '../../types/hrms';

interface ShiftItem {
  id: number;
  code: string;
  name: string;
  shiftType: string;
  startTime: string;
  endTime: string;
  breakMinutes: number;
  graceMinutes: number;
  crossMidnight: boolean;
  weeklyOffDays: string;
  overtimeAllowed: boolean;
  standardWorkMinutes: number;
}

interface HolidayItem {
  id: number;
  holidayDate: string;
  name: string;
  holidayType: string;
  optionalHoliday: boolean;
  description: string | null;
}

export function ShiftsPage() {
  const { notify } = useToast();
  const [shifts, setShifts] = useState<ShiftItem[]>([]);
  const [holidays, setHolidays] = useState<HolidayItem[]>([]);
  const [employees, setEmployees] = useState<EmployeeSummary[]>([]);
  const [loading, setLoading] = useState(true);

  const [shiftModal, setShiftModal] = useState(false);
  const [shiftForm, setShiftForm] = useState({
    code: '',
    name: '',
    shiftType: 'DAY',
    startTime: '09:00',
    endTime: '18:00',
    breakMinutes: 45,
    graceMinutes: 15,
    crossMidnight: false,
    weeklyOffDays: 'SUNDAY',
    overtimeAllowed: true,
    standardWorkMinutes: 495,
  });

  const [assignModal, setAssignModal] = useState(false);
  const [assignForm, setAssignForm] = useState({
    employeeId: '',
    shiftId: '',
    effectiveFrom: new Date().toISOString().slice(0, 10),
  });

  const [holModal, setHolModal] = useState(false);
  const [holForm, setHolForm] = useState({
    holidayDate: '',
    name: '',
    holidayType: 'PUBLIC',
    optionalHoliday: false,
    description: '',
  });

  const loadAll = async () => {
    setLoading(true);
    try {
      const [shRes, holRes, empRes] = await Promise.all([
        apiClient.get<ApiEnvelope<ShiftItem[]>>('/shifts'),
        apiClient.get<ApiEnvelope<HolidayItem[]>>('/holidays'),
        apiClient.get<ApiEnvelope<PageResult<EmployeeSummary>>>('/employees', { params: { activeOnly: true, size: 100 } }),
      ]);
      setShifts(shRes.data.data || []);
      setHolidays(holRes.data.data || []);
      setEmployees(empRes.data.data.content || []);
    } catch (err) {
      notify(extractApiError(err), 'error');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadAll();
  }, []);

  const handleCreateShift = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await apiClient.post('/shifts', {
        ...shiftForm,
        breakMinutes: Number(shiftForm.breakMinutes),
        graceMinutes: Number(shiftForm.graceMinutes),
        standardWorkMinutes: Number(shiftForm.standardWorkMinutes),
      });
      notify('Shift created.', 'success');
      setShiftModal(false);
      loadAll();
    } catch (err) {
      notify(extractApiError(err), 'error');
    }
  };

  const handleAssignShift = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await apiClient.post('/shifts/assign', {
        employeeId: Number(assignForm.employeeId),
        shiftId: Number(assignForm.shiftId),
        effectiveFrom: assignForm.effectiveFrom,
      });
      notify('Shift assigned to employee.', 'success');
      setAssignModal(false);
    } catch (err) {
      notify(extractApiError(err), 'error');
    }
  };

  const handleCreateHoliday = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await apiClient.post('/holidays', holForm);
      notify('Holiday added to company calendar.', 'success');
      setHolModal(false);
      setHolForm({ holidayDate: '', name: '', holidayType: 'PUBLIC', optionalHoliday: false, description: '' });
      loadAll();
    } catch (err) {
      notify(extractApiError(err), 'error');
    }
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="Shifts & Holiday Calendar"
        subtitle="Configure plant and office shifts, grace windows, weekly offs, and statutory holidays"
        actions={
          <>
            <button
              type="button"
              onClick={() => setShiftModal(true)}
              className="inline-flex items-center gap-1.5 rounded-md bg-blue-700 px-3.5 py-2 text-xs font-medium text-white hover:bg-blue-800 whitespace-nowrap"
            >
              <Plus className="h-4 w-4" /> Create Shift
            </button>
            <button
              type="button"
              onClick={() => setAssignModal(true)}
              className="inline-flex items-center gap-1.5 rounded-md border border-slate-300 bg-white px-3.5 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50 whitespace-nowrap"
            >
              <UserCheck className="h-4 w-4" /> Assign Shift
            </button>
            <button
              type="button"
              onClick={() => setHolModal(true)}
              className="inline-flex items-center gap-1.5 rounded-md border border-slate-300 bg-white px-3.5 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50 whitespace-nowrap"
            >
              <CalendarDays className="h-4 w-4" /> Add Holiday
            </button>
          </>
        }
      />

      {loading ? (
        <div className="h-48 animate-pulse rounded-lg border border-slate-200 bg-white" />
      ) : (
        <div className="grid gap-6 lg:grid-cols-2">
          <div className="rounded-lg border border-slate-200 bg-white">
            <div className="flex items-center gap-2 border-b border-slate-200 px-5 py-3.5 text-sm font-semibold text-slate-900">
              <Clock className="h-4 w-4 text-slate-500" /> Configured Work Shifts
            </div>
            {shifts.length === 0 ? (
              <div className="p-6"><EmptyState title="No shifts configured" description="Create General, Morning, Evening, or Night shifts for attendance & overtime calculation." actionLabel="Create Shift" onAction={() => setShiftModal(true)} /></div>
            ) : (
              <div className="divide-y divide-slate-100">
                {shifts.map((s) => (
                  <div key={s.id} className="px-5 py-3.5 text-xs">
                    <div className="flex items-center justify-between">
                      <span className="font-semibold text-slate-900">{s.name} <span className="font-mono text-slate-500">({s.code})</span></span>
                      <span className="font-mono text-slate-700">{s.startTime} – {s.endTime}{s.crossMidnight ? ' (+1d)' : ''}</span>
                    </div>
                    <div className="mt-1 text-slate-600">
                      Type: {s.shiftType} · Grace: {s.graceMinutes}m · Break: {s.breakMinutes}m · Weekly Off: {s.weeklyOffDays}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          <div className="rounded-lg border border-slate-200 bg-white">
            <div className="flex items-center gap-2 border-b border-slate-200 px-5 py-3.5 text-sm font-semibold text-slate-900">
              <CalendarDays className="h-4 w-4 text-slate-500" /> Company Holiday Calendar
            </div>
            {holidays.length === 0 ? (
              <div className="p-6"><EmptyState title="No holidays listed" description="Add public, national, or optional holidays for accurate working-day leave calculations." actionLabel="Add Holiday" onAction={() => setHolModal(true)} /></div>
            ) : (
              <div className="divide-y divide-slate-100">
                {holidays.map((h) => (
                  <div key={h.id} className="flex items-center justify-between px-5 py-3 text-xs">
                    <div>
                      <div className="font-semibold text-slate-900">{h.name}</div>
                      <div className="text-slate-500">{h.holidayType}{h.optionalHoliday ? ' · Optional' : ''}{h.description ? ` · ${h.description}` : ''}</div>
                    </div>
                    <span className="font-mono text-slate-700">{h.holidayDate}</span>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      <Modal open={shiftModal} title="Create Work Shift" onClose={() => setShiftModal(false)} maxWidth="max-w-xl">
        <form onSubmit={handleCreateShift} className="grid gap-3 sm:grid-cols-2">
          <div>
            <label className="block text-xs font-medium text-slate-700">Shift Code *</label>
            <input required value={shiftForm.code} onChange={(e) => setShiftForm({ ...shiftForm, code: e.target.value })} placeholder="GEN-DAY" className="mt-1 w-full rounded-md border border-slate-300 px-3 py-2 text-sm" />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-700">Shift Name *</label>
            <input required value={shiftForm.name} onChange={(e) => setShiftForm({ ...shiftForm, name: e.target.value })} placeholder="General Shift" className="mt-1 w-full rounded-md border border-slate-300 px-3 py-2 text-sm" />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-700">Start Time *</label>
            <input type="time" required value={shiftForm.startTime} onChange={(e) => setShiftForm({ ...shiftForm, startTime: e.target.value })} className="mt-1 w-full rounded-md border border-slate-300 px-3 py-2 text-sm" />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-700">End Time *</label>
            <input type="time" required value={shiftForm.endTime} onChange={(e) => setShiftForm({ ...shiftForm, endTime: e.target.value })} className="mt-1 w-full rounded-md border border-slate-300 px-3 py-2 text-sm" />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-700">Shift Type</label>
            <select value={shiftForm.shiftType} onChange={(e) => setShiftForm({ ...shiftForm, shiftType: e.target.value })} className="mt-1 w-full rounded-md border border-slate-300 px-3 py-2 text-sm">
              <option value="DAY">DAY</option>
              <option value="EVENING">EVENING</option>
              <option value="NIGHT">NIGHT</option>
              <option value="ROTATIONAL">ROTATIONAL</option>
            </select>
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-700">Standard Work Minutes *</label>
            <input type="number" min={60} required value={shiftForm.standardWorkMinutes} onChange={(e) => setShiftForm({ ...shiftForm, standardWorkMinutes: Number(e.target.value) })} className="mt-1 w-full rounded-md border border-slate-300 px-3 py-2 text-sm" />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-700">Grace Minutes</label>
            <input type="number" min={0} value={shiftForm.graceMinutes} onChange={(e) => setShiftForm({ ...shiftForm, graceMinutes: Number(e.target.value) })} className="mt-1 w-full rounded-md border border-slate-300 px-3 py-2 text-sm" />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-700">Break Minutes</label>
            <input type="number" min={0} value={shiftForm.breakMinutes} onChange={(e) => setShiftForm({ ...shiftForm, breakMinutes: Number(e.target.value) })} className="mt-1 w-full rounded-md border border-slate-300 px-3 py-2 text-sm" />
          </div>
          <div className="sm:col-span-2">
            <label className="block text-xs font-medium text-slate-700">Weekly Off Days (comma-separated) *</label>
            <input required value={shiftForm.weeklyOffDays} onChange={(e) => setShiftForm({ ...shiftForm, weeklyOffDays: e.target.value })} placeholder="SUNDAY" className="mt-1 w-full rounded-md border border-slate-300 px-3 py-2 text-sm" />
          </div>
          <div className="sm:col-span-2 flex gap-4 text-xs text-slate-700">
            <label className="flex items-center gap-2"><input type="checkbox" checked={shiftForm.crossMidnight} onChange={(e) => setShiftForm({ ...shiftForm, crossMidnight: e.target.checked })} /> Crosses Midnight</label>
            <label className="flex items-center gap-2"><input type="checkbox" checked={shiftForm.overtimeAllowed} onChange={(e) => setShiftForm({ ...shiftForm, overtimeAllowed: e.target.checked })} /> Overtime Allowed</label>
          </div>
          <div className="sm:col-span-2 flex justify-end gap-2 pt-2">
            <button type="button" onClick={() => setShiftModal(false)} className="rounded-md border border-slate-300 px-4 py-2 text-sm">Cancel</button>
            <button type="submit" className="rounded-md bg-blue-700 px-4 py-2 text-sm font-medium text-white hover:bg-blue-800">Save Shift</button>
          </div>
        </form>
      </Modal>

      <Modal open={assignModal} title="Assign Shift to Employee" onClose={() => setAssignModal(false)}>
        <form onSubmit={handleAssignShift} className="space-y-3">
          <div>
            <label className="block text-xs font-medium text-slate-700">Employee *</label>
            <select required value={assignForm.employeeId} onChange={(e) => setAssignForm({ ...assignForm, employeeId: e.target.value })} className="mt-1 w-full rounded-md border border-slate-300 px-3 py-2 text-sm">
              <option value="">Select employee</option>
              {employees.map((e) => <option key={e.id} value={e.id}>{e.employeeCode} · {e.fullName}</option>)}
            </select>
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-700">Shift *</label>
            <select required value={assignForm.shiftId} onChange={(e) => setAssignForm({ ...assignForm, shiftId: e.target.value })} className="mt-1 w-full rounded-md border border-slate-300 px-3 py-2 text-sm">
              <option value="">Select shift</option>
              {shifts.map((s) => <option key={s.id} value={s.id}>{s.name} ({s.startTime}–{s.endTime})</option>)}
            </select>
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-700">Effective From *</label>
            <input type="date" required value={assignForm.effectiveFrom} onChange={(e) => setAssignForm({ ...assignForm, effectiveFrom: e.target.value })} className="mt-1 w-full rounded-md border border-slate-300 px-3 py-2 text-sm" />
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <button type="button" onClick={() => setAssignModal(false)} className="rounded-md border border-slate-300 px-4 py-2 text-sm">Cancel</button>
            <button type="submit" className="rounded-md bg-blue-700 px-4 py-2 text-sm font-medium text-white hover:bg-blue-800">Assign Shift</button>
          </div>
        </form>
      </Modal>

      <Modal open={holModal} title="Add Company Holiday" onClose={() => setHolModal(false)}>
        <form onSubmit={handleCreateHoliday} className="space-y-3">
          <div>
            <label className="block text-xs font-medium text-slate-700">Holiday Date *</label>
            <input type="date" required value={holForm.holidayDate} onChange={(e) => setHolForm({ ...holForm, holidayDate: e.target.value })} className="mt-1 w-full rounded-md border border-slate-300 px-3 py-2 text-sm" />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-700">Holiday Name *</label>
            <input required value={holForm.name} onChange={(e) => setHolForm({ ...holForm, name: e.target.value })} className="mt-1 w-full rounded-md border border-slate-300 px-3 py-2 text-sm" />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-700">Type *</label>
            <select value={holForm.holidayType} onChange={(e) => setHolForm({ ...holForm, holidayType: e.target.value })} className="mt-1 w-full rounded-md border border-slate-300 px-3 py-2 text-sm">
              <option value="PUBLIC">PUBLIC</option>
              <option value="NATIONAL">NATIONAL</option>
              <option value="COMPANY">COMPANY</option>
            </select>
          </div>
          <label className="flex items-center gap-2 text-xs text-slate-700">
            <input type="checkbox" checked={holForm.optionalHoliday} onChange={(e) => setHolForm({ ...holForm, optionalHoliday: e.target.checked })} /> Optional Restricted Holiday
          </label>
          <div className="flex justify-end gap-2 pt-2">
            <button type="button" onClick={() => setHolModal(false)} className="rounded-md border border-slate-300 px-4 py-2 text-sm">Cancel</button>
            <button type="submit" className="rounded-md bg-blue-700 px-4 py-2 text-sm font-medium text-white hover:bg-blue-800">Add Holiday</button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
