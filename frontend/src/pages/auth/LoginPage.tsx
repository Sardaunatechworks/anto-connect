import React, { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Lock, KeyRound, ShieldCheck, AlertCircle } from 'lucide-react';
import { useAuthStore } from '../../store/authStore';
import { extractApiError } from '../../lib/api';

export const LoginPage: React.FC = () => {
  const { login, verifyMfa, mfaRequired, loading } = useAuthStore();
  const navigate = useNavigate();

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [mfaCode, setMfaCode] = useState('');
  const [error, setError] = useState<string | null>(null);

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    try {
      const res = await login(email.trim(), password);
      if (!res.mfaRequired) {
        navigate('/dashboard');
      }
    } catch (err) {
      setError(extractApiError(err));
    }
  };

  const handleVerifyMfa = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    try {
      await verifyMfa(mfaCode.trim());
      navigate('/dashboard');
    } catch (err) {
      setError(extractApiError(err));
    }
  };

  return (
    <div className="min-h-screen bg-slate-100 flex flex-col justify-center px-4 py-8 sm:px-6">
      <div className="mx-auto w-full max-w-md">
        <div className="rounded-2xl bg-white p-6 sm:p-8 shadow-md border border-slate-200 border-t-4 border-t-[#0f4c81]">
          <div className="flex items-center gap-3.5">
            <img
              src="/assets/anto-logo.jpg"
              alt="ANTO Grassroots Coordination Network Logo"
              className="h-14 w-14 shrink-0 rounded-full bg-white object-contain p-0.5 ring-2 ring-[#157347] shadow-xs"
            />
            <div>
              <h1 className="text-xl font-bold text-slate-900">ANTO Connect</h1>
              <p className="text-xs font-medium text-slate-600">
                AGCN Membership &amp; Administration Portal
              </p>
            </div>
          </div>

          <div className="mt-4 rounded-lg bg-[#f0f6fc] px-3 py-2 text-xs text-[#092c4c] border border-sky-200">
            Authorized, invitation-only system access for Dutse &amp; Kiyawa LGAs. All sign-in
            events are logged.
          </div>

          {error && (
            <div
              role="alert"
              className="mt-4 flex items-start gap-2 rounded-lg bg-red-50 p-3 text-sm text-red-800 border border-red-200"
            >
              <AlertCircle className="h-5 w-5 shrink-0 text-red-600" />
              <span>{error}</span>
            </div>
          )}

          {!mfaRequired ? (
            <form onSubmit={handleLogin} className="mt-6 space-y-4">
              <div>
                <label htmlFor="email" className="block text-sm font-semibold text-slate-800 mb-1">
                  Account Email
                </label>
                <input
                  id="email"
                  type="email"
                  autoComplete="username"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="coordinator@agcn-pilot.org.ng"
                  className="min-h-12 w-full rounded-lg border border-slate-300 px-3.5 py-2.5 text-sm text-slate-900"
                />
              </div>

              <div>
                <label
                  htmlFor="password"
                  className="block text-sm font-semibold text-slate-800 mb-1"
                >
                  Password
                </label>
                <input
                  id="password"
                  type="password"
                  autoComplete="current-password"
                  required
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  className="min-h-12 w-full rounded-lg border border-slate-300 px-3.5 py-2.5 text-sm text-slate-900"
                />
              </div>

              <button
                type="submit"
                disabled={loading}
                className="flex min-h-12 w-full items-center justify-center gap-2 rounded-lg bg-[#d95d00] px-4 py-3 text-sm font-bold text-white shadow-xs hover:bg-[#b84a00] disabled:opacity-60 transition-colors"
              >
                <Lock className="h-4 w-4" />
                {loading ? 'Signing In...' : 'Sign In Securely'}
              </button>
            </form>
          ) : (
            <form onSubmit={handleVerifyMfa} className="mt-6 space-y-4">
              <div className="rounded-lg bg-emerald-50 p-3 text-xs text-emerald-900 border border-emerald-200 flex items-start gap-2">
                <ShieldCheck className="h-4 w-4 shrink-0 mt-0.5 text-emerald-700" />
                <span>
                  Privileged role detected (FR-04). Enter your 6-digit Multi-Factor Verification
                  Code to complete sign-in.
                </span>
              </div>

              <div>
                <label
                  htmlFor="mfa-code"
                  className="block text-sm font-semibold text-slate-800 mb-1"
                >
                  6-Digit MFA Verification Code
                </label>
                <input
                  id="mfa-code"
                  type="text"
                  inputMode="numeric"
                  pattern="[0-9]{6}"
                  maxLength={6}
                  required
                  value={mfaCode}
                  onChange={(e) => setMfaCode(e.target.value)}
                  placeholder="123456"
                  className="min-h-12 w-full rounded-lg border border-slate-300 px-3.5 py-2.5 text-center text-lg font-code tracking-widest text-slate-900"
                />
              </div>

              <button
                type="submit"
                disabled={loading}
                className="flex min-h-12 w-full items-center justify-center gap-2 rounded-lg bg-[#157347] px-4 py-3 text-sm font-bold text-white shadow-xs hover:bg-[#0f5132] disabled:opacity-60"
              >
                <KeyRound className="h-4 w-4" />
                {loading ? 'Verifying MFA...' : 'Verify & Continue'}
              </button>
            </form>
          )}

          <div className="mt-6 pt-4 border-t border-slate-200 flex items-center justify-between text-xs">
            <Link to="/verify-lookup" className="font-semibold text-[#0f4c81] hover:underline">
              Public QR Card Verification &rarr;
            </Link>
            <span className="text-slate-500">NDPA 2023 Protected</span>
          </div>
        </div>

        <p className="mt-4 text-center text-xs text-slate-600">
          Powered by Coding Technology of Coding Group PLC
        </p>
      </div>
    </div>
  );
};
