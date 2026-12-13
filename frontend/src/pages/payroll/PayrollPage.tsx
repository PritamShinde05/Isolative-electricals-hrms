import React, { useEffect, useState } from 'react';
import { CheckCircle2, Eye, Lock, Plus } from 'lucide-react';
import { useToast } from '../../context/ToastContext';
import { apiClient, extractApiError } from '../../services/api';
import { ConfirmDialog, EmptyState, formatInr, Modal, PageHeader, StatusLabel } from '../../components/ui/DataPrimitives';
import type { ApiEnvelope, EmployeeSummary, PageResult } from '../../types/hrms';

interface PayrollRunItem {
  id: number;
  payrollYear: number;
  payrollMonth: number;
  periodLabel: string;
  status: string;
  totalEmployees: number;
  totalGross: number;
  totalDeductions: number;
  totalNetPay: number;
}

interface PayrollDetailItem {
  id: number;
  employeeId: number;
  employeeCode: string;
  employeeName: string;
  departmentName: string | null;
  workingDays: number;
  payableDays: number;
  lwpDays: number;
  basicPay: number;
  hraPay: number;
  conveyancePay: number;
  otherAllowancesPay: number;
  overtimePay: number;
  bonusPay: number;
  grossEarnings: number;
  employeePf: number;
  employeeEsi: number;
  professionalTax: number;
  tdsDeduction: number;
  otherDeductions: number;
  totalDeductions: number;
  netSalary: number;
  calculationBreakdown: string;
}

interface SalaryStructureItem {
  id: number;
  employeeId: number;
  employeeCode: string;
  employeeName: string;
  effectiveFrom: string;
  basicSalary: number;
  hra: number;
  conveyanceAllowance: number;
  otherAllowances: number;
  grossMonthlyCtc: number;
  pfApplicable: boolean;
  esiApplicable: boolean;
  ptApplicable: boolean;
}

interface StatutoryRuleItem {
  id: number;
  ruleCode: string;
  ruleName: string;
  effectiveFrom: string;
  employeePfRate: number;
  pfWageCeiling: number;
  esiEmployeeRate: number;
  esiGrossCeiling: number;
  professionalTaxFlat: number;
  tdsAnnualExemption: number;
  tdsFlatRate: number;
}

interface ComponentItem {
  id: number;
  code: string;
  name: string;
  componentType: string;
  calculationMode: string;
  percentageOfBasic: number;
  taxable: boolean;
}

export function PayrollPage() {
  const { notify } = useToast();
  const now = new Date();

  const [tab, setTab] = useState<'runs' | 'structures' | 'rules' | 'components'>('runs');
  const [runs, setRuns] = useState<PayrollRunItem[]>([]);
  const [selectedRun, setSelectedRun] = useState<PayrollRunItem | null>(null);
  const [runDetails, setRunDetails] = useState<PayrollDetailItem[]>([]);
  const [breakdownDetail, setBreakdownDetail] = useState<PayrollDetailItem | null>(null);
  const [structures, setStructures] = useState<SalaryStructureItem[]>([]);
  const [rules, setRules] = useState<StatutoryRuleItem[]>([]);
  const [components, setComponents] = useState<ComponentItem[]>([]);
  const [employees, setEmployees] = useState<EmployeeSummary[]>([]);
  const [loading, setLoading] = useState(true);

  const [procYear, setProcYear] = useState(now.getFullYear());
  const [procMonth, setProcMonth] = useState(now.getMonth() + 1);
  const [confirmLockRun, setConfirmLockRun] = useState<PayrollRunItem | null>(null);

  const [structModal, setStructModal] = useState(false);
  const [structForm, setStructForm] = useState({
    employeeId: '',
    effectiveFrom: now.toISOString().slice(0, 10),
    basicSalary: '25000',
    hra: '10000',
    conveyanceAllowance: '2000',
    otherAllowances: '3000',
    pfApplicable: true,
    esiApplicable: false,
    ptApplicable: true,
    tdsMonthlyOverride: '',
    statutoryRuleId: '',
    reason: 'Initial compensation structure',
  });

  const [ruleModal, setRuleModal] = useState(false);
  const [ruleForm, setRuleForm] = useState({
    ruleCode: 'IN-FY26',
    ruleName: 'India Statutory Compliance Standard',
    effectiveFrom: now.toISOString().slice(0, 10),
    employeePfRate: '0.12',
    employerPfRate: '0.12',
    pfWageCeiling: '15000',
    esiEmployeeRate: '0.0075',
    esiEmployerRate: '0.0325',
    esiGrossCeiling: '21000',
    professionalTaxFlat: '200',
    professionalTaxThreshold: '10000',
    tdsAnnualExemption: '700000',
    tdsFlatRate: '0.10',
    notes: 'Configured by Finance',
  });

  const [compModal, setCompModal] = useState(false);
  const [compForm, setCompForm] = useState({
    code: '',
    name: '',
    componentType: 'EARNING',
    calculationMode: 'FIXED',
    percentageOfBasic: '0',
    taxable: true,
  });

  const [adjModal, setAdjModal] = useState(false);
  const [adjForm, setAdjForm] = useState({
    payrollRunId: '',
    employeeId: '',
    adjustmentType: 'BONUS',
    amount: '0',
    reason: '',
  });

  const loadAll = async () => {
    setLoading(true);
    try {
      const [hRes, stRes, rRes, cRes, eRes] = await Promise.all([
        apiClient.get<ApiEnvelope<PayrollRunItem[]>>('/payroll/history'),
        apiClient.get<ApiEnvelope<SalaryStructureItem[]>>('/payroll/structures'),
        apiClient.get<ApiEnvelope<StatutoryRuleItem[]>>('/payroll/statutory-rules'),
        apiClient.get<ApiEnvelope<ComponentItem[]>>('/payroll/components'),
        apiClient.get<ApiEnvelope<PageResult<EmployeeSummary>>>('/employees', { params: { activeOnly: true, size: 100 } }),
      ]);
      const runList = hRes.data.data || [];
      setRuns(runList);
      setStructures(stRes.data.data || []);
      setRules(rRes.data.data || []);
      setComponents(cRes.data.data || []);
      setEmployees(eRes.data.data.content || []);

      if (runList.length > 0) {
        const target = selectedRun ? runList.find((x) => x.id === selectedRun.id) || runList[0] : runList[0];
        setSelectedRun(target);
        const detRes = await apiClient.get<ApiEnvelope<PayrollDetailItem[]>>(`/payroll/runs/${target.id}/details`);
        setRunDetails(detRes.data.data || []);
      } else {
        setSelectedRun(null);
        setRunDetails([]);
      }
    } catch (err) {
      notify(extractApiError(err), 'error');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadAll();
  }, []);

  const selectRun = async (run: PayrollRunItem) => {
    setSelectedRun(run);
    try {
      const detRes = await apiClient.get<ApiEnvelope<PayrollDetailItem[]>>(`/payroll/runs/${run.id}/details`);
      setRunDetails(detRes.data.data || []);
    } catch (err) {
      notify(extractApiError(err), 'error');
    }
  };

  const handleProcessPayroll = async () => {
    try {
      await apiClient.post('/payroll/process', { year: procYear, month: procMonth });
      notify('Monthly payroll processed and calculated.', 'success');
      loadAll();
    } catch (err) {
      notify(extractApiError(err), 'error');
    }
  };

  const handleAdvanceStatus = async (run: PayrollRunItem, status: string) => {
    try {
      await apiClient.put(`/payroll/runs/${run.id}/status`, null, { params: { status } });
      notify(`Payroll run moved to ${status}.`, 'success');
      setConfirmLockRun(null);
      loadAll();
    } catch (err) {
      notify(extractApiError(err), 'error');
    }
  };

  const handleSaveStructure = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await apiClient.post('/payroll/structures', {
        employeeId: Number(structForm.employeeId),
        effectiveFrom: structForm.effectiveFrom,
        basicSalary: Number(structForm.basicSalary),
        hra: Number(structForm.hra),
        conveyanceAllowance: Number(structForm.conveyanceAllowance),
        otherAllowances: Number(structForm.otherAllowances),
        pfApplicable: structForm.pfApplicable,
        esiApplicable: structForm.esiApplicable,
        ptApplicable: structForm.ptApplicable,
        tdsMonthlyOverride: structForm.tdsMonthlyOverride ? Number(structForm.tdsMonthlyOverride) : null,
        statutoryRuleId: structForm.statutoryRuleId ? Number(structForm.statutoryRuleId) : null,
        reason: structForm.reason,
      });
      notify('Salary structure saved.', 'success');
      setStructModal(false);
      loadAll();
    } catch (err) {
      notify(extractApiError(err), 'error');
    }
  };

  const handleSaveRule = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await apiClient.post('/payroll/statutory-rules', {
        ruleCode: ruleForm.ruleCode,
        ruleName: ruleForm.ruleName,
        effectiveFrom: ruleForm.effectiveFrom,
        employeePfRate: Number(ruleForm.employeePfRate),
        employerPfRate: Number(ruleForm.employerPfRate),
        pfWageCeiling: Number(ruleForm.pfWageCeiling),
        esiEmployeeRate: Number(ruleForm.esiEmployeeRate),
        esiEmployerRate: Number(ruleForm.esiEmployerRate),
        esiGrossCeiling: Number(ruleForm.esiGrossCeiling),
        professionalTaxFlat: Number(ruleForm.professionalTaxFlat),
        professionalTaxThreshold: Number(ruleForm.professionalTaxThreshold),
        tdsAnnualExemption: Number(ruleForm.tdsAnnualExemption),
        tdsFlatRate: Number(ruleForm.tdsFlatRate),
        notes: ruleForm.notes,
      });
      notify('Statutory rule created.', 'success');
      setRuleModal(false);
      loadAll();
    } catch (err) {
      notify(extractApiError(err), 'error');
    }
  };

  const handleSaveComponent = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await apiClient.post('/payroll/components', {
        ...compForm,
        percentageOfBasic: Number(compForm.percentageOfBasic || 0),
      });
      notify('Salary component saved.', 'success');
      setCompModal(false);
      setCompForm({ code: '', name: '', componentType: 'EARNING', calculationMode: 'FIXED', percentageOfBasic: '0', taxable: true });
      loadAll();
    } catch (err) {
      notify(extractApiError(err), 'error');
    }
  };

  const handleAddAdjustment = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await apiClient.post('/payroll/adjustments', {
        payrollRunId: Number(adjForm.payrollRunId),
        employeeId: Number(adjForm.employeeId),
        adjustmentType: adjForm.adjustmentType,
        amount: Number(adjForm.amount),
        reason: adjForm.reason,
      });
      notify('Payroll adjustment recorded. Re-run payroll calculation to apply.', 'success');
      setAdjModal(false);
      loadAll();
    } catch (err) {
      notify(extractApiError(err), 'error');
    }
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="Payroll Engine & Statutory Compliance"
        subtitle="Manage salary structures, configurable PF/ESI/PT/TDS rules, monthly payroll runs, adjustments, and PDF payslip generation"
        actions={
          <div className="flex flex-wrap items-center gap-2">
            <select value={procMonth} onChange={(e) => setProcMonth(Number(e.target.value))} className="rounded-md border border-slate-300 bg-white px-2.5 py-2 text-xs">
              {Array.from({ length: 12 }, (_, idx) => idx + 1).map((m) => (
                <option key={m} value={m}>{new Date(2025, m - 1, 1).toLocaleString('en-IN', { month: 'short' })}</option>
              ))}
            </select>
            <input type="number" value={procYear} onChange={(e) => setProcYear(Number(e.target.value))} className="w-20 rounded-md border border-slate-300 bg-white px-2.5 py-2 font-mono text-xs" />
            <button type="button" onClick={handleProcessPayroll} className="rounded-md bg-blue-700 px-3.5 py-2 text-xs font-medium text-white hover:bg-blue-800 whitespace-nowrap">
              Run Payroll Calculation
            </button>
          </div>
        }
      />

      <div className="flex flex-wrap gap-1 border-b border-slate-200">
        {[
          { key: 'runs', label: `Payroll Runs (${runs.length})` },
          { key: 'structures', label: `Salary Structures (${structures.length})` },
          { key: 'rules', label: `Statutory Rules (${rules.length})` },
          { key: 'components', label: `Salary Components (${components.length})` },
        ].map((t) => (
          <button
            key={t.key}
            type="button"
            onClick={() => setTab(t.key as any)}
            className={`border-b-2 px-4 py-2.5 text-sm font-medium whitespace-nowrap ${
              tab === t.key ? 'border-blue-700 text-blue-700' : 'border-transparent text-slate-600'
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>

      {loading ? (
        <div className="h-48 animate-pulse rounded-lg border border-slate-200 bg-white" />
      ) : tab === 'runs' ? (
        <div className="space-y-6">
          {runs.length === 0 ? (
            <EmptyState title="No payroll runs generated" description="Configure statutory rules and employee salary structures first, then run monthly payroll above." />
          ) : (
            <>
              <div className="overflow-x-auto rounded-lg border border-slate-200 bg-white">
                <table className="w-full text-left text-sm">
                  <thead className="border-b border-slate-200 bg-slate-50 text-xs font-semibold text-slate-600">
                    <tr>
                      <th className="px-4 py-3">Period</th>
                      <th className="px-4 py-3">Employees</th>
                      <th className="px-4 py-3 text-right">Gross</th>
                      <th className="px-4 py-3 text-right">Deductions</th>
                      <th className="px-4 py-3 text-right">Net Pay</th>
                      <th className="px-4 py-3">Status</th>
                      <th className="px-4 py-3 text-right">Workflow</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {runs.map((r) => (
                      <tr key={r.id} onClick={() => selectRun(r)} className={`cursor-pointer ${selectedRun?.id === r.id ? 'bg-blue-50/50' : 'hover:bg-slate-50'}`}>
                        <td className="px-4 py-3 font-medium text-slate-900">{r.periodLabel}</td>
                        <td className="px-4 py-3 font-mono tabular-nums">{r.totalEmployees}</td>
                        <td className="px-4 py-3 text-right font-mono tabular-nums">{formatInr(r.totalGross)}</td>
                        <td className="px-4 py-3 text-right font-mono tabular-nums">{formatInr(r.totalDeductions)}</td>
                        <td className="px-4 py-3 text-right font-mono font-semibold tabular-nums">{formatInr(r.totalNetPay)}</td>
                        <td className="px-4 py-3"><StatusLabel status={r.status} /></td>
                        <td className="px-4 py-3 text-right" onClick={(e) => e.stopPropagation()}>
                          <div className="inline-flex gap-1.5">
                            {r.status !== 'LOCKED' && (
                              <button
                                type="button"
                                onClick={() => {
                                  setAdjForm({ payrollRunId: String(r.id), employeeId: '', adjustmentType: 'BONUS', amount: '0', reason: '' });
                                  setAdjModal(true);
                                }}
                                className="rounded border border-slate-300 bg-white px-2.5 py-1 text-xs font-medium text-slate-700 hover:bg-slate-50"
                              >
                                + Adjustment
                              </button>
                            )}
                            {r.status === 'CALCULATED' && (
                              <button type="button" onClick={() => handleAdvanceStatus(r, 'APPROVED')} className="inline-flex items-center gap-1 rounded bg-emerald-700 px-2.5 py-1 text-xs font-medium text-white hover:bg-emerald-800">
                                <CheckCircle2 className="h-3.5 w-3.5" /> Approve
                              </button>
                            )}
                            {(r.status === 'REVIEWED' || r.status === 'APPROVED') && (
                              <button type="button" onClick={() => setConfirmLockRun(r)} className="inline-flex items-center gap-1 rounded bg-slate-900 px-2.5 py-1 text-xs font-medium text-white hover:bg-slate-800">
                                <Lock className="h-3.5 w-3.5" /> Lock &amp; Issue Payslips
                              </button>
                            )}
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              {selectedRun && (
                <div className="rounded-lg border border-slate-200 bg-white">
                  <div className="border-b border-slate-200 px-5 py-3.5 text-sm font-semibold text-slate-900">
                    Employee Salary Line Items · {selectedRun.periodLabel}
                  </div>
                  <div className="overflow-x-auto">
                    <table className="w-full text-left text-xs">
                      <thead className="border-b border-slate-200 bg-slate-50 text-slate-600">
                        <tr>
                          <th className="px-4 py-2.5">Employee</th>
                          <th className="px-4 py-2.5">Payable / LWP</th>
                          <th className="px-4 py-2.5 text-right">Gross</th>
                          <th className="px-4 py-2.5 text-right">PF / ESI</th>
                          <th className="px-4 py-2.5 text-right">PT / TDS</th>
                          <th className="px-4 py-2.5 text-right">Net Pay</th>
                          <th className="px-4 py-2.5 text-right">Breakdown</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100">
                        {runDetails.map((d) => (
                          <tr key={d.id}>
                            <td className="px-4 py-2.5">
                              <div className="font-medium text-slate-900">{d.employeeName}</div>
                              <div className="font-mono text-slate-500">{d.employeeCode}</div>
                            </td>
                            <td className="px-4 py-2.5 font-mono tabular-nums">{d.payableDays}/{d.workingDays} (LWP {d.lwpDays})</td>
                            <td className="px-4 py-2.5 text-right font-mono tabular-nums">{formatInr(d.grossEarnings)}</td>
                            <td className="px-4 py-2.5 text-right font-mono tabular-nums">{formatInr(d.employeePf + d.employeeEsi)}</td>
                            <td className="px-4 py-2.5 text-right font-mono tabular-nums">{formatInr(d.professionalTax + d.tdsDeduction)}</td>
                            <td className="px-4 py-2.5 text-right font-mono font-semibold tabular-nums">{formatInr(d.netSalary)}</td>
                            <td className="px-4 py-2.5 text-right">
                              <button type="button" onClick={() => setBreakdownDetail(d)} className="inline-flex items-center gap-1 text-blue-700 hover:underline">
                                <Eye className="h-3.5 w-3.5" /> Trace
                              </button>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>
              )}
            </>
          )}
        </div>
      ) : tab === 'structures' ? (
        <div className="space-y-4">
          <div className="flex justify-end">
            <button type="button" onClick={() => setStructModal(true)} className="inline-flex items-center gap-1.5 rounded-md bg-blue-700 px-3.5 py-2 text-xs font-medium text-white hover:bg-blue-800">
              <Plus className="h-4 w-4" /> Assign Salary Structure
            </button>
          </div>
          {structures.length === 0 ? (
            <EmptyState title="No salary structures assigned" description="Assign basic, HRA, allowances, and statutory flags for each employee before running payroll." actionLabel="Assign Salary Structure" onAction={() => setStructModal(true)} />
          ) : (
            <div className="overflow-x-auto rounded-lg border border-slate-200 bg-white">
              <table className="w-full text-left text-sm">
                <thead className="border-b border-slate-200 bg-slate-50 text-xs text-slate-600">
                  <tr>
                    <th className="px-4 py-3">Employee</th>
                    <th className="px-4 py-3">Effective From</th>
                    <th className="px-4 py-3 text-right">Basic</th>
                    <th className="px-4 py-3 text-right">HRA</th>
                    <th className="px-4 py-3 text-right">Allowances</th>
                    <th className="px-4 py-3 text-right">Gross Monthly</th>
                    <th className="px-4 py-3">Statutory</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {structures.map((s) => (
                    <tr key={s.id}>
                      <td className="px-4 py-3 font-medium">{s.employeeName} <span className="font-mono text-xs text-slate-500">({s.employeeCode})</span></td>
                      <td className="px-4 py-3 font-mono text-xs">{s.effectiveFrom}</td>
                      <td className="px-4 py-3 text-right font-mono tabular-nums">{formatInr(s.basicSalary)}</td>
                      <td className="px-4 py-3 text-right font-mono tabular-nums">{formatInr(s.hra)}</td>
                      <td className="px-4 py-3 text-right font-mono tabular-nums">{formatInr(s.conveyanceAllowance + s.otherAllowances)}</td>
                      <td className="px-4 py-3 text-right font-mono font-semibold tabular-nums">{formatInr(s.grossMonthlyCtc)}</td>
                      <td className="px-4 py-3 text-xs text-slate-600">
                        {[s.pfApplicable ? 'PF' : null, s.esiApplicable ? 'ESI' : null, s.ptApplicable ? 'PT' : null].filter(Boolean).join(', ') || 'None'}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      ) : tab === 'rules' ? (
        <div className="space-y-4">
          <div className="flex justify-end">
            <button type="button" onClick={() => setRuleModal(true)} className="inline-flex items-center gap-1.5 rounded-md bg-blue-700 px-3.5 py-2 text-xs font-medium text-white hover:bg-blue-800">
              <Plus className="h-4 w-4" /> Create Statutory Rule
            </button>
          </div>
          {rules.length === 0 ? (
            <EmptyState title="No statutory rules defined" description="Define PF, ESI, Professional Tax, and TDS computation rules used by the payroll engine." actionLabel="Create Statutory Rule" onAction={() => setRuleModal(true)} />
          ) : (
            <div className="grid gap-4 lg:grid-cols-2">
              {rules.map((r) => (
                <div key={r.id} className="rounded-lg border border-slate-200 bg-white p-5 text-xs">
                  <div className="flex items-center justify-between">
                    <span className="text-sm font-semibold text-slate-900">{r.ruleName}</span>
                    <span className="font-mono text-slate-500">{r.ruleCode}</span>
                  </div>
                  <div className="mt-2 grid grid-cols-2 gap-2 text-slate-600">
                    <div>PF Employee: <span className="font-mono">{(Number(r.employeePfRate) * 100).toFixed(2)}%</span> (Cap {formatInr(r.pfWageCeiling)})</div>
                    <div>ESI Employee: <span className="font-mono">{(Number(r.esiEmployeeRate) * 100).toFixed(2)}%</span> (Cap {formatInr(r.esiGrossCeiling)})</div>
                    <div>Prof. Tax Flat: <span className="font-mono">{formatInr(r.professionalTaxFlat)}</span></div>
                    <div>TDS Exemption: <span className="font-mono">{formatInr(r.tdsAnnualExemption)}</span> @ {(Number(r.tdsFlatRate) * 100).toFixed(2)}%</div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      ) : (
        <div className="space-y-4">
          <div className="flex justify-end">
            <button type="button" onClick={() => setCompModal(true)} className="inline-flex items-center gap-1.5 rounded-md bg-blue-700 px-3.5 py-2 text-xs font-medium text-white hover:bg-blue-800">
              <Plus className="h-4 w-4" /> Add Component
            </button>
          </div>
          {components.length === 0 ? (
            <EmptyState title="No salary components cataloged" description="Define earning and deduction heads for payroll reporting." actionLabel="Add Component" onAction={() => setCompModal(true)} />
          ) : (
            <div className="overflow-x-auto rounded-lg border border-slate-200 bg-white">
              <table className="w-full text-left text-sm">
                <thead className="border-b border-slate-200 bg-slate-50 text-xs text-slate-600">
                  <tr>
                    <th className="px-4 py-3">Code</th>
                    <th className="px-4 py-3">Name</th>
                    <th className="px-4 py-3">Type</th>
                    <th className="px-4 py-3">Mode</th>
                    <th className="px-4 py-3">Taxable</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {components.map((c) => (
                    <tr key={c.id}>
                      <td className="px-4 py-3 font-mono text-xs">{c.code}</td>
                      <td className="px-4 py-3 font-medium">{c.name}</td>
                      <td className="px-4 py-3 text-xs">{c.componentType}</td>
                      <td className="px-4 py-3 text-xs">{c.calculationMode}</td>
                      <td className="px-4 py-3 text-xs">{c.taxable ? 'Yes' : 'No'}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}

      <Modal open={!!breakdownDetail} title={`Payroll Calculation Breakdown · ${breakdownDetail?.employeeName || ''}`} onClose={() => setBreakdownDetail(null)}>
        <pre className="whitespace-pre-wrap rounded-md border border-slate-200 bg-slate-50 p-4 font-mono text-xs text-slate-800">
          {breakdownDetail?.calculationBreakdown}
        </pre>
      </Modal>

      <ConfirmDialog
        open={!!confirmLockRun}
        title="Lock Payroll Run & Generate PDF Payslips?"
        message={`Locking ${confirmLockRun?.periodLabel || ''} finalizes all figures, generates downloadable PDF payslips in the secure vault, and blocks any further edits or adjustments.`}
        confirmLabel="Lock & Generate Payslips"
        onCancel={() => setConfirmLockRun(null)}
        onConfirm={() => confirmLockRun && handleAdvanceStatus(confirmLockRun, 'LOCKED')}
      />

      <Modal open={structModal} title="Assign Employee Salary Structure" onClose={() => setStructModal(false)} maxWidth="max-w-xl">
        <form onSubmit={handleSaveStructure} className="grid gap-3 sm:grid-cols-2">
          <div>
            <label className="block text-xs font-medium text-slate-700">Employee *</label>
            <select required value={structForm.employeeId} onChange={(e) => setStructForm({ ...structForm, employeeId: e.target.value })} className="mt-1 w-full rounded-md border border-slate-300 px-3 py-2 text-sm">
              <option value="">Select employee</option>
              {employees.map((e) => <option key={e.id} value={e.id}>{e.employeeCode} · {e.fullName}</option>)}
            </select>
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-700">Effective From *</label>
            <input type="date" required value={structForm.effectiveFrom} onChange={(e) => setStructForm({ ...structForm, effectiveFrom: e.target.value })} className="mt-1 w-full rounded-md border border-slate-300 px-3 py-2 text-sm" />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-700">Basic Salary (INR) *</label>
            <input type="number" step="0.01" required value={structForm.basicSalary} onChange={(e) => setStructForm({ ...structForm, basicSalary: e.target.value })} className="mt-1 w-full rounded-md border border-slate-300 px-3 py-2 text-sm" />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-700">HRA (INR) *</label>
            <input type="number" step="0.01" required value={structForm.hra} onChange={(e) => setStructForm({ ...structForm, hra: e.target.value })} className="mt-1 w-full rounded-md border border-slate-300 px-3 py-2 text-sm" />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-700">Conveyance Allowance *</label>
            <input type="number" step="0.01" required value={structForm.conveyanceAllowance} onChange={(e) => setStructForm({ ...structForm, conveyanceAllowance: e.target.value })} className="mt-1 w-full rounded-md border border-slate-300 px-3 py-2 text-sm" />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-700">Other Allowances *</label>
            <input type="number" step="0.01" required value={structForm.otherAllowances} onChange={(e) => setStructForm({ ...structForm, otherAllowances: e.target.value })} className="mt-1 w-full rounded-md border border-slate-300 px-3 py-2 text-sm" />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-700">Statutory Rule</label>
            <select value={structForm.statutoryRuleId} onChange={(e) => setStructForm({ ...structForm, statutoryRuleId: e.target.value })} className="mt-1 w-full rounded-md border border-slate-300 px-3 py-2 text-sm">
              <option value="">Latest Active Rule</option>
              {rules.map((r) => <option key={r.id} value={r.id}>{r.ruleName}</option>)}
            </select>
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-700">Monthly TDS Override (Optional)</label>
            <input type="number" step="0.01" value={structForm.tdsMonthlyOverride} onChange={(e) => setStructForm({ ...structForm, tdsMonthlyOverride: e.target.value })} className="mt-1 w-full rounded-md border border-slate-300 px-3 py-2 text-sm" />
          </div>
          <div className="sm:col-span-2 flex gap-5 text-xs text-slate-700">
            <label className="flex items-center gap-1.5"><input type="checkbox" checked={structForm.pfApplicable} onChange={(e) => setStructForm({ ...structForm, pfApplicable: e.target.checked })} /> PF Applicable</label>
            <label className="flex items-center gap-1.5"><input type="checkbox" checked={structForm.esiApplicable} onChange={(e) => setStructForm({ ...structForm, esiApplicable: e.target.checked })} /> ESI Applicable</label>
            <label className="flex items-center gap-1.5"><input type="checkbox" checked={structForm.ptApplicable} onChange={(e) => setStructForm({ ...structForm, ptApplicable: e.target.checked })} /> Prof. Tax Applicable</label>
          </div>
          <div className="sm:col-span-2 flex justify-end gap-2 pt-2">
            <button type="button" onClick={() => setStructModal(false)} className="rounded-md border border-slate-300 px-4 py-2 text-sm">Cancel</button>
            <button type="submit" className="rounded-md bg-blue-700 px-4 py-2 text-sm font-medium text-white hover:bg-blue-800">Save Structure</button>
          </div>
        </form>
      </Modal>

      <Modal open={ruleModal} title="Create Statutory Compliance Rule" onClose={() => setRuleModal(false)} maxWidth="max-w-xl">
        <form onSubmit={handleSaveRule} className="grid gap-3 sm:grid-cols-2">
          <div>
            <label className="block text-xs font-medium text-slate-700">Rule Code *</label>
            <input required value={ruleForm.ruleCode} onChange={(e) => setRuleForm({ ...ruleForm, ruleCode: e.target.value })} className="mt-1 w-full rounded-md border border-slate-300 px-3 py-2 text-sm" />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-700">Rule Name *</label>
            <input required value={ruleForm.ruleName} onChange={(e) => setRuleForm({ ...ruleForm, ruleName: e.target.value })} className="mt-1 w-full rounded-md border border-slate-300 px-3 py-2 text-sm" />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-700">Employee PF Rate (decimal, e.g. 0.12 = 12%)</label>
            <input type="number" step="0.0001" required value={ruleForm.employeePfRate} onChange={(e) => setRuleForm({ ...ruleForm, employeePfRate: e.target.value })} className="mt-1 w-full rounded-md border border-slate-300 px-3 py-2 text-sm" />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-700">PF Wage Ceiling (INR)</label>
            <input type="number" step="0.01" required value={ruleForm.pfWageCeiling} onChange={(e) => setRuleForm({ ...ruleForm, pfWageCeiling: e.target.value })} className="mt-1 w-full rounded-md border border-slate-300 px-3 py-2 text-sm" />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-700">ESI Employee Rate (decimal, e.g. 0.0075 = 0.75%)</label>
            <input type="number" step="0.0001" required value={ruleForm.esiEmployeeRate} onChange={(e) => setRuleForm({ ...ruleForm, esiEmployeeRate: e.target.value })} className="mt-1 w-full rounded-md border border-slate-300 px-3 py-2 text-sm" />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-700">ESI Gross Ceiling (INR)</label>
            <input type="number" step="0.01" required value={ruleForm.esiGrossCeiling} onChange={(e) => setRuleForm({ ...ruleForm, esiGrossCeiling: e.target.value })} className="mt-1 w-full rounded-md border border-slate-300 px-3 py-2 text-sm" />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-700">Professional Tax Flat (INR)</label>
            <input type="number" step="0.01" required value={ruleForm.professionalTaxFlat} onChange={(e) => setRuleForm({ ...ruleForm, professionalTaxFlat: e.target.value })} className="mt-1 w-full rounded-md border border-slate-300 px-3 py-2 text-sm" />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-700">TDS Annual Exemption (INR)</label>
            <input type="number" step="0.01" required value={ruleForm.tdsAnnualExemption} onChange={(e) => setRuleForm({ ...ruleForm, tdsAnnualExemption: e.target.value })} className="mt-1 w-full rounded-md border border-slate-300 px-3 py-2 text-sm" />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-700">TDS Flat Rate (decimal, e.g. 0.10 = 10%)</label>
            <input type="number" step="0.0001" required value={ruleForm.tdsFlatRate} onChange={(e) => setRuleForm({ ...ruleForm, tdsFlatRate: e.target.value })} className="mt-1 w-full rounded-md border border-slate-300 px-3 py-2 text-sm" />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-700">Effective From *</label>
            <input type="date" required value={ruleForm.effectiveFrom} onChange={(e) => setRuleForm({ ...ruleForm, effectiveFrom: e.target.value })} className="mt-1 w-full rounded-md border border-slate-300 px-3 py-2 text-sm" />
          </div>
          <div className="sm:col-span-2 flex justify-end gap-2 pt-2">
            <button type="button" onClick={() => setRuleModal(false)} className="rounded-md border border-slate-300 px-4 py-2 text-sm">Cancel</button>
            <button type="submit" className="rounded-md bg-blue-700 px-4 py-2 text-sm font-medium text-white hover:bg-blue-800">Save Statutory Rule</button>
          </div>
        </form>
      </Modal>

      <Modal open={compModal} title="Add Salary Component" onClose={() => setCompModal(false)}>
        <form onSubmit={handleSaveComponent} className="space-y-3">
          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <label className="block text-xs font-medium text-slate-700">Code *</label>
              <input required value={compForm.code} onChange={(e) => setCompForm({ ...compForm, code: e.target.value })} className="mt-1 w-full rounded-md border border-slate-300 px-3 py-2 text-sm" />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700">Name *</label>
              <input required value={compForm.name} onChange={(e) => setCompForm({ ...compForm, name: e.target.value })} className="mt-1 w-full rounded-md border border-slate-300 px-3 py-2 text-sm" />
            </div>
          </div>
          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <label className="block text-xs font-medium text-slate-700">Type</label>
              <select value={compForm.componentType} onChange={(e) => setCompForm({ ...compForm, componentType: e.target.value })} className="mt-1 w-full rounded-md border border-slate-300 px-3 py-2 text-sm">
                <option value="EARNING">EARNING</option>
                <option value="DEDUCTION">DEDUCTION</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700">Mode</label>
              <select value={compForm.calculationMode} onChange={(e) => setCompForm({ ...compForm, calculationMode: e.target.value })} className="mt-1 w-full rounded-md border border-slate-300 px-3 py-2 text-sm">
                <option value="FIXED">FIXED</option>
                <option value="PERCENT_OF_BASIC">PERCENT OF BASIC</option>
              </select>
            </div>
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <button type="button" onClick={() => setCompModal(false)} className="rounded-md border border-slate-300 px-4 py-2 text-sm">Cancel</button>
            <button type="submit" className="rounded-md bg-blue-700 px-4 py-2 text-sm font-medium text-white hover:bg-blue-800">Save Component</button>
          </div>
        </form>
      </Modal>

      <Modal open={adjModal} title="Record Payroll Adjustment" onClose={() => setAdjModal(false)}>
        <form onSubmit={handleAddAdjustment} className="space-y-3">
          <div>
            <label className="block text-xs font-medium text-slate-700">Employee *</label>
            <select required value={adjForm.employeeId} onChange={(e) => setAdjForm({ ...adjForm, employeeId: e.target.value })} className="mt-1 w-full rounded-md border border-slate-300 px-3 py-2 text-sm">
              <option value="">Select employee</option>
              {employees.map((e) => <option key={e.id} value={e.id}>{e.employeeCode} · {e.fullName}</option>)}
            </select>
          </div>
          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <label className="block text-xs font-medium text-slate-700">Type *</label>
              <select value={adjForm.adjustmentType} onChange={(e) => setAdjForm({ ...adjForm, adjustmentType: e.target.value })} className="mt-1 w-full rounded-md border border-slate-300 px-3 py-2 text-sm">
                <option value="BONUS">BONUS</option>
                <option value="REIMBURSEMENT">REIMBURSEMENT</option>
                <option value="DEDUCTION">DEDUCTION</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700">Amount (INR) *</label>
              <input type="number" step="0.01" required value={adjForm.amount} onChange={(e) => setAdjForm({ ...adjForm, amount: e.target.value })} className="mt-1 w-full rounded-md border border-slate-300 px-3 py-2 text-sm" />
            </div>
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-700">Reason *</label>
            <input required value={adjForm.reason} onChange={(e) => setAdjForm({ ...adjForm, reason: e.target.value })} className="mt-1 w-full rounded-md border border-slate-300 px-3 py-2 text-sm" />
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <button type="button" onClick={() => setAdjModal(false)} className="rounded-md border border-slate-300 px-4 py-2 text-sm">Cancel</button>
            <button type="submit" className="rounded-md bg-blue-700 px-4 py-2 text-sm font-medium text-white hover:bg-blue-800">Add Adjustment</button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
