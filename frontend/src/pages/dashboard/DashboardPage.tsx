import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, AreaChart, Area,
} from 'recharts';
import { useAuth } from '../../context/AuthContext';
import { useToast } from '../../context/ToastContext';
import { apiClient, downloadAuthenticatedBlob, extractApiError } from '../../services/api';
import { EmptyState, formatDateTime, formatInr, PageHeader, StatCard, StatusLabel } from '../../components/ui/DataPrimitives';
import type { ApiEnvelope } from '../../types/hrms';

export function DashboardPage() {
  const { user, hasRole } = useAuth();
  const { notify } = useToast();
  const [data, setData] = useState<Record<string, any> | null>(null);
  const [announcements, setAnnouncements] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);

  const isAdminOrHr = hasRole('SUPER_ADMIN', 'HR_MANAGER');
  const isFinance = !isAdminOrHr && hasRole('FINANCE_OFFICER');
  const isManager = !isAdminOrHr && !isFinance && hasRole('DEPARTMENT_MANAGER');
  const isRecruiter = !isAdminOrHr && !isFinance && !isManager && hasRole('RECRUITER');

  const loadDashboard = async () => {
    setLoading(true);
    try {
      const endpoint = isAdminOrHr
        ? '/dashboard/admin'
        : isFinance
          ? '/dashboard/finance'
          : isManager
            ? '/dashboard/manager'
            : isRecruiter
              ? '/reports/recruitment'
              : '/dashboard/employee';

      const [dashRes, annRes] = await Promise.all([
        apiClient.get<ApiEnvelope<Record<string, any>>>(endpoint),
        apiClient.get<ApiEnvelope<any[]>>('/announcements').catch(() => ({ data: { data: [] } })),
      ]);
      setData(dashRes.data.data);
      setAnnouncements(annRes.data.data || []);
    } catch (err) {
      notify(extractApiError(err), 'error');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadDashboard();
  }, [user?.id]);

  const handleQuickAttendance = async (action: 'check-in' | 'check-out') => {
    try {
      await apiClient.post(`/attendance/${action}`);
      notify(action === 'check-in' ? 'Checked in successfully.' : 'Checked out successfully.', 'success');
      loadDashboard();
    } catch (err) {
      notify(extractApiError(err), 'error');
    }
  };

  if (loading) {
    return (
      <div className="space-y-4">
        <PageHeader title="Dashboard" subtitle="Loading live metrics from database..." />
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {[1, 2, 3, 4].map((i) => (
            <div key={i} className="h-24 animate-pulse rounded-lg border border-slate-200 bg-white" />
          ))}
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <PageHeader
        title={`Welcome, ${user?.fullName || 'User'}`}
        subtitle={`Role: ${user?.roles.join(', ')} · Live data synchronized with Isolative HRMS`}
        actions={
          !isAdminOrHr && !isFinance && !isManager && !isRecruiter ? (
            <>
              <button
                type="button"
                onClick={() => handleQuickAttendance('check-in')}
                className="rounded-md bg-blue-700 px-4 py-2 text-xs font-medium text-white hover:bg-blue-800 whitespace-nowrap"
              >
                Check In
              </button>
              <button
                type="button"
                onClick={() => handleQuickAttendance('check-out')}
                className="rounded-md border border-slate-300 bg-white px-4 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50 whitespace-nowrap"
              >
                Check Out
              </button>
            </>
          ) : undefined
        }
      />

      {!data ? (
        <EmptyState
          title="No dashboard data loaded"
          description="Verify that the Java Spring Boot backend and MySQL database are running."
          actionLabel="Retry"
          onAction={loadDashboard}
        />
      ) : isAdminOrHr ? (
        <>
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <StatCard label="Total Employees" value={data.totalEmployees ?? 0} hint={`${data.activeEmployees ?? 0} active · ${data.inactiveEmployees ?? 0} inactive`} />
            <StatCard label="Present Today" value={data.presentToday ?? 0} hint={`${data.onLeaveToday ?? 0} on leave · ${data.absentToday ?? 0} absent`} />
            <StatCard label="Pending Leave Approvals" value={data.pendingLeaveApprovals ?? 0} hint="Awaiting manager or HR action" />
            <StatCard label="Open Job Positions" value={data.openJobPositions ?? 0} hint={`${data.totalApplications ?? 0} total applicants`} />
          </div>

          <div className="grid gap-6 lg:grid-cols-2">
            <div className="rounded-lg border border-slate-200 bg-white p-5">
              <h2 className="text-sm font-semibold text-slate-900">Department Employee Distribution</h2>
              <div className="mt-4 h-64">
                {Array.isArray(data.departmentDistribution) && data.departmentDistribution.length > 0 ? (
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart data={data.departmentDistribution}>
                      <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                      <XAxis dataKey="department" tick={{ fontSize: 11 }} />
                      <YAxis allowDecimals={false} tick={{ fontSize: 11 }} />
                      <Tooltip />
                      <Bar dataKey="count" fill="#1d4ed8" radius={[4, 4, 0, 0]} />
                    </BarChart>
                  </ResponsiveContainer>
                ) : (
                  <div className="flex h-full items-center justify-center text-xs text-slate-500">
                    No departments configured yet. <Link to="/departments" className="ml-1 text-blue-700 underline">Create departments</Link>
                  </div>
                )}
              </div>
            </div>

            <div className="rounded-lg border border-slate-200 bg-white p-5">
              <h2 className="text-sm font-semibold text-slate-900">7-Day Attendance Trend</h2>
              <div className="mt-4 h-64">
                <ResponsiveContainer width="100%" height="100%">
                  <AreaChart data={data.attendanceTrend || []}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                    <XAxis dataKey="date" tick={{ fontSize: 11 }} />
                    <YAxis allowDecimals={false} tick={{ fontSize: 11 }} />
                    <Tooltip />
                    <Area type="monotone" dataKey="present" stroke="#1d4ed8" fill="#dbeafe" name="Present" />
                    <Area type="monotone" dataKey="onLeave" stroke="#d97706" fill="#fef3c7" name="On Leave" />
                  </AreaChart>
                </ResponsiveContainer>
              </div>
            </div>
          </div>

          <div className="grid gap-6 lg:grid-cols-3">
            <div className="rounded-lg border border-slate-200 bg-white p-5">
              <h2 className="text-sm font-semibold text-slate-900">Latest Payroll Summary</h2>
              {data.latestPayroll ? (
                <div className="mt-3 space-y-2 text-sm">
                  <div className="flex justify-between"><span className="text-slate-600">Period</span><span className="font-medium">{data.latestPayroll.periodLabel}</span></div>
                  <div className="flex justify-between"><span className="text-slate-600">Status</span><StatusLabel status={data.latestPayroll.status} /></div>
                  <div className="flex justify-between"><span className="text-slate-600">Net Payable</span><span className="font-mono font-semibold tabular-nums">{formatInr(data.latestPayroll.totalNetPay)}</span></div>
                </div>
              ) : (
                <p className="mt-3 text-xs text-slate-500">No payroll runs processed yet.</p>
              )}
            </div>

            <div className="rounded-lg border border-slate-200 bg-white p-5">
              <h2 className="text-sm font-semibold text-slate-900">Birthdays &amp; Anniversaries Today</h2>
              <div className="mt-3 space-y-2 text-xs text-slate-600">
                {(data.upcomingBirthdays || []).map((b: any) => (
                  <div key={b.employeeCode}>Birthday: <span className="font-medium text-slate-900">{b.fullName}</span></div>
                ))}
                {(data.workAnniversaries || []).map((a: any) => (
                  <div key={a.employeeCode}>Anniversary ({a.years}y): <span className="font-medium text-slate-900">{a.fullName}</span></div>
                ))}
                {(data.upcomingBirthdays || []).length === 0 && (data.workAnniversaries || []).length === 0 && (
                  <p className="text-slate-500">No birthdays or work anniversaries recorded for today.</p>
                )}
              </div>
            </div>

            <div className="rounded-lg border border-slate-200 bg-white p-5">
              <h2 className="text-sm font-semibold text-slate-900">Recent Audit Activity</h2>
              <div className="mt-3 space-y-2 text-xs">
                {(data.recentActivities || []).length === 0 ? (
                  <p className="text-slate-500">No audit events recorded.</p>
                ) : (
                  (data.recentActivities || []).slice(0, 5).map((log: any) => (
                    <div key={log.id} className="border-b border-slate-100 pb-1.5 last:border-0">
                      <div className="font-medium text-slate-800">{log.action}</div>
                      <div className="text-slate-500">{log.actorUsername} · {formatDateTime(log.createdAt)}</div>
                    </div>
                  ))
                )}
              </div>
            </div>
          </div>
        </>
      ) : isFinance ? (
        <>
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <StatCard label="Current Payroll Period" value={data.currentRun?.periodLabel || 'Not Started'} />
            <StatCard label="Gross Salary" value={formatInr(data.currentRun?.totalGross)} />
            <StatCard label="Total Deductions" value={formatInr(data.currentRun?.totalDeductions)} />
            <StatCard label="Net Payable" value={formatInr(data.currentRun?.totalNetPay)} hint={`${data.pendingApprovals ?? 0} runs awaiting approval`} />
          </div>
          <div className="rounded-lg border border-slate-200 bg-white p-5">
            <div className="flex items-center justify-between">
              <h2 className="text-sm font-semibold text-slate-900">Payroll Run History</h2>
              <Link to="/payroll" className="text-xs font-medium text-blue-700 hover:underline">Open Payroll Engine</Link>
            </div>
            <div className="mt-3 overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead className="border-b border-slate-200 text-xs text-slate-500">
                  <tr>
                    <th className="py-2">Period</th>
                    <th className="py-2">Employees</th>
                    <th className="py-2 text-right">Gross</th>
                    <th className="py-2 text-right">Net Pay</th>
                    <th className="py-2">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {(data.payrollHistory || []).map((r: any) => (
                    <tr key={r.id}>
                      <td className="py-2.5 font-medium">{r.periodLabel}</td>
                      <td className="py-2.5 font-mono tabular-nums">{r.totalEmployees}</td>
                      <td className="py-2.5 text-right font-mono tabular-nums">{formatInr(r.totalGross)}</td>
                      <td className="py-2.5 text-right font-mono tabular-nums">{formatInr(r.totalNetPay)}</td>
                      <td className="py-2.5"><StatusLabel status={r.status} /></td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </>
      ) : isManager ? (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <StatCard label="Team Members" value={data.teamSize ?? 0} />
          <StatCard label="Present Today" value={data.presentToday ?? 0} />
          <StatCard label="On Leave Today" value={data.onLeaveToday ?? 0} />
          <StatCard label="Pending Leave Approvals" value={data.pendingApprovals ?? 0} />
        </div>
      ) : isRecruiter ? (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <StatCard label="Open Job Positions" value={data.openJobs ?? 0} />
          <StatCard label="Total Applications" value={data.totalApplications ?? 0} />
          <StatCard label="Interviews Scheduled" value={data.interviewScheduled ?? 0} />
          <StatCard label="Selected Candidates" value={data.selected ?? 0} />
        </div>
      ) : (
        <>
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <StatCard label="Employee Code" value={data.employeeCode || 'Unlinked'} hint={data.department || 'No department'} />
            <StatCard label="Today's Status" value={data.todayAttendance?.status || 'NOT_MARKED'} hint={data.todayAttendance?.checkInTime ? `In: ${formatDateTime(data.todayAttendance.checkInTime)}` : 'No check-in yet'} />
            <StatCard label="Month Attendance Days" value={data.monthlyAttendanceDays ?? 0} />
            <StatCard label="Latest Payslip" value={data.latestPayslipNumber || 'None'} />
          </div>

          <div className="grid gap-6 lg:grid-cols-2">
            <div className="rounded-lg border border-slate-200 bg-white p-5">
              <h2 className="text-sm font-semibold text-slate-900">Available Leave Balances</h2>
              {(data.leaveBalances || []).length === 0 ? (
                <p className="mt-3 text-xs text-slate-500">No leave balances allocated for the current year.</p>
              ) : (
                <div className="mt-3 divide-y divide-slate-100 text-sm">
                  {(data.leaveBalances || []).map((b: any) => (
                    <div key={b.id} className="flex items-center justify-between py-2">
                      <span>{b.leaveType?.name}</span>
                      <span className="font-mono font-semibold tabular-nums">{b.availableDays} days</span>
                    </div>
                  ))}
                </div>
              )}
            </div>

            <div className="rounded-lg border border-slate-200 bg-white p-5">
              <div className="flex items-center justify-between">
                <h2 className="text-sm font-semibold text-slate-900">Quick Payslip Access</h2>
                <Link to="/payslips" className="text-xs font-medium text-blue-700 hover:underline">All Payslips</Link>
              </div>
              {data.latestPayslipId ? (
                <div className="mt-4 flex items-center justify-between rounded-md border border-slate-200 p-3">
                  <span className="font-mono text-sm font-medium">{data.latestPayslipNumber}</span>
                  <button
                    type="button"
                    onClick={() => downloadAuthenticatedBlob(`/payroll/payslips/${data.latestPayslipId}/download`, `${data.latestPayslipNumber}.pdf`)}
                    className="rounded-md bg-blue-700 px-3 py-1.5 text-xs font-medium text-white hover:bg-blue-800"
                  >
                    Download PDF
                  </button>
                </div>
              ) : (
                <p className="mt-3 text-xs text-slate-500">No finalized payslips issued yet.</p>
              )}
            </div>
          </div>
        </>
      )}

      {announcements.length > 0 && (
        <div className="rounded-lg border border-slate-200 bg-white p-5">
          <h2 className="text-sm font-semibold text-slate-900">Company Announcements</h2>
          <div className="mt-3 divide-y divide-slate-100">
            {announcements.slice(0, 4).map((a) => (
              <div key={a.id} className="py-3 first:pt-0 last:pb-0">
                <div className="text-sm font-medium text-slate-900">{a.title}</div>
                <p className="mt-1 text-xs text-slate-600">{a.content}</p>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
