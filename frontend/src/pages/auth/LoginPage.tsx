import React, { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { AlertCircle, Lock } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { extractApiError } from '../../services/api';

export function LoginPage() {
  const { login, backendReachable, setupStatus, refreshSetupStatus } = useAuth();
  const navigate = useNavigate();
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setSubmitting(true);
    try {
      await login(username, password);
      navigate('/dashboard');
    } catch (err) {
      setError(extractApiError(err));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="flex min-h-screen flex-col justify-center bg-slate-50 px-4 py-12">
      <div className="mx-auto w-full max-w-md">
        <div className="mb-8 text-center">
          <div className="inline-flex items-center justify-center rounded-lg bg-slate-900 px-4 py-2 font-display text-lg font-bold tracking-tight text-white">
            ISOLATIVE HRMS
          </div>
          <h1 className="mt-4 text-xl font-semibold text-slate-900">
            {setupStatus?.companyName || 'Isolative Electrical Pvt. Ltd.'}
          </h1>
          <p className="mt-1 text-sm text-slate-600">
            Enterprise Human Resource Management Portal
          </p>
        </div>

        {!backendReachable && (
          <div className="mb-4 rounded-lg border border-amber-300 bg-amber-50 p-4 text-xs text-amber-900">
            <div className="flex items-start gap-2.5">
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-amber-700" />
              <div>
                <div className="font-semibold">Java Spring Boot API Offline</div>
                <p className="mt-1 leading-relaxed">
                  The frontend cannot reach the backend at <code className="font-mono">/api</code>. Start MySQL 8 and the Spring Boot server (<code className="font-mono">mvn spring-boot:run</code> or <code className="font-mono">docker compose up</code>), then click Retry.
                </p>
                <button
                  type="button"
                  onClick={refreshSetupStatus}
                  className="mt-2 font-semibold text-amber-900 underline"
                >
                  Retry Connection
                </button>
              </div>
            </div>
          </div>
        )}

        <div className="rounded-lg border border-slate-200 bg-white p-6 sm:p-8">
          <div className="mb-5 flex items-center gap-2 text-sm font-semibold text-slate-900">
            <Lock className="h-4 w-4 text-blue-700" />
            <span>Sign in to your account</span>
          </div>

          {error && (
            <div className="mb-4 rounded-md border border-red-200 bg-red-50 px-3.5 py-2.5 text-sm text-red-800">
              {error}
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-4">
            <div>
              <label className="block text-xs font-medium text-slate-700">Username or Work Email</label>
              <input
                type="text"
                required
                autoComplete="username"
                value={username}
                onChange={(e) => setUsername(e.target.value)}
                className="mt-1 w-full rounded-md border border-slate-300 px-3 py-2 text-sm focus:border-blue-700 focus:outline-none"
                placeholder="username or email"
              />
            </div>

            <div>
              <div className="flex items-center justify-between">
                <label className="block text-xs font-medium text-slate-700">Password</label>
                <Link to="/forgot-password" className="text-xs font-medium text-blue-700 hover:underline">
                  Forgot password?
                </Link>
              </div>
              <input
                type="password"
                required
                autoComplete="current-password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                className="mt-1 w-full rounded-md border border-slate-300 px-3 py-2 text-sm focus:border-blue-700 focus:outline-none"
              />
            </div>

            <button
              type="submit"
              disabled={submitting}
              className="w-full rounded-md bg-blue-700 px-4 py-2.5 text-sm font-medium text-white hover:bg-blue-800 disabled:opacity-60"
            >
              {submitting ? 'Signing in...' : 'Sign In'}
            </button>
          </form>
        </div>

        <p className="mt-6 text-center text-xs text-slate-500">
          Authorized internal access only · Isolative Electrical Pvt. Ltd.
        </p>
      </div>
    </div>
  );
}
