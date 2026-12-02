import React, { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Eye, EyeOff, KeyRound, Lock, ShieldCheck } from 'lucide-react';
import { useAuthStore } from '../../store/authStore';
import { extractApiError, extractFieldErrors } from '../../lib/api';
import { notify } from '../../lib/notify';
import { InlineAlert } from '../../components/feedback/InlineAlert';
import { FormError } from '../../components/feedback/FormError';
import { ModalSheet } from '../../components/ui/ModalSheet';

export const LoginPage: React.FC = () => {
  const { login, verifyMfa, mfaRequired, loading } = useAuthStore();
  const navigate = useNavigate();

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [mfaCode, setMfaCode] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [forgotOpen, setForgotOpen] = useState(false);

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    if (loading) return;
    setError(null);
    setFieldErrors({});
    try {
      const res = await login(email.trim(), password);
      if (res.mfaRequired) {
        notify.info('Please enter your 6-digit verification code.');
      } else {
        notify.success('Login successful.');
        navigate('/dashboard');
      }
    } catch (err) {
      const msg = extractApiError(err, 'Login failed. Check your credentials and try again.');
      setError(msg);
      setFieldErrors(extractFieldErrors(err));
      notify.error(msg);
    }
  };

  const handleVerifyMfa = async (e: React.FormEvent) => {
    e.preventDefault();
    if (loading) return;
    setError(null);
    setFieldErrors({});
    try {
      await verifyMfa(mfaCode.trim());
      notify.success('Login successful.');
      navigate('/dashboard');
    } catch (err) {
      const msg = extractApiError(err, 'Invalid verification code. Please try again.');
      setError(msg);
      setFieldErrors(extractFieldErrors(err));
      notify.error(msg);
    }
  };

  return (
    <div className="min-h-screen bg-[#F7F9FC] flex flex-col justify-center px-4 py-8">
      <div className="mx-auto w-full max-w-md">
        <div className="rounded-2xl bg-white p-6 sm:p-8 shadow-sm border border-slate-200">
          <div className="flex items-center gap-3.5">
            <img
              src="/assets/anto-logo.jpg"
              alt="ANTO Grassroots Network Logo"
              className="h-14 w-14 shrink-0 rounded-full bg-white object-contain border border-slate-200"
            />
            <div>
              <h1 className="text-xl font-semibold text-[#172B3A]">ANTO Connect</h1>
              <p className="text-xs text-[#667085]">Membership &amp; Administration Portal</p>
            </div>
          </div>

          {error && (
            <div className="mt-5">
              <InlineAlert variant="error" message={error} onDismiss={() => setError(null)} />
            </div>
          )}

          {!mfaRequired ? (
            <form onSubmit={handleLogin} className="mt-6 space-y-4">
              <div>
                <label
                  htmlFor="email"
                  className="block text-sm font-medium text-[#172B3A] mb-1.5"
                >
                  Email Address
                </label>
                <input
                  id="email"
                  type="email"
                  autoComplete="username"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="name@organization.org"
                  className="min-h-11 w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-sm text-[#172B3A]"
                />
                <FormError message={fieldErrors.email} />
              </div>

              <div>
                <div className="flex items-center justify-between mb-1.5">
                  <label
                    htmlFor="password"
                    className="block text-sm font-medium text-[#172B3A]"
                  >
                    Password
                  </label>
                  <button
                    type="button"
                    onClick={() => setForgotOpen(true)}
                    className="text-xs font-medium text-[#1769AA] hover:underline"
                  >
                    Forgot password?
                  </button>
                </div>
                <div className="relative">
                  <input
                    id="password"
                    type={showPassword ? 'text' : 'password'}
                    autoComplete="current-password"
                    required
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    className="min-h-11 w-full rounded-lg border border-slate-300 bg-white pl-3.5 pr-12 py-2 text-sm text-[#172B3A]"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((v) => !v)}
                    aria-label={showPassword ? 'Hide password' : 'Show password'}
                    className="absolute right-1 top-1/2 -translate-y-1/2 inline-flex h-9 w-9 items-center justify-center rounded-md text-[#667085] hover:bg-slate-100 hover:text-[#172B3A]"
                  >
                    {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                  </button>
                </div>
                <FormError message={fieldErrors.password} />
              </div>

              <button
                type="submit"
                disabled={loading}
                className="flex min-h-11 w-full items-center justify-center gap-2 rounded-lg bg-[#1769AA] px-4 py-2.5 text-sm font-semibold text-white hover:bg-[#12548A] disabled:opacity-60 transition-colors"
              >
                <Lock className="h-4 w-4" />
                {loading ? 'Signing in...' : 'Sign In'}
              </button>
            </form>
          ) : (
            <form onSubmit={handleVerifyMfa} className="mt-6 space-y-4">
              <div className="rounded-lg bg-[#ECF8F1] p-3 text-xs text-[#14532D] border border-emerald-200 flex items-start gap-2">
                <ShieldCheck className="h-4 w-4 shrink-0 mt-0.5 text-[#23965B]" />
                <span>Enter the 6-digit verification code to complete sign-in.</span>
              </div>

              <div>
                <label
                  htmlFor="mfa-code"
                  className="block text-sm font-medium text-[#172B3A] mb-1.5"
                >
                  Verification Code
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
                  placeholder="000000"
                  className="min-h-11 w-full rounded-lg border border-slate-300 px-3.5 py-2 text-center text-lg font-code tracking-widest text-[#172B3A]"
                />
                <FormError message={fieldErrors.code} />
              </div>

              <button
                type="submit"
                disabled={loading}
                className="flex min-h-11 w-full items-center justify-center gap-2 rounded-lg bg-[#23965B] px-4 py-2.5 text-sm font-semibold text-white hover:bg-[#1B7A49] disabled:opacity-60"
              >
                <KeyRound className="h-4 w-4" />
                {loading ? 'Verifying...' : 'Verify & Continue'}
              </button>
            </form>
          )}

          <div className="mt-6 pt-4 border-t border-slate-200 flex items-center justify-between text-xs">
            <Link to="/verify-lookup" className="font-medium text-[#1769AA] hover:underline">
              Verify an ID Card &rarr;
            </Link>
            <span className="text-[#667085]">Authorized Access Only</span>
          </div>
        </div>

        <p className="mt-5 text-center text-xs text-[#667085]">
          Powered by Coding Technology of Coding Group PLC
        </p>
      </div>

      <ModalSheet
        open={forgotOpen}
        onClose={() => setForgotOpen(false)}
        title="Password Recovery"
        maxWidthClass="sm:max-w-md"
      >
        <div className="space-y-3 text-sm text-[#172B3A]">
          <p className="text-[#667085]">
            ANTO Connect uses invitation-only accounts. To reset your password or unlock your
            account, please contact your LGA Coordinator or the Central Secretariat System
            Administrator.
          </p>
          <button
            type="button"
            onClick={() => setForgotOpen(false)}
            className="min-h-11 w-full rounded-lg bg-[#1769AA] px-4 py-2 text-sm font-semibold text-white"
          >
            Back to Sign In
          </button>
        </div>
      </ModalSheet>
    </div>
  );
};
