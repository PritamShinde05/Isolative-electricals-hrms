import React, { useEffect, useState } from 'react';
import { Briefcase, Calendar, FileDown, Plus, Upload, UserPlus } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { useToast } from '../../context/ToastContext';
import { apiClient, downloadAuthenticatedBlob, extractApiError } from '../../services/api';
import { EmptyState, formatDateTime, Modal, PageHeader, StatusLabel } from '../../components/ui/DataPrimitives';
import type { ApiEnvelope, Department, Designation, EmployeeSummary, PageResult } from '../../types/hrms';

interface JobOpening {
  id: number;
  jobCode: string;
  title: string;
  description: string;
  requiredSkills: string | null;
  educationalQualification: string | null;
  minExperienceYears: number;
  maxExperienceYears: number | null;
  vacancies: number;
  employmentType: string;
  departmentId: number;
  departmentName: string;
  designationId: number | null;
  designationTitle: string | null;
  status: string;
  applicationDeadline: string | null;
}

interface Candidate {
  id: number;
  fullName: string;
  email: string;
  phone: string;
  highestQualification: string | null;
  totalExperienceYears: number;
  currentCompany: string | null;
  skills: string | null;
  resumeOriginalName: string | null;
}

interface ApplicationItem {
  id: number;
  jobOpeningId: number;
  jobTitle: string;
  candidateId: number;
  candidateName: string;
  candidateEmail: string;
  candidatePhone: string;
  resumeOriginalName: string | null;
  status: string;
  source: string | null;
  notes: string | null;
  appliedAt: string;
}

interface InterviewItem {
  id: number;
  roundName: string;
  scheduledAt: string;
  mode: string;
  locationOrLink: string | null;
  status: string;
  rating: number | null;
  feedback: string | null;
}

const NEXT_STAGES: Record<string, string[]> = {
  SUBMITTED: ['UNDER_REVIEW', 'SHORTLISTED', 'REJECTED'],
  UNDER_REVIEW: ['SHORTLISTED', 'INTERVIEW_SCHEDULED', 'REJECTED'],
  SHORTLISTED: ['INTERVIEW_SCHEDULED', 'SELECTED', 'REJECTED'],
  INTERVIEW_SCHEDULED: ['SELECTED', 'REJECTED'],
  SELECTED: [],
  REJECTED: [],
};

export function RecruitmentPage() {
  const { hasRole } = useAuth();
  const { notify } = useToast();
  const canManageRecruitment = hasRole('SUPER_ADMIN', 'HR_MANAGER', 'RECRUITER');

  const [tab, setTab] = useState<'jobs' | 'candidates' | 'applications'>('jobs');
  const [jobs, setJobs] = useState<JobOpening[]>([]);
  const [candidates, setCandidates] = useState<Candidate[]>([]);
  const [candidateSearch, setCandidateSearch] = useState('');
  const [applications, setApplications] = useState<ApplicationItem[]>([]);
  const [selectedJobFilter, setSelectedJobFilter] = useState('');
  const [departments, setDepartments] = useState<Department[]>([]);
  const [designations, setDesignations] = useState<Designation[]>([]);
  const [employees, setEmployees] = useState<EmployeeSummary[]>([]);
  const [loading, setLoading] = useState(true);

  const [jobModal, setJobModal] = useState(false);
  const [jobForm, setJobForm] = useState({
    jobCode: '',
    title: '',
    description: '',
    requiredSkills: '',
    educationalQualification: '',
    minExperienceYears: 0,
    maxExperienceYears: '',
    vacancies: 1,
    employmentType: 'FULL_TIME',
    departmentId: '',
    designationId: '',
    applicationDeadline: '',
  });

  const [candModal, setCandModal] = useState(false);
  const [candForm, setCandForm] = useState({
    fullName: '',
    email: '',
    phone: '',
    highestQualification: '',
    totalExperienceYears: '0',
    currentCompany: '',
    skills: '',
  });

  const [appModal, setAppModal] = useState(false);
  const [appForm, setAppForm] = useState({ jobOpeningId: '', candidateId: '', source: 'DIRECT', notes: '' });

  const [interviewModalApp, setInterviewModalApp] = useState<ApplicationItem | null>(null);
  const [interviews, setInterviews] = useState<InterviewItem[]>([]);
  const [intForm, setIntForm] = useState({
    roundName: 'Technical Round 1',
    interviewerEmployeeId: '',
    scheduledAt: '',
    mode: 'IN_PERSON',
    locationOrLink: '',
  });

  const [feedbackInt, setFeedbackInt] = useState<InterviewItem | null>(null);
  const [feedbackForm, setFeedbackForm] = useState({ rating: 4, feedback: '', status: 'COMPLETED' });

  const loadData = async () => {
    setLoading(true);
    try {
      const [jobsRes, deptRes, desigRes] = await Promise.all([
        apiClient.get<ApiEnvelope<JobOpening[]>>('/jobs'),
        apiClient.get<ApiEnvelope<Department[]>>('/departments'),
        apiClient.get<ApiEnvelope<Designation[]>>('/designations'),
      ]);
      setJobs(jobsRes.data.data || []);
      setDepartments(deptRes.data.data || []);
      setDesignations(desigRes.data.data || []);

      if (canManageRecruitment) {
        const [candRes, appRes] = await Promise.all([
          apiClient.get<ApiEnvelope<PageResult<Candidate>>>('/candidates', {
            params: { q: candidateSearch || undefined, size: 50 },
          }),
          apiClient.get<ApiEnvelope<ApplicationItem[]>>('/applications', {
            params: { jobOpeningId: selectedJobFilter || undefined },
          }),
        ]);
        setCandidates(candRes.data.data.content || []);
        setApplications(appRes.data.data || []);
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
    loadData();
  }, [candidateSearch, selectedJobFilter]);

  const handleCreateJob = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await apiClient.post('/jobs', {
        ...jobForm,
        minExperienceYears: Number(jobForm.minExperienceYears),
        maxExperienceYears: jobForm.maxExperienceYears ? Number(jobForm.maxExperienceYears) : null,
        vacancies: Number(jobForm.vacancies),
        departmentId: Number(jobForm.departmentId),
        designationId: jobForm.designationId ? Number(jobForm.designationId) : null,
        applicationDeadline: jobForm.applicationDeadline || null,
      });
      notify('Job requisition published.', 'success');
      setJobModal(false);
      setJobForm({
        jobCode: '', title: '', description: '', requiredSkills: '', educationalQualification: '',
        minExperienceYears: 0, maxExperienceYears: '', vacancies: 1, employmentType: 'FULL_TIME',
        departmentId: '', designationId: '', applicationDeadline: '',
      });
      loadData();
    } catch (err) {
      notify(extractApiError(err), 'error');
    }
  };

  const toggleJobStatus = async (job: JobOpening, status: string) => {
    try {
      await apiClient.put(`/jobs/${job.id}/status`, null, { params: { status } });
      notify(`Job ${job.jobCode} set to ${status}.`, 'success');
      loadData();
    } catch (err) {
      notify(extractApiError(err), 'error');
    }
  };

  const handleCreateCandidate = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await apiClient.post('/candidates', {
        ...candForm,
        totalExperienceYears: Number(candForm.totalExperienceYears || 0),
      });
      notify('Candidate profile created.', 'success');
      setCandModal(false);
      setCandForm({
        fullName: '', email: '', phone: '', highestQualification: '',
        totalExperienceYears: '0', currentCompany: '', skills: '',
      });
      loadData();
    } catch (err) {
      notify(extractApiError(err), 'error');
    }
  };

  const handleResumeUpload = async (candidateId: number, file: File) => {
    const fd = new FormData();
    fd.append('file', file);
    try {
      await apiClient.post(`/candidates/${candidateId}/resume`, fd, {
        headers: { 'Content-Type': 'multipart/form-data' },
      });
      notify('Resume uploaded to private vault.', 'success');
      loadData();
    } catch (err) {
      notify(extractApiError(err), 'error');
    }
  };

  const handleApply = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await apiClient.post('/applications', {
        jobOpeningId: Number(appForm.jobOpeningId),
        candidateId: Number(appForm.candidateId),
        source: appForm.source,
        notes: appForm.notes,
      });
      notify('Candidate linked to job requisition.', 'success');
      setAppModal(false);
      setAppForm({ jobOpeningId: '', candidateId: '', source: 'DIRECT', notes: '' });
      loadData();
    } catch (err) {
      notify(extractApiError(err), 'error');
    }
  };

  const moveStage = async (appId: number, status: string) => {
    try {
      await apiClient.put(`/applications/${appId}/status`, null, { params: { status } });
      notify(`Application moved to ${status}.`, 'success');
      loadData();
    } catch (err) {
      notify(extractApiError(err), 'error');
    }
  };

  const openInterviews = async (app: ApplicationItem) => {
    setInterviewModalApp(app);
    try {
      const res = await apiClient.get<ApiEnvelope<InterviewItem[]>>('/interviews', {
        params: { applicationId: app.id },
      });
      setInterviews(res.data.data || []);
    } catch (err) {
      notify(extractApiError(err), 'error');
    }
  };

  const handleScheduleInterview = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!interviewModalApp) return;
    try {
      await apiClient.post('/interviews', {
        applicationId: interviewModalApp.id,
        roundName: intForm.roundName,
        interviewerEmployeeId: intForm.interviewerEmployeeId ? Number(intForm.interviewerEmployeeId) : null,
        scheduledAt: new Date(intForm.scheduledAt).toISOString(),
        mode: intForm.mode,
        locationOrLink: intForm.locationOrLink,
      });
      notify('Interview scheduled.', 'success');
      setIntForm({ roundName: 'Technical Round 1', interviewerEmployeeId: '', scheduledAt: '', mode: 'IN_PERSON', locationOrLink: '' });
      openInterviews(interviewModalApp);
      loadData();
    } catch (err) {
      notify(extractApiError(err), 'error');
    }
  };

  const handleFeedbackSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!feedbackInt || !interviewModalApp) return;
    try {
      await apiClient.put(`/interviews/${feedbackInt.id}/feedback`, {
        rating: Number(feedbackForm.rating),
        feedback: feedbackForm.feedback,
        status: feedbackForm.status,
      });
      notify('Interview feedback saved.', 'success');
      setFeedbackInt(null);
      openInterviews(interviewModalApp);
    } catch (err) {
      notify(extractApiError(err), 'error');
    }
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="Recruitment & Applicant Tracking"
        subtitle="Manage job requisitions, candidate profiles, resumes, pipeline transitions, and interviews"
        actions={
          canManageRecruitment ? (
            <>
              <button
                type="button"
                onClick={() => setJobModal(true)}
                className="inline-flex items-center gap-1.5 rounded-md bg-blue-700 px-3.5 py-2 text-xs font-medium text-white hover:bg-blue-800 whitespace-nowrap"
              >
                <Plus className="h-4 w-4" /> New Job Opening
              </button>
              <button
                type="button"
                onClick={() => setCandModal(true)}
                className="inline-flex items-center gap-1.5 rounded-md border border-slate-300 bg-white px-3.5 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50 whitespace-nowrap"
              >
                <UserPlus className="h-4 w-4" /> Add Candidate
              </button>
              <button
                type="button"
                onClick={() => setAppModal(true)}
                className="inline-flex items-center gap-1.5 rounded-md border border-slate-300 bg-white px-3.5 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50 whitespace-nowrap"
              >
                <Briefcase className="h-4 w-4" /> Submit Application
              </button>
            </>
          ) : undefined
        }
      />

      <div className="flex gap-1 border-b border-slate-200">
        {[
          { key: 'jobs', label: `Job Openings (${jobs.length})` },
          ...(canManageRecruitment
            ? [
                { key: 'candidates', label: `Candidates (${candidates.length})` },
                { key: 'applications', label: `Applications Pipeline (${applications.length})` },
              ]
            : []),
        ].map((t) => (
          <button
            key={t.key}
            type="button"
            onClick={() => setTab(t.key as any)}
            className={`border-b-2 px-4 py-2.5 text-sm font-medium whitespace-nowrap ${
              tab === t.key ? 'border-blue-700 text-blue-700' : 'border-transparent text-slate-600 hover:text-slate-900'
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>

      {loading ? (
        <div className="h-48 animate-pulse rounded-lg border border-slate-200 bg-white" />
      ) : tab === 'jobs' ? (
        jobs.length === 0 ? (
          <EmptyState
            title="No job openings created"
            description="Create a requisition to start receiving and tracking candidates."
            actionLabel={canManageRecruitment ? 'Create Job Opening' : undefined}
            onAction={canManageRecruitment ? () => setJobModal(true) : undefined}
          />
        ) : (
          <div className="overflow-x-auto rounded-lg border border-slate-200 bg-white">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-slate-200 bg-slate-50 text-xs font-semibold text-slate-600">
                <tr>
                  <th className="px-4 py-3">Code</th>
                  <th className="px-4 py-3">Title &amp; Skills</th>
                  <th className="px-4 py-3">Department</th>
                  <th className="px-4 py-3">Experience</th>
                  <th className="px-4 py-3">Vacancies</th>
                  <th className="px-4 py-3">Status</th>
                  {canManageRecruitment && <th className="px-4 py-3 text-right">Actions</th>}
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {jobs.map((j) => (
                  <tr key={j.id} className="hover:bg-slate-50">
                    <td className="px-4 py-3 font-mono text-xs font-semibold text-slate-700">{j.jobCode}</td>
                    <td className="px-4 py-3">
                      <div className="font-medium text-slate-900">{j.title}</div>
                      {j.requiredSkills && <div className="text-xs text-slate-500">{j.requiredSkills}</div>}
                    </td>
                    <td className="px-4 py-3 text-slate-700">{j.departmentName}</td>
                    <td className="px-4 py-3 font-mono text-xs tabular-nums">
                      {j.minExperienceYears}{j.maxExperienceYears ? `–${j.maxExperienceYears}` : '+'} yrs
                    </td>
                    <td className="px-4 py-3 font-mono text-xs tabular-nums">{j.vacancies}</td>
                    <td className="px-4 py-3"><StatusLabel status={j.status} /></td>
                    {canManageRecruitment && (
                      <td className="px-4 py-3 text-right">
                        <select
                          aria-label={`Change status for ${j.title}`}
                          value={j.status}
                          onChange={(e) => toggleJobStatus(j, e.target.value)}
                          className="rounded border border-slate-300 bg-white px-2 py-1 text-xs"
                        >
                          <option value="OPEN">OPEN</option>
                          <option value="ON_HOLD">ON HOLD</option>
                          <option value="CLOSED">CLOSED</option>
                        </select>
                      </td>
                    )}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )
      ) : tab === 'candidates' ? (
        <div className="space-y-4">
          <input
            type="search"
            value={candidateSearch}
            onChange={(e) => setCandidateSearch(e.target.value)}
            placeholder="Search candidates by name, email, or skill..."
            className="w-full max-w-md rounded-md border border-slate-300 bg-white px-3 py-2 text-sm focus:border-blue-700 focus:outline-none"
          />
          {candidates.length === 0 ? (
            <EmptyState
              title="No candidates found"
              description="Add candidate profiles and upload their resumes into the private vault."
              actionLabel="Add Candidate"
              onAction={() => setCandModal(true)}
            />
          ) : (
            <div className="overflow-x-auto rounded-lg border border-slate-200 bg-white">
              <table className="w-full text-left text-sm">
                <thead className="border-b border-slate-200 bg-slate-50 text-xs font-semibold text-slate-600">
                  <tr>
                    <th className="px-4 py-3">Candidate</th>
                    <th className="px-4 py-3">Contact</th>
                    <th className="px-4 py-3">Experience</th>
                    <th className="px-4 py-3">Skills</th>
                    <th className="px-4 py-3 text-right">Resume</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {candidates.map((c) => (
                    <tr key={c.id} className="hover:bg-slate-50">
                      <td className="px-4 py-3">
                        <div className="font-medium text-slate-900">{c.fullName}</div>
                        <div className="text-xs text-slate-500">{c.currentCompany || c.highestQualification || '—'}</div>
                      </td>
                      <td className="px-4 py-3 text-xs text-slate-600">
                        <div>{c.email}</div>
                        <div className="font-mono">{c.phone}</div>
                      </td>
                      <td className="px-4 py-3 font-mono text-xs tabular-nums">{c.totalExperienceYears} yrs</td>
                      <td className="px-4 py-3 text-xs text-slate-600">{c.skills || '—'}</td>
                      <td className="px-4 py-3 text-right">
                        <div className="inline-flex items-center gap-2">
                          {c.resumeOriginalName && (
                            <button
                              type="button"
                              onClick={() => downloadAuthenticatedBlob(`/candidates/${c.id}/resume`, c.resumeOriginalName || 'resume.pdf')}
                              className="inline-flex items-center gap-1 rounded border border-slate-300 px-2.5 py-1 text-xs font-medium text-blue-700 hover:bg-slate-50"
                            >
                              <FileDown className="h-3.5 w-3.5" /> Download
                            </button>
                          )}
                          <label className="inline-flex cursor-pointer items-center gap-1 rounded border border-slate-300 px-2.5 py-1 text-xs font-medium text-slate-700 hover:bg-slate-50">
                            <Upload className="h-3.5 w-3.5" /> {c.resumeOriginalName ? 'Replace' : 'Upload'}
                            <input
                              type="file"
                              accept=".pdf,.doc,.docx"
                              className="hidden"
                              onChange={(e) => {
                                const file = e.target.files?.[0];
                                if (file) handleResumeUpload(c.id, file);
                              }}
                            />
                          </label>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      ) : (
        <div className="space-y-4">
          <div className="flex items-center gap-3">
            <select
              value={selectedJobFilter}
              onChange={(e) => setSelectedJobFilter(e.target.value)}
              className="rounded-md border border-slate-300 bg-white px-3 py-2 text-sm"
            >
              <option value="">All Job Openings</option>
              {jobs.map((j) => (
                <option key={j.id} value={j.id}>{j.jobCode} · {j.title}</option>
              ))}
            </select>
          </div>
          {applications.length === 0 ? (
            <EmptyState
              title="No applications recorded"
              description="Link a candidate to an open job requisition to track interview rounds and selection."
              actionLabel="Submit Application"
              onAction={() => setAppModal(true)}
            />
          ) : (
            <div className="overflow-x-auto rounded-lg border border-slate-200 bg-white">
              <table className="w-full text-left text-sm">
                <thead className="border-b border-slate-200 bg-slate-50 text-xs font-semibold text-slate-600">
                  <tr>
                    <th className="px-4 py-3">Applicant</th>
                    <th className="px-4 py-3">Job Opening</th>
                    <th className="px-4 py-3">Applied</th>
                    <th className="px-4 py-3">Stage</th>
                    <th className="px-4 py-3 text-right">Workflow Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {applications.map((a) => (
                    <tr key={a.id} className="hover:bg-slate-50">
                      <td className="px-4 py-3">
                        <div className="font-medium text-slate-900">{a.candidateName}</div>
                        <div className="text-xs text-slate-500">{a.candidateEmail} · {a.candidatePhone}</div>
                      </td>
                      <td className="px-4 py-3 text-slate-700">{a.jobTitle}</td>
                      <td className="px-4 py-3 text-xs text-slate-600">{formatDateTime(a.appliedAt)}</td>
                      <td className="px-4 py-3"><StatusLabel status={a.status} /></td>
                      <td className="px-4 py-3 text-right">
                        <div className="inline-flex flex-wrap items-center justify-end gap-2">
                          <button
                            type="button"
                            onClick={() => openInterviews(a)}
                            className="inline-flex items-center gap-1 rounded border border-slate-300 px-2.5 py-1 text-xs font-medium text-slate-700 hover:bg-slate-50"
                          >
                            <Calendar className="h-3.5 w-3.5" /> Interviews
                          </button>
                          {(NEXT_STAGES[a.status] || []).length > 0 && (
                            <select
                              aria-label={`Move stage for ${a.candidateName}`}
                              defaultValue=""
                              onChange={(e) => {
                                if (e.target.value) moveStage(a.id, e.target.value);
                                e.target.value = '';
                              }}
                              className="rounded border border-slate-300 bg-white px-2 py-1 text-xs"
                            >
                              <option value="" disabled>Move stage...</option>
                              {(NEXT_STAGES[a.status] || []).map((st) => (
                                <option key={st} value={st}>{st.replaceAll('_', ' ')}</option>
                              ))}
                            </select>
                          )}
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}

      <Modal open={jobModal} title="Create Job Opening" onClose={() => setJobModal(false)} maxWidth="max-w-2xl">
        <form onSubmit={handleCreateJob} className="grid gap-4 sm:grid-cols-2">
          <div>
            <label className="block text-xs font-medium text-slate-700">Job Code *</label>
            <input required value={jobForm.jobCode} onChange={(e) => setJobForm({ ...jobForm, jobCode: e.target.value })} placeholder="IEPL-JOB-01" className="mt-1 w-full rounded-md border border-slate-300 px-3 py-2 text-sm" />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-700">Job Title *</label>
            <input required value={jobForm.title} onChange={(e) => setJobForm({ ...jobForm, title: e.target.value })} placeholder="Electrical Design Engineer" className="mt-1 w-full rounded-md border border-slate-300 px-3 py-2 text-sm" />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-700">Department *</label>
            <select required value={jobForm.departmentId} onChange={(e) => setJobForm({ ...jobForm, departmentId: e.target.value })} className="mt-1 w-full rounded-md border border-slate-300 px-3 py-2 text-sm">
              <option value="">Select department</option>
              {departments.map((d) => <option key={d.id} value={d.id}>{d.name}</option>)}
            </select>
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-700">Designation</label>
            <select value={jobForm.designationId} onChange={(e) => setJobForm({ ...jobForm, designationId: e.target.value })} className="mt-1 w-full rounded-md border border-slate-300 px-3 py-2 text-sm">
              <option value="">Optional</option>
              {designations.map((d) => <option key={d.id} value={d.id}>{d.title}</option>)}
            </select>
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-700">Employment Type *</label>
            <select value={jobForm.employmentType} onChange={(e) => setJobForm({ ...jobForm, employmentType: e.target.value })} className="mt-1 w-full rounded-md border border-slate-300 px-3 py-2 text-sm">
              <option value="FULL_TIME">FULL TIME</option>
              <option value="CONTRACT">CONTRACT</option>
              <option value="INTERNSHIP">INTERNSHIP</option>
            </select>
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-700">Vacancies *</label>
            <input type="number" min={1} required value={jobForm.vacancies} onChange={(e) => setJobForm({ ...jobForm, vacancies: Number(e.target.value) })} className="mt-1 w-full rounded-md border border-slate-300 px-3 py-2 text-sm" />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-700">Min Experience (Years)</label>
            <input type="number" min={0} value={jobForm.minExperienceYears} onChange={(e) => setJobForm({ ...jobForm, minExperienceYears: Number(e.target.value) })} className="mt-1 w-full rounded-md border border-slate-300 px-3 py-2 text-sm" />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-700">Application Deadline</label>
            <input type="date" value={jobForm.applicationDeadline} onChange={(e) => setJobForm({ ...jobForm, applicationDeadline: e.target.value })} className="mt-1 w-full rounded-md border border-slate-300 px-3 py-2 text-sm" />
          </div>
          <div className="sm:col-span-2">
            <label className="block text-xs font-medium text-slate-700">Required Skills</label>
            <input value={jobForm.requiredSkills} onChange={(e) => setJobForm({ ...jobForm, requiredSkills: e.target.value })} placeholder="AutoCAD Electrical, PLC, Switchgear Testing" className="mt-1 w-full rounded-md border border-slate-300 px-3 py-2 text-sm" />
          </div>
          <div className="sm:col-span-2">
            <label className="block text-xs font-medium text-slate-700">Description *</label>
            <textarea required rows={3} value={jobForm.description} onChange={(e) => setJobForm({ ...jobForm, description: e.target.value })} className="mt-1 w-full rounded-md border border-slate-300 px-3 py-2 text-sm" />
          </div>
          <div className="sm:col-span-2 flex justify-end gap-2">
            <button type="button" onClick={() => setJobModal(false)} className="rounded-md border border-slate-300 px-4 py-2 text-sm">Cancel</button>
            <button type="submit" className="rounded-md bg-blue-700 px-4 py-2 text-sm font-medium text-white hover:bg-blue-800">Publish Job</button>
          </div>
        </form>
      </Modal>

      <Modal open={candModal} title="Add Candidate Profile" onClose={() => setCandModal(false)}>
        <form onSubmit={handleCreateCandidate} className="space-y-3">
          <div>
            <label className="block text-xs font-medium text-slate-700">Full Name *</label>
            <input required value={candForm.fullName} onChange={(e) => setCandForm({ ...candForm, fullName: e.target.value })} className="mt-1 w-full rounded-md border border-slate-300 px-3 py-2 text-sm" />
          </div>
          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <label className="block text-xs font-medium text-slate-700">Email *</label>
              <input type="email" required value={candForm.email} onChange={(e) => setCandForm({ ...candForm, email: e.target.value })} className="mt-1 w-full rounded-md border border-slate-300 px-3 py-2 text-sm" />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700">Phone *</label>
              <input required value={candForm.phone} onChange={(e) => setCandForm({ ...candForm, phone: e.target.value })} className="mt-1 w-full rounded-md border border-slate-300 px-3 py-2 text-sm" />
            </div>
          </div>
          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <label className="block text-xs font-medium text-slate-700">Qualification</label>
              <input value={candForm.highestQualification} onChange={(e) => setCandForm({ ...candForm, highestQualification: e.target.value })} className="mt-1 w-full rounded-md border border-slate-300 px-3 py-2 text-sm" />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700">Experience (Years)</label>
              <input type="number" step="0.5" min={0} value={candForm.totalExperienceYears} onChange={(e) => setCandForm({ ...candForm, totalExperienceYears: e.target.value })} className="mt-1 w-full rounded-md border border-slate-300 px-3 py-2 text-sm" />
            </div>
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-700">Skills</label>
            <input value={candForm.skills} onChange={(e) => setCandForm({ ...candForm, skills: e.target.value })} className="mt-1 w-full rounded-md border border-slate-300 px-3 py-2 text-sm" />
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <button type="button" onClick={() => setCandModal(false)} className="rounded-md border border-slate-300 px-4 py-2 text-sm">Cancel</button>
            <button type="submit" className="rounded-md bg-blue-700 px-4 py-2 text-sm font-medium text-white hover:bg-blue-800">Save Candidate</button>
          </div>
        </form>
      </Modal>

      <Modal open={appModal} title="Submit Job Application" onClose={() => setAppModal(false)}>
        <form onSubmit={handleApply} className="space-y-3">
          <div>
            <label className="block text-xs font-medium text-slate-700">Open Job Position *</label>
            <select required value={appForm.jobOpeningId} onChange={(e) => setAppForm({ ...appForm, jobOpeningId: e.target.value })} className="mt-1 w-full rounded-md border border-slate-300 px-3 py-2 text-sm">
              <option value="">Select job</option>
              {jobs.filter((j) => j.status === 'OPEN').map((j) => <option key={j.id} value={j.id}>{j.jobCode} · {j.title}</option>)}
            </select>
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-700">Candidate *</label>
            <select required value={appForm.candidateId} onChange={(e) => setAppForm({ ...appForm, candidateId: e.target.value })} className="mt-1 w-full rounded-md border border-slate-300 px-3 py-2 text-sm">
              <option value="">Select candidate</option>
              {candidates.map((c) => <option key={c.id} value={c.id}>{c.fullName} ({c.email})</option>)}
            </select>
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-700">Source</label>
            <input value={appForm.source} onChange={(e) => setAppForm({ ...appForm, source: e.target.value })} className="mt-1 w-full rounded-md border border-slate-300 px-3 py-2 text-sm" />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-700">Notes</label>
            <textarea rows={2} value={appForm.notes} onChange={(e) => setAppForm({ ...appForm, notes: e.target.value })} className="mt-1 w-full rounded-md border border-slate-300 px-3 py-2 text-sm" />
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <button type="button" onClick={() => setAppModal(false)} className="rounded-md border border-slate-300 px-4 py-2 text-sm">Cancel</button>
            <button type="submit" className="rounded-md bg-blue-700 px-4 py-2 text-sm font-medium text-white hover:bg-blue-800">Submit Application</button>
          </div>
        </form>
      </Modal>

      <Modal open={!!interviewModalApp} title={`Interviews · ${interviewModalApp?.candidateName || ''}`} onClose={() => setInterviewModalApp(null)} maxWidth="max-w-2xl">
        <div className="space-y-5">
          {interviews.length > 0 && (
            <div className="divide-y divide-slate-200 rounded-md border border-slate-200">
              {interviews.map((iv) => (
                <div key={iv.id} className="flex items-center justify-between gap-4 p-3 text-xs">
                  <div>
                    <div className="font-semibold text-slate-900">{iv.roundName} · <StatusLabel status={iv.status} /></div>
                    <div className="text-slate-600">{formatDateTime(iv.scheduledAt)} · {iv.mode} {iv.locationOrLink ? `(${iv.locationOrLink})` : ''}</div>
                    {iv.feedback && <div className="mt-1 text-slate-700">Rating {iv.rating}/5: {iv.feedback}</div>}
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      setFeedbackInt(iv);
                      setFeedbackForm({ rating: iv.rating || 4, feedback: iv.feedback || '', status: 'COMPLETED' });
                    }}
                    className="rounded border border-slate-300 px-2.5 py-1 font-medium text-slate-700 hover:bg-slate-50"
                  >
                    Record Feedback
                  </button>
                </div>
              ))}
            </div>
          )}

          {feedbackInt ? (
            <form onSubmit={handleFeedbackSubmit} className="space-y-3 rounded-md border border-slate-200 bg-slate-50 p-4">
              <div className="text-xs font-semibold text-slate-900">Feedback for {feedbackInt.roundName}</div>
              <div className="grid gap-3 sm:grid-cols-2">
                <div>
                  <label className="block text-xs font-medium text-slate-700">Rating (1–5)</label>
                  <input type="number" min={1} max={5} required value={feedbackForm.rating} onChange={(e) => setFeedbackForm({ ...feedbackForm, rating: Number(e.target.value) })} className="mt-1 w-full rounded border border-slate-300 bg-white px-3 py-1.5 text-sm" />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700">Round Outcome</label>
                  <select value={feedbackForm.status} onChange={(e) => setFeedbackForm({ ...feedbackForm, status: e.target.value })} className="mt-1 w-full rounded border border-slate-300 bg-white px-3 py-1.5 text-sm">
                    <option value="COMPLETED">COMPLETED</option>
                    <option value="NO_SHOW">NO SHOW</option>
                    <option value="CANCELLED">CANCELLED</option>
                  </select>
                </div>
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700">Interviewer Evaluation *</label>
                <textarea required rows={2} value={feedbackForm.feedback} onChange={(e) => setFeedbackForm({ ...feedbackForm, feedback: e.target.value })} className="mt-1 w-full rounded border border-slate-300 bg-white px-3 py-1.5 text-sm" />
              </div>
              <div className="flex justify-end gap-2">
                <button type="button" onClick={() => setFeedbackInt(null)} className="rounded border border-slate-300 bg-white px-3 py-1.5 text-xs">Cancel</button>
                <button type="submit" className="rounded bg-blue-700 px-3 py-1.5 text-xs font-medium text-white">Save Feedback</button>
              </div>
            </form>
          ) : (
            <form onSubmit={handleScheduleInterview} className="grid gap-3 border-t border-slate-200 pt-4 sm:grid-cols-2">
              <div className="sm:col-span-2 text-xs font-semibold text-slate-900">Schedule New Interview Round</div>
              <div>
                <label className="block text-xs font-medium text-slate-700">Round Name *</label>
                <input required value={intForm.roundName} onChange={(e) => setIntForm({ ...intForm, roundName: e.target.value })} className="mt-1 w-full rounded border border-slate-300 px-3 py-1.5 text-sm" />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700">Date &amp; Time *</label>
                <input type="datetime-local" required value={intForm.scheduledAt} onChange={(e) => setIntForm({ ...intForm, scheduledAt: e.target.value })} className="mt-1 w-full rounded border border-slate-300 px-3 py-1.5 text-sm" />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700">Mode *</label>
                <select value={intForm.mode} onChange={(e) => setIntForm({ ...intForm, mode: e.target.value })} className="mt-1 w-full rounded border border-slate-300 px-3 py-1.5 text-sm">
                  <option value="IN_PERSON">IN PERSON</option>
                  <option value="VIDEO">VIDEO CALL</option>
                  <option value="PHONE">PHONE</option>
                </select>
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700">Interviewer</label>
                <select value={intForm.interviewerEmployeeId} onChange={(e) => setIntForm({ ...intForm, interviewerEmployeeId: e.target.value })} className="mt-1 w-full rounded border border-slate-300 px-3 py-1.5 text-sm">
                  <option value="">Assign later</option>
                  {employees.map((e) => <option key={e.id} value={e.id}>{e.fullName} ({e.employeeCode})</option>)}
                </select>
              </div>
              <div className="sm:col-span-2">
                <label className="block text-xs font-medium text-slate-700">Meeting Room / Video Link</label>
                <input value={intForm.locationOrLink} onChange={(e) => setIntForm({ ...intForm, locationOrLink: e.target.value })} className="mt-1 w-full rounded border border-slate-300 px-3 py-1.5 text-sm" />
              </div>
              <div className="sm:col-span-2 flex justify-end">
                <button type="submit" className="rounded bg-blue-700 px-4 py-2 text-xs font-medium text-white hover:bg-blue-800">Schedule Round</button>
              </div>
            </form>
          )}
        </div>
      </Modal>
    </div>
  );
}
