import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { ShieldCheck, Building2, CheckCircle2 } from 'lucide-react';
import { apiClient, extractApiError } from '../../services/api';
import { useAuth } from '../../context/AuthContext';
import { useToast } from '../../context/ToastContext';

export function SetupWizardPage() {
  const { refreshSetupStatus } = useAuth();
  const { notify } = useToast();
  const navigate = useNavigate();

  const [companyName, setCompanyName] = useState('Isolative Electrical Pvt. Ltd.');
  const [timezone, setTimezone] = useState('Asia/Kolkata');
  const [workWeekPattern, setWorkWeekPattern] = useState('MON_SAT');
  const [adminFullName, setAdminFullName] = useState('');
  const [adminUsername, setAdminUsername] = useState('');
  const [adminEmail, setAdminEmail] = useState('');
  const [adminPassword, setAdminPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    if (adminPassword !== confirmPassword) {
      setError('Passwords do not match.');
      return;
    }
    setSubmitting(true);
    try {
      await apiClient.post('/setup/initialize', {
        companyName,
        timezone,
        workWeekPattern,
        adminFullName,
        adminUsername,
        adminEmail,
        adminPassword,
      });
      notify('System initialized. Please sign in as Super Admin.', 'success');
      await refreshSetupStatus();
      navigate('/login');
    } catch (err) {
      setError(extractApiError(err));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen bg-slate-50 px-4 py-10">
      <div className="mx-auto max-w-2xl">
        <div className="mb-8 text-center">
          <div className="font-display text-2xl font-bold tracking-tight text-slate-900">
            ISOLATIVE HRMS
          </div>
          <p className="mt-1 text-sm text-slate-600">
            Isolative Electrical Pvt. Ltd. · First-Run Clean System Initialization
          </p>
        </div>

        <div className="rounded-lg border border-slate-200 bg-white p-6 sm:p-8">
          <div className="mb-6 border-b border-slate-200 pb-4">
            <h1 className="text-lg font-semibold text-slate-900">
              Initial Company &amp; Super Admin Setup
            </h1>
            <p className="mt-1 text-sm text-slate-600">
              This database contains zero pre-seeded employee or policy records. Provision your primary Super Administrator account and baseline company settings to lock initialization.
            </p>
          </div>

          {error && (
            <div className="mb-5 rounded-md border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800">
              {error}
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-6">
            <div>
              <div className="mb-3 flex items-center gap-2 text-sm font-semibold text-slate-900">
                <Building2 className="h-4 w-4 text-blue-700" />
                <span>01. Organization Baseline</span>
              </div>
              <div className="grid gap-4 sm:grid-cols-2">
                <div className="sm:col-span-2">
                  <label className="block text-xs font-medium text-slate-700">Legal Company Name</label>
                  <input
                    type="text"
                    required
                    value={companyName}
                    onChange={(e) => setCompanyName(e.target.value)}
                    className="mt-1 w-full rounded-md border border-slate-300 px-3 py-2 text-sm focus:border-blue-700 focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700">Company Timezone</label>
                  <select
                    value={timezone}
                    onChange={(e) => setTimezone(e.target.value)}
                    className="mt-1 w-full rounded-md border border-slate-300 px-3 py-2 text-sm focus:border-blue-700 focus:outline-none"
                  >
                    <option value="Asia/Kolkata">Asia/Kolkata (IST)</option>
                    <option value="UTC">UTC</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700">Standard Work Week</label>
                  <select
                    value={workWeekPattern}
                    onChange={(e) => setWorkWeekPattern(e.target.value)}
                    className="mt-1 w-full rounded-md border border-slate-300 px-3 py-2 text-sm focus:border-blue-700 focus:outline-none"
                  >
                    <option value="MON_SAT">Monday to Saturday</option>
                    <option value="MON_FRI">Monday to Friday</option>
                  </select>
                </div>
              </div>
            </div>

            <div className="border-t border-slate-200 pt-5">
              <div className="mb-3 flex items-center gap-2 text-sm font-semibold text-slate-900">
                <ShieldCheck className="h-4 w-4 text-blue-700" />
                <span>02. Primary Super Administrator Account</span>
              </div>
              <div className="grid gap-4 sm:grid-cols-2">
                <div className="sm:col-span-2">
                  <label className="block text-xs font-medium text-slate-700">Full Name</label>
                  <input
                    type="text"
                    required
                    placeholder="e.g., System Administrator"
                    value={adminFullName}
                    onChange={(e) => setAdminFullName(e.target.value)}
                    className="mt-1 w-full rounded-md border border-slate-300 px-3 py-2 text-sm focus:border-blue-700 focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700">Username</label>
                  <input
                    type="text"
                    required
                    placeholder="superadmin"
                    value={adminUsername}
                    onChange={(e) => setAdminUsername(e.target.value)}
                    className="mt-1 w-full rounded-md border border-slate-300 px-3 py-2 text-sm focus:border-blue-700 focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700">Work Email</label>
                  <input
                    type="email"
                    required
                    placeholder="admin@isolative.local"
                    value={adminEmail}
                    onChange={(e) => setAdminEmail(e.target.value)}
                    className="mt-1 w-full rounded-md border border-slate-300 px-3 py-2 text-sm focus:border-blue-700 focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700">Password</label>
                  <input
                    type="password"
                    required
                    value={adminPassword}
                    onChange={(e) => setAdminPassword(e.target.value)}
                    className="mt-1 w-full rounded-md border border-slate-300 px-3 py-2 text-sm focus:border-blue-700 focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700">Confirm Password</label>
                  <input
                    type="password"
                    required
                    value={confirmPassword}
                    onChange={(e) => setConfirmPassword(e.target.value)}
                    className="mt-1 w-full rounded-md border border-slate-300 px-3 py-2 text-sm focus:border-blue-700 focus:outline-none"
                  />
                </div>
              </div>
              <p className="mt-2 text-xs text-slate-500">
                Minimum 8 characters including uppercase, lowercase, and numeric characters.
              </p>
            </div>

            <div className="flex items-center justify-between border-t border-slate-200 pt-5">
              <div className="flex items-center gap-2 text-xs text-slate-500">
                <CheckCircle2 className="h-4 w-4 text-emerald-600" />
                <span>Locks setup route permanently after completion</span>
              </div>
              <button
                type="submit"
                disabled={submitting}
                className="rounded-md bg-blue-700 px-5 py-2.5 text-sm font-medium text-white hover:bg-blue-800 disabled:opacity-60"
              >
                {submitting ? 'Initializing...' : 'Initialize Isolative HRMS'}
              </button>
            </div>
          </form>
        </div>
      </div>
    </div>
  );
}
