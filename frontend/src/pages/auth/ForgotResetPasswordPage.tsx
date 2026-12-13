import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { apiClient, extractApiError } from '../../services/api';

export function ForgotResetPasswordPage() {
  const [mode, setMode] = useState<'request' | 'reset'>('request');
  const [identifier, setIdentifier] = useState('');
  const [token, setToken] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const handleRequest = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setMessage(null);
    setSubmitting(true);
    try {
      const res = await apiClient.post('/auth/forgot-password', { identifier });
      setMessage(res.data.message);
    } catch (err) {
      setError(extractApiError(err));
    } finally {
      setSubmitting(false);
    }
  };

  const handleReset = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setMessage(null);
    setSubmitting(true);
    try {
      const res = await apiClient.post('/auth/reset-password', { token, newPassword });
      setMessage(res.data.message);
    } catch (err) {
      setError(extractApiError(err));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="flex min-h-screen flex-col justify-center bg-slate-50 px-4 py-12">
      <div className="mx-auto w-full max-w-md rounded-lg border border-slate-200 bg-white p-6 sm:p-8">
        <div className="mb-4 text-center">
          <div className="font-display text-lg font-bold text-slate-900">ISOLATIVE HRMS</div>
          <h1 className="mt-2 text-base font-semibold text-slate-900">Account Password Recovery</h1>
        </div>

        <div className="mb-5 flex gap-1 rounded-md bg-slate-100 p-1">
          <button
            type="button"
            onClick={() => { setMode('request'); setMessage(null); setError(null); }}
            className={`flex-1 rounded py-1.5 text-xs font-medium ${
              mode === 'request' ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-600'
            }`}
          >
            Request Reset
          </button>
          <button
            type="button"
            onClick={() => { setMode('reset'); setMessage(null); setError(null); }}
            className={`flex-1 rounded py-1.5 text-xs font-medium ${
              mode === 'reset' ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-600'
            }`}
          >
            Enter Reset Token
          </button>
        </div>

        {message && (
          <div className="mb-4 rounded-md border border-emerald-200 bg-emerald-50 px-3.5 py-2.5 text-xs text-emerald-900">
            {message}
          </div>
        )}
        {error && (
          <div className="mb-4 rounded-md border border-red-200 bg-red-50 px-3.5 py-2.5 text-xs text-red-800">
            {error}
          </div>
        )}

        {mode === 'request' ? (
          <form onSubmit={handleRequest} className="space-y-4">
            <div>
              <label className="block text-xs font-medium text-slate-700">Username or Work Email</label>
              <input
                type="text"
                required
                value={identifier}
                onChange={(e) => setIdentifier(e.target.value)}
                className="mt-1 w-full rounded-md border border-slate-300 px-3 py-2 text-sm focus:border-blue-700 focus:outline-none"
              />
            </div>
            <button
              type="submit"
              disabled={submitting}
              className="w-full rounded-md bg-blue-700 px-4 py-2 text-sm font-medium text-white hover:bg-blue-800"
            >
              {submitting ? 'Submitting...' : 'Submit Reset Request'}
            </button>
          </form>
        ) : (
          <form onSubmit={handleReset} className="space-y-4">
            <div>
              <label className="block text-xs font-medium text-slate-700">Single-Use Reset Token</label>
              <input
                type="text"
                required
                value={token}
                onChange={(e) => setToken(e.target.value)}
                className="mt-1 w-full rounded-md border border-slate-300 px-3 py-2 font-mono text-sm focus:border-blue-700 focus:outline-none"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700">New Password</label>
              <input
                type="password"
                required
                value={newPassword}
                onChange={(e) => setNewPassword(e.target.value)}
                className="mt-1 w-full rounded-md border border-slate-300 px-3 py-2 text-sm focus:border-blue-700 focus:outline-none"
              />
            </div>
            <button
              type="submit"
              disabled={submitting}
              className="w-full rounded-md bg-blue-700 px-4 py-2 text-sm font-medium text-white hover:bg-blue-800"
            >
              {submitting ? 'Resetting...' : 'Reset Password'}
            </button>
          </form>
        )}

        <div className="mt-5 text-center">
          <Link to="/login" className="text-xs font-medium text-blue-700 hover:underline">
            Return to Sign In
          </Link>
        </div>
      </div>
    </div>
  );
}
