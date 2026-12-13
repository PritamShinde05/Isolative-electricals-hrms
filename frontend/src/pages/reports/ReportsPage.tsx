import React, { useEffect, useState } from 'react';
import { FileDown } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { useToast } from '../../context/ToastContext';
import { apiClient, downloadAuthenticatedBlob, extractApiError } from '../../services/api';
import { formatInr, PageHeader, StatCard, StatusLabel } from '../../components/ui/DataPrimitives';
import type { ApiEnvelope } from '../../types/hrms';

type ReportKey = 'employees' | 'headcount' | 'attendance' | 'leaves' | 'payroll' | 'recruitment' | 'turnover' | 'performance';

export function ReportsPage() {
  const { hasRole } = useAuth();
  const { notify } = useToast();

  const isAdminOrHr = hasRole('SUPER_ADMIN', 'HR_MANAGER');
  const isFinance = hasRole('SUPER_ADMIN', 'FINANCE_OFFICER');
  const isManager = hasRole('SUPER_ADMIN', 'HR_MANAGER', 'DEPARTMENT_MANAGER');
  const isRecruiter = hasRole('SUPER_ADMIN', 'HR_MANAGER', 'RECRUITER');

  const availableTabs: Array<{ key: ReportKey; label: string }> = [
    ...(isAdminOrHr ? [{ key: 'employees' as const, label: 'Employee Directory' }, { key: 'headcount' as const, label: 'Dept Headcount' }, { key: 'turnover' as const, label: 'Turnover' }] : []),
    ...(isManager ? [{ key: 'attendance' as const, label: 'Attendance' }, { key: 'leaves' as const, label: 'Leave Utilization' }, { key: 'performance' as const, label: 'Performance' }] : []),
    ...(isFinance ? [{ key: 'payroll' as const, label: 'Payroll Summary' }] : []),
    ...(isRecruiter ? [{ key: 'recruitment' as const, label: 'Recruitment Funnel' }] : []),
  ];

  const [activeTab, setActiveTab] = useState<ReportKey>(availableTabs[0]?.key || 'attendance');
  const today = new Date().toISOString().slice(0, 10);
  const monthStart = today.slice(0, 8) + '01';
  const [startDate, setStartDate] = useState(monthStart);
  const [endDate, setEndDate] = useState(today);
  const [cycles, setCycles] = useState<any[]>([]);
  const [cycleId, setCycleId] = useState('');
  const [reportData, setReportData] = useState<any>(null);
  const [loading, setLoading] = useState(false);

  const loadReport = async () => {
    setLoading(true);
    try {
      if (activeTab === 'employees') {
        const res = await apiClient.get<ApiEnvelope<any[]>>('/reports/employees');
        setReportData(res.data.data || []);
      } else if (activeTab === 'headcount') {
        const res = await apiClient.get<ApiEnvelope<any[]>>('/reports/department-headcount');
        setReportData(res.data.data || []);
      } else if (activeTab === 'turnover') {
        const res = await apiClient.get<ApiEnvelope<Record<string, any>>>('/reports/turnover');
        setReportData(res.data.data);
      } else if (activeTab === 'attendance') {
        const res = await apiClient.get<ApiEnvelope<any[]>>('/reports/attendance', { params: { startDate, endDate } });
        setReportData(res.data.data || []);
      } else if (activeTab === 'leaves') {
        const res = await apiClient.get<ApiEnvelope<any[]>>('/reports/leaves', { params: { startDate, endDate } });
        setReportData(res.data.data || []);
      } else if (activeTab === 'payroll') {
        const res = await apiClient.get<ApiEnvelope<any[]>>('/reports/payroll');
        setReportData(res.data.data || []);
      } else if (activeTab === 'recruitment') {
        const res = await apiClient.get<ApiEnvelope<Record<string, any>>>('/reports/recruitment');
        setReportData(res.data.data);
      } else if (activeTab === 'performance') {
        let cid = cycleId;
        if (!cid) {
          const cyRes = await apiClient.get<ApiEnvelope<any[]>>('/performance/cycles');
          const list = cyRes.data.data || [];
          setCycles(list);
          cid = list[0]?.id ? String(list[0].id) : '';
          setCycleId(cid);
        }
        if (cid) {
          const res = await apiClient.get<ApiEnvelope<any[]>>('/reports/performance', { params: { cycleId: cid } });
          setReportData(res.data.data || []);
        } else {
          setReportData([]);
        }
      }
    } catch (err) {
      notify(extractApiError(err), 'error');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadReport();
  }, [activeTab, startDate, endDate, cycleId]);

  return (
    <div className="space-y-6">
      <PageHeader
        title="Enterprise Reports & Exports"
        subtitle="Real-time operational reports queried directly from MySQL records with CSV export"
        actions={
          isAdminOrHr ? (
            <button
              type="button"
              onClick={() => downloadAuthenticatedBlob('/reports/employees/export', 'isolative-employees-report.csv')}
              className="inline-flex items-center gap-1.5 rounded-md bg-blue-700 px-3.5 py-2 text-xs font-medium text-white hover:bg-blue-800 whitespace-nowrap"
            >
              <FileDown className="h-4 w-4" /> Export Employee CSV
            </button>
          ) : undefined
        }
      />

      <div className="flex flex-wrap gap-1 border-b border-slate-200">
        {availableTabs.map((t) => (
          <button
            key={t.key}
            type="button"
            onClick={() => setActiveTab(t.key)}
            className={`border-b-2 px-4 py-2.5 text-sm font-medium whitespace-nowrap ${
              activeTab === t.key ? 'border-blue-700 text-blue-700' : 'border-transparent text-slate-600'
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>

      {(activeTab === 'attendance' || activeTab === 'leaves') && (
        <div className="flex flex-wrap items-center gap-3">
          <input type="date" value={startDate} onChange={(e) => setStartDate(e.target.value)} className="rounded-md border border-slate-300 bg-white px-3 py-1.5 text-sm" />
          <span className="text-xs text-slate-500">to</span>
          <input type="date" value={endDate} onChange={(e) => setEndDate(e.target.value)} className="rounded-md border border-slate-300 bg-white px-3 py-1.5 text-sm" />
        </div>
      )}

      {activeTab === 'performance' && cycles.length > 0 && (
        <select value={cycleId} onChange={(e) => setCycleId(e.target.value)} className="rounded-md border border-slate-300 bg-white px-3 py-1.5 text-sm">
          {cycles.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
        </select>
      )}

      {loading ? (
        <div className="h-48 animate-pulse rounded-lg border border-slate-200 bg-white" />
      ) : activeTab === 'turnover' && reportData ? (
        <div className="grid gap-4 sm:grid-cols-3">
          <StatCard label="Total Recorded Employees" value={reportData.total ?? 0} />
          <StatCard label="Active Workforce" value={reportData.active ?? 0} />
          <StatCard label="Exited / Inactive" value={reportData.inactive ?? 0} />
        </div>
      ) : activeTab === 'recruitment' && reportData ? (
        <div className="grid gap-4 sm:grid-cols-3 lg:grid-cols-4">
          <StatCard label="Open Positions" value={reportData.openJobs ?? 0} />
          <StatCard label="Total Applications" value={reportData.totalApplications ?? 0} />
          <StatCard label="Shortlisted" value={reportData.shortlisted ?? 0} />
          <StatCard label="Interviews Scheduled" value={reportData.interviewScheduled ?? 0} />
          <StatCard label="Selected" value={reportData.selected ?? 0} />
          <StatCard label="Rejected" value={reportData.rejected ?? 0} />
        </div>
      ) : Array.isArray(reportData) ? (
        <div className="overflow-x-auto rounded-lg border border-slate-200 bg-white">
          {reportData.length === 0 ? (
            <div className="p-8 text-center text-xs text-slate-500">No records match the selected report criteria.</div>
          ) : (
            <table className="w-full text-left text-xs">
              <thead className="border-b border-slate-200 bg-slate-50 font-semibold text-slate-600">
                <tr>
                  {activeTab === 'employees' && <>
                    <th className="px-4 py-3">Code</th><th className="px-4 py-3">Name</th><th className="px-4 py-3">Department</th><th className="px-4 py-3">Designation</th><th className="px-4 py-3">Joined</th><th className="px-4 py-3">Status</th>
                  </>}
                  {activeTab === 'headcount' && <>
                    <th className="px-4 py-3">Code</th><th className="px-4 py-3">Department</th><th className="px-4 py-3">Active</th><th className="px-4 py-3">Total</th>
                  </>}
                  {activeTab === 'attendance' && <>
                    <th className="px-4 py-3">Date</th><th className="px-4 py-3">Code</th><th className="px-4 py-3">Employee</th><th className="px-4 py-3">Shift</th><th className="px-4 py-3">Worked (m)</th><th className="px-4 py-3">OT (m)</th><th className="px-4 py-3">Status</th>
                  </>}
                  {activeTab === 'leaves' && <>
                    <th className="px-4 py-3">Code</th><th className="px-4 py-3">Employee</th><th className="px-4 py-3">Leave Type</th><th className="px-4 py-3">Period</th><th className="px-4 py-3">Days</th>
                  </>}
                  {activeTab === 'payroll' && <>
                    <th className="px-4 py-3">Period</th><th className="px-4 py-3">Employees</th><th className="px-4 py-3 text-right">Gross</th><th className="px-4 py-3 text-right">Deductions</th><th className="px-4 py-3 text-right">Net Pay</th><th className="px-4 py-3">Status</th>
                  </>}
                  {activeTab === 'performance' && <>
                    <th className="px-4 py-3">Code</th><th className="px-4 py-3">Employee</th><th className="px-4 py-3">Self</th><th className="px-4 py-3">Manager</th><th className="px-4 py-3">Final</th><th className="px-4 py-3">Status</th>
                  </>}
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {reportData.map((row: any, idx: number) => (
                  <tr key={idx}>
                    {activeTab === 'employees' && <>
                      <td className="px-4 py-2.5 font-mono">{row.employeeCode}</td>
                      <td className="px-4 py-2.5 font-medium">{row.fullName}</td>
                      <td className="px-4 py-2.5">{row.department}</td>
                      <td className="px-4 py-2.5">{row.designation}</td>
                      <td className="px-4 py-2.5 font-mono">{row.joiningDate}</td>
                      <td className="px-4 py-2.5"><StatusLabel status={row.employmentStatus} /></td>
                    </>}
                    {activeTab === 'headcount' && <>
                      <td className="px-4 py-2.5 font-mono">{row.code}</td>
                      <td className="px-4 py-2.5 font-medium">{row.department}</td>
                      <td className="px-4 py-2.5 font-mono tabular-nums">{row.activeEmployees}</td>
                      <td className="px-4 py-2.5 font-mono tabular-nums">{row.totalEmployees}</td>
                    </>}
                    {activeTab === 'attendance' && <>
                      <td className="px-4 py-2.5 font-mono">{row.date}</td>
                      <td className="px-4 py-2.5 font-mono">{row.employeeCode}</td>
                      <td className="px-4 py-2.5 font-medium">{row.employeeName}</td>
                      <td className="px-4 py-2.5">{row.shift}</td>
                      <td className="px-4 py-2.5 font-mono tabular-nums">{row.workedMinutes}</td>
                      <td className="px-4 py-2.5 font-mono tabular-nums">{row.overtimeMinutes}</td>
                      <td className="px-4 py-2.5"><StatusLabel status={row.status} /></td>
                    </>}
                    {activeTab === 'leaves' && <>
                      <td className="px-4 py-2.5 font-mono">{row.employeeCode}</td>
                      <td className="px-4 py-2.5 font-medium">{row.employeeName}</td>
                      <td className="px-4 py-2.5">{row.leaveType}</td>
                      <td className="px-4 py-2.5 font-mono">{row.startDate} → {row.endDate}</td>
                      <td className="px-4 py-2.5 font-mono tabular-nums">{row.totalDays}</td>
                    </>}
                    {activeTab === 'payroll' && <>
                      <td className="px-4 py-2.5 font-medium">{row.periodLabel}</td>
                      <td className="px-4 py-2.5 font-mono tabular-nums">{row.totalEmployees}</td>
                      <td className="px-4 py-2.5 text-right font-mono tabular-nums">{formatInr(row.totalGross)}</td>
                      <td className="px-4 py-2.5 text-right font-mono tabular-nums">{formatInr(row.totalDeductions)}</td>
                      <td className="px-4 py-2.5 text-right font-mono font-semibold tabular-nums">{formatInr(row.totalNetPay)}</td>
                      <td className="px-4 py-2.5"><StatusLabel status={row.status} /></td>
                    </>}
                    {activeTab === 'performance' && <>
                      <td className="px-4 py-2.5 font-mono">{row.employeeCode}</td>
                      <td className="px-4 py-2.5 font-medium">{row.employeeName}</td>
                      <td className="px-4 py-2.5 font-mono">{row.selfRating}</td>
                      <td className="px-4 py-2.5 font-mono">{row.managerRating}</td>
                      <td className="px-4 py-2.5 font-mono font-semibold">{row.finalRating}</td>
                      <td className="px-4 py-2.5"><StatusLabel status={row.status} /></td>
                    </>}
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>
      ) : null}
    </div>
  );
}
