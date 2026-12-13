import React, { useEffect, useState } from 'react';
import { Plus, Target } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { useToast } from '../../context/ToastContext';
import { apiClient, extractApiError } from '../../services/api';
import { EmptyState, Modal, PageHeader, StatusLabel } from '../../components/ui/DataPrimitives';
import type { ApiEnvelope, EmployeeSummary, PageResult } from '../../types/hrms';

interface CycleItem {
  id: number;
  name: string;
  cycleType: string;
  startDate: string;
  endDate: string;
  selfWeightPercent: number;
  managerWeightPercent: number;
  status: string;
}

interface GoalItem {
  id: number;
  cycleId: number;
  cycleName: string;
  employeeId: number;
  employeeName: string;
  title: string;
  kpiMetric: string;
  targetValue: string;
  weightPercent: number;
  progressPercent: number;
  status: string;
}

interface ReviewItem {
  id: number;
  cycleId: number;
  cycleName: string;
  employeeId: number;
  employeeCode: string;
  employeeName: string;
  selfRating: number | null;
  selfComments: string | null;
  managerRating: number | null;
  managerComments: string | null;
  finalRating: number | null;
  improvementPlan: string | null;
  status: string;
}

export function PerformancePage() {
  const { hasRole } = useAuth();
  const { notify } = useToast();
  const isHrOrAdmin = hasRole('SUPER_ADMIN', 'HR_MANAGER');
  const isManagerOrHr = hasRole('SUPER_ADMIN', 'HR_MANAGER', 'DEPARTMENT_MANAGER');

  const [cycles, setCycles] = useState<CycleItem[]>([]);
  const [selectedCycleId, setSelectedCycleId] = useState<string>('');
  const [myGoals, setMyGoals] = useState<GoalItem[]>([]);
  const [teamGoals, setTeamGoals] = useState<GoalItem[]>([]);
  const [myReviews, setMyReviews] = useState<ReviewItem[]>([]);
  const [teamReviews, setTeamReviews] = useState<ReviewItem[]>([]);
  const [employees, setEmployees] = useState<EmployeeSummary[]>([]);
  const [loading, setLoading] = useState(true);

  const [cycleModal, setCycleModal] = useState(false);
  const [cycleForm, setCycleForm] = useState({
    name: '',
    cycleType: 'ANNUAL',
    startDate: new Date().toISOString().slice(0, 10),
    endDate: new Date(new Date().getFullYear(), 11, 31).toISOString().slice(0, 10),
    selfWeightPercent: 30,
    managerWeightPercent: 70,
  });

  const [goalModal, setGoalModal] = useState(false);
  const [goalForm, setGoalForm] = useState({
    cycleId: '',
    employeeId: '',
    title: '',
    kpiMetric: '',
    targetValue: '',
    weightPercent: 25,
  });

  const [selfModal, setSelfModal] = useState(false);
  const [selfForm, setSelfForm] = useState({ cycleId: '', selfRating: '4.0', selfComments: '' });

  const [mgrReviewTarget, setMgrReviewTarget] = useState<ReviewItem | null>(null);
  const [mgrForm, setMgrForm] = useState({ managerRating: '4.0', managerComments: '', improvementPlan: '' });

  const loadAll = async () => {
    setLoading(true);
    try {
      const [cRes, mgRes, mrRes] = await Promise.all([
        apiClient.get<ApiEnvelope<CycleItem[]>>('/performance/cycles'),
        apiClient.get<ApiEnvelope<GoalItem[]>>('/performance/goals/my'),
        apiClient.get<ApiEnvelope<ReviewItem[]>>('/performance/reviews/my'),
      ]);
      const cycList = cRes.data.data || [];
      setCycles(cycList);
      setMyGoals(mgRes.data.data || []);
      setMyReviews(mrRes.data.data || []);

      const activeCycle = selectedCycleId || (cycList[0] ? String(cycList[0].id) : '');
      if (activeCycle) {
        setSelectedCycleId(activeCycle);
        if (isManagerOrHr) {
          const [tgRes, trRes, empRes] = await Promise.all([
            apiClient.get<ApiEnvelope<GoalItem[]>>('/performance/goals', { params: { cycleId: activeCycle } }),
            apiClient.get<ApiEnvelope<ReviewItem[]>>('/performance/reviews', { params: { cycleId: activeCycle } }),
            apiClient.get<ApiEnvelope<PageResult<EmployeeSummary>>>('/employees', { params: { activeOnly: true, size: 100 } }),
          ]);
          setTeamGoals(tgRes.data.data || []);
          setTeamReviews(trRes.data.data || []);
          setEmployees(empRes.data.data.content || []);
        }
      }
    } catch (err) {
      notify(extractApiError(err), 'error');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadAll();
  }, [selectedCycleId]);

  const handleCreateCycle = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await apiClient.post('/performance/cycles', {
        ...cycleForm,
        selfWeightPercent: Number(cycleForm.selfWeightPercent),
        managerWeightPercent: Number(cycleForm.managerWeightPercent),
      });
      notify('Performance appraisal cycle created.', 'success');
      setCycleModal(false);
      loadAll();
    } catch (err) {
      notify(extractApiError(err), 'error');
    }
  };

  const handleAssignGoal = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await apiClient.post('/performance/goals', {
        ...goalForm,
        cycleId: Number(goalForm.cycleId),
        employeeId: Number(goalForm.employeeId),
        weightPercent: Number(goalForm.weightPercent),
      });
      notify('KPI goal assigned.', 'success');
      setGoalModal(false);
      loadAll();
    } catch (err) {
      notify(extractApiError(err), 'error');
    }
  };

  const handleUpdateProgress = async (goalId: number, progressPercent: number) => {
    try {
      await apiClient.put(`/performance/goals/${goalId}/progress`, null, { params: { progressPercent } });
      notify('Goal progress updated.', 'success');
      loadAll();
    } catch (err) {
      notify(extractApiError(err), 'error');
    }
  };

  const handleSelfAssessment = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await apiClient.post('/performance/reviews/self-assessment', {
        cycleId: Number(selfForm.cycleId),
        selfRating: Number(selfForm.selfRating),
        selfComments: selfForm.selfComments,
      });
      notify('Self-assessment submitted.', 'success');
      setSelfModal(false);
      loadAll();
    } catch (err) {
      notify(extractApiError(err), 'error');
    }
  };

  const handleManagerReview = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!mgrReviewTarget) return;
    try {
      await apiClient.put(`/performance/reviews/${mgrReviewTarget.id}/manager-assessment`, {
        managerRating: Number(mgrForm.managerRating),
        managerComments: mgrForm.managerComments,
        improvementPlan: mgrForm.improvementPlan,
      });
      notify('Manager review finalized with weighted score.', 'success');
      setMgrReviewTarget(null);
      loadAll();
    } catch (err) {
      notify(extractApiError(err), 'error');
    }
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="Performance Management & KPIs"
        subtitle="Track appraisal cycles, weighted KPI goals, self-assessments, and final manager ratings"
        actions={
          <div className="flex flex-wrap items-center gap-2">
            {isHrOrAdmin && (
              <button type="button" onClick={() => setCycleModal(true)} className="inline-flex items-center gap-1.5 rounded-md bg-blue-700 px-3.5 py-2 text-xs font-medium text-white hover:bg-blue-800">
                <Plus className="h-4 w-4" /> New Cycle
              </button>
            )}
            {isManagerOrHr && (
              <button
                type="button"
                onClick={() => {
                  setGoalForm({ cycleId: selectedCycleId, employeeId: '', title: '', kpiMetric: '', targetValue: '', weightPercent: 25 });
                  setGoalModal(true);
                }}
                className="inline-flex items-center gap-1.5 rounded-md border border-slate-300 bg-white px-3.5 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50"
              >
                <Target className="h-4 w-4" /> Assign KPI Goal
              </button>
            )}
            <button
              type="button"
              onClick={() => {
                setSelfForm({ cycleId: selectedCycleId, selfRating: '4.0', selfComments: '' });
                setSelfModal(true);
              }}
              className="rounded-md border border-slate-300 bg-white px-3.5 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50"
            >
              Submit Self-Assessment
            </button>
          </div>
        }
      />

      {cycles.length > 0 && (
        <div className="flex items-center gap-3">
          <label className="text-xs font-medium text-slate-700">Appraisal Cycle:</label>
          <select value={selectedCycleId} onChange={(e) => setSelectedCycleId(e.target.value)} className="rounded-md border border-slate-300 bg-white px-3 py-1.5 text-sm">
            {cycles.map((c) => <option key={c.id} value={c.id}>{c.name} ({c.startDate} → {c.endDate})</option>)}
          </select>
        </div>
      )}

      {loading ? (
        <div className="h-48 animate-pulse rounded-lg border border-slate-200 bg-white" />
      ) : cycles.length === 0 ? (
        <EmptyState
          title="No performance appraisal cycles configured"
          description="HR Managers can create quarterly or annual appraisal cycles to assign employee KPIs and ratings."
          actionLabel={isHrOrAdmin ? 'Create Appraisal Cycle' : undefined}
          onAction={isHrOrAdmin ? () => setCycleModal(true) : undefined}
        />
      ) : (
        <div className="space-y-6">
          <div className="grid gap-6 lg:grid-cols-2">
            <div className="rounded-lg border border-slate-200 bg-white p-5">
              <h2 className="text-sm font-semibold text-slate-900">My Assigned KPI Goals</h2>
              {myGoals.length === 0 ? (
                <p className="mt-3 text-xs text-slate-500">No KPI goals assigned to you yet.</p>
              ) : (
                <div className="mt-3 divide-y divide-slate-100 text-xs">
                  {myGoals.map((g) => (
                    <div key={g.id} className="py-3">
                      <div className="flex items-center justify-between">
                        <span className="font-semibold text-slate-900">{g.title}</span>
                        <StatusLabel status={g.status} />
                      </div>
                      <div className="mt-1 text-slate-600">{g.kpiMetric} · Target: {g.targetValue} · Weight: {g.weightPercent}%</div>
                      <div className="mt-2 flex items-center gap-3">
                        <input
                          type="range"
                          min={0}
                          max={100}
                          value={g.progressPercent}
                          onChange={(e) => handleUpdateProgress(g.id, Number(e.target.value))}
                          className="w-40"
                        />
                        <span className="font-mono font-semibold tabular-nums">{g.progressPercent}%</span>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>

            <div className="rounded-lg border border-slate-200 bg-white p-5">
              <h2 className="text-sm font-semibold text-slate-900">My Appraisal Reviews</h2>
              {myReviews.length === 0 ? (
                <p className="mt-3 text-xs text-slate-500">No appraisal submissions recorded yet.</p>
              ) : (
                <div className="mt-3 divide-y divide-slate-100 text-xs">
                  {myReviews.map((r) => (
                    <div key={r.id} className="py-3 space-y-1">
                      <div className="flex justify-between">
                        <span className="font-semibold text-slate-900">{r.cycleName}</span>
                        <StatusLabel status={r.status} />
                      </div>
                      <div className="font-mono text-slate-700">
                        Self: {r.selfRating ?? '—'} · Manager: {r.managerRating ?? '—'} · Final: {r.finalRating ?? '—'}
                      </div>
                      {r.managerComments && <div className="text-slate-600">Manager Feedback: {r.managerComments}</div>}
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>

          {isManagerOrHr && (
            <div className="rounded-lg border border-slate-200 bg-white">
              <div className="border-b border-slate-200 px-5 py-3 text-sm font-semibold text-slate-900">
                Team &amp; Cycle Appraisal Evaluations ({teamGoals.length} goals · {teamReviews.length} reviews)
              </div>
              {teamReviews.length === 0 ? (
                <div className="p-6 text-center text-xs text-slate-500">No self-assessments submitted in this cycle yet.</div>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-xs">
                    <thead className="border-b border-slate-200 bg-slate-50 text-slate-600">
                      <tr>
                        <th className="px-4 py-2.5">Employee</th>
                        <th className="px-4 py-2.5">Self Rating</th>
                        <th className="px-4 py-2.5">Manager Rating</th>
                        <th className="px-4 py-2.5">Final Score</th>
                        <th className="px-4 py-2.5">Status</th>
                        <th className="px-4 py-2.5 text-right">Action</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {teamReviews.map((r) => (
                        <tr key={r.id}>
                          <td className="px-4 py-2.5 font-medium">{r.employeeName} <span className="font-mono text-slate-500">({r.employeeCode})</span></td>
                          <td className="px-4 py-2.5 font-mono">{r.selfRating ?? '—'}</td>
                          <td className="px-4 py-2.5 font-mono">{r.managerRating ?? '—'}</td>
                          <td className="px-4 py-2.5 font-mono font-semibold">{r.finalRating ?? '—'}</td>
                          <td className="px-4 py-2.5"><StatusLabel status={r.status} /></td>
                          <td className="px-4 py-2.5 text-right">
                            <button
                              type="button"
                              onClick={() => {
                                setMgrReviewTarget(r);
                                setMgrForm({
                                  managerRating: String(r.managerRating ?? '4.0'),
                                  managerComments: r.managerComments || '',
                                  improvementPlan: r.improvementPlan || '',
                                });
                              }}
                              className="rounded border border-slate-300 px-2.5 py-1 font-medium text-blue-700 hover:bg-slate-50"
                            >
                              Evaluate
                            </button>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          )}
        </div>
      )}

      <Modal open={cycleModal} title="Create Performance Appraisal Cycle" onClose={() => setCycleModal(false)}>
        <form onSubmit={handleCreateCycle} className="space-y-3">
          <div>
            <label className="block text-xs font-medium text-slate-700">Cycle Name *</label>
            <input required value={cycleForm.name} onChange={(e) => setCycleForm({ ...cycleForm, name: e.target.value })} placeholder="FY 2026-27 Annual Appraisal" className="mt-1 w-full rounded-md border border-slate-300 px-3 py-2 text-sm" />
          </div>
          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <label className="block text-xs font-medium text-slate-700">Start Date *</label>
              <input type="date" required value={cycleForm.startDate} onChange={(e) => setCycleForm({ ...cycleForm, startDate: e.target.value })} className="mt-1 w-full rounded-md border border-slate-300 px-3 py-2 text-sm" />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700">End Date *</label>
              <input type="date" required value={cycleForm.endDate} onChange={(e) => setCycleForm({ ...cycleForm, endDate: e.target.value })} className="mt-1 w-full rounded-md border border-slate-300 px-3 py-2 text-sm" />
            </div>
          </div>
          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <label className="block text-xs font-medium text-slate-700">Self Weight % *</label>
              <input type="number" min={0} max={100} required value={cycleForm.selfWeightPercent} onChange={(e) => setCycleForm({ ...cycleForm, selfWeightPercent: Number(e.target.value) })} className="mt-1 w-full rounded-md border border-slate-300 px-3 py-2 text-sm" />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700">Manager Weight % *</label>
              <input type="number" min={0} max={100} required value={cycleForm.managerWeightPercent} onChange={(e) => setCycleForm({ ...cycleForm, managerWeightPercent: Number(e.target.value) })} className="mt-1 w-full rounded-md border border-slate-300 px-3 py-2 text-sm" />
            </div>
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <button type="button" onClick={() => setCycleModal(false)} className="rounded-md border border-slate-300 px-4 py-2 text-sm">Cancel</button>
            <button type="submit" className="rounded-md bg-blue-700 px-4 py-2 text-sm font-medium text-white hover:bg-blue-800">Create Cycle</button>
          </div>
        </form>
      </Modal>

      <Modal open={goalModal} title="Assign Employee KPI Goal" onClose={() => setGoalModal(false)}>
        <form onSubmit={handleAssignGoal} className="space-y-3">
          <div>
            <label className="block text-xs font-medium text-slate-700">Cycle *</label>
            <select required value={goalForm.cycleId} onChange={(e) => setGoalForm({ ...goalForm, cycleId: e.target.value })} className="mt-1 w-full rounded-md border border-slate-300 px-3 py-2 text-sm">
              <option value="">Select cycle</option>
              {cycles.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
            </select>
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-700">Employee *</label>
            <select required value={goalForm.employeeId} onChange={(e) => setGoalForm({ ...goalForm, employeeId: e.target.value })} className="mt-1 w-full rounded-md border border-slate-300 px-3 py-2 text-sm">
              <option value="">Select employee</option>
              {employees.map((e) => <option key={e.id} value={e.id}>{e.employeeCode} · {e.fullName}</option>)}
            </select>
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-700">Goal Title *</label>
            <input required value={goalForm.title} onChange={(e) => setGoalForm({ ...goalForm, title: e.target.value })} className="mt-1 w-full rounded-md border border-slate-300 px-3 py-2 text-sm" />
          </div>
          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <label className="block text-xs font-medium text-slate-700">KPI Metric *</label>
              <input required value={goalForm.kpiMetric} onChange={(e) => setGoalForm({ ...goalForm, kpiMetric: e.target.value })} className="mt-1 w-full rounded-md border border-slate-300 px-3 py-2 text-sm" />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700">Target Value *</label>
              <input required value={goalForm.targetValue} onChange={(e) => setGoalForm({ ...goalForm, targetValue: e.target.value })} className="mt-1 w-full rounded-md border border-slate-300 px-3 py-2 text-sm" />
            </div>
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-700">Weightage %</label>
            <input type="number" min={1} max={100} required value={goalForm.weightPercent} onChange={(e) => setGoalForm({ ...goalForm, weightPercent: Number(e.target.value) })} className="mt-1 w-full rounded-md border border-slate-300 px-3 py-2 text-sm" />
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <button type="button" onClick={() => setGoalModal(false)} className="rounded-md border border-slate-300 px-4 py-2 text-sm">Cancel</button>
            <button type="submit" className="rounded-md bg-blue-700 px-4 py-2 text-sm font-medium text-white hover:bg-blue-800">Assign Goal</button>
          </div>
        </form>
      </Modal>

      <Modal open={selfModal} title="Submit Self-Assessment" onClose={() => setSelfModal(false)}>
        <form onSubmit={handleSelfAssessment} className="space-y-3">
          <div>
            <label className="block text-xs font-medium text-slate-700">Cycle *</label>
            <select required value={selfForm.cycleId} onChange={(e) => setSelfForm({ ...selfForm, cycleId: e.target.value })} className="mt-1 w-full rounded-md border border-slate-300 px-3 py-2 text-sm">
              <option value="">Select cycle</option>
              {cycles.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
            </select>
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-700">Self Rating (1.0 – 5.0) *</label>
            <input type="number" step="0.1" min={1} max={5} required value={selfForm.selfRating} onChange={(e) => setSelfForm({ ...selfForm, selfRating: e.target.value })} className="mt-1 w-full rounded-md border border-slate-300 px-3 py-2 text-sm" />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-700">Accomplishments &amp; Comments *</label>
            <textarea required rows={3} value={selfForm.selfComments} onChange={(e) => setSelfForm({ ...selfForm, selfComments: e.target.value })} className="mt-1 w-full rounded-md border border-slate-300 px-3 py-2 text-sm" />
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <button type="button" onClick={() => setSelfModal(false)} className="rounded-md border border-slate-300 px-4 py-2 text-sm">Cancel</button>
            <button type="submit" className="rounded-md bg-blue-700 px-4 py-2 text-sm font-medium text-white hover:bg-blue-800">Submit</button>
          </div>
        </form>
      </Modal>

      <Modal open={!!mgrReviewTarget} title={`Manager Review · ${mgrReviewTarget?.employeeName || ''}`} onClose={() => setMgrReviewTarget(null)}>
        <form onSubmit={handleManagerReview} className="space-y-3">
          <div>
            <label className="block text-xs font-medium text-slate-700">Manager Rating (1.0 – 5.0) *</label>
            <input type="number" step="0.1" min={1} max={5} required value={mgrForm.managerRating} onChange={(e) => setMgrForm({ ...mgrForm, managerRating: e.target.value })} className="mt-1 w-full rounded-md border border-slate-300 px-3 py-2 text-sm" />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-700">Manager Assessment *</label>
            <textarea required rows={3} value={mgrForm.managerComments} onChange={(e) => setMgrForm({ ...mgrForm, managerComments: e.target.value })} className="mt-1 w-full rounded-md border border-slate-300 px-3 py-2 text-sm" />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-700">Development / Improvement Plan</label>
            <textarea rows={2} value={mgrForm.improvementPlan} onChange={(e) => setMgrForm({ ...mgrForm, improvementPlan: e.target.value })} className="mt-1 w-full rounded-md border border-slate-300 px-3 py-2 text-sm" />
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <button type="button" onClick={() => setMgrReviewTarget(null)} className="rounded-md border border-slate-300 px-4 py-2 text-sm">Cancel</button>
            <button type="submit" className="rounded-md bg-blue-700 px-4 py-2 text-sm font-medium text-white hover:bg-blue-800">Finalize Appraisal</button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
