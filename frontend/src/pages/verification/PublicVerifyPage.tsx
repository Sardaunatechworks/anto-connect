import React, { useEffect, useState } from 'react';
import { useParams, Link } from 'react-router-dom';
import { ShieldCheck, ShieldX, Search } from 'lucide-react';
import { apiClient, extractApiError } from '../../lib/api';

interface VerifyResult {
  valid: boolean;
  status: string;
  public_member_id?: string;
  display_name?: string;
  organization?: string;
  verified_at: string;
}

export const PublicVerifyPage: React.FC = () => {
  const { token: urlToken } = useParams<{ token?: string }>();
  const [tokenInput, setTokenInput] = useState(urlToken ?? '');
  const [result, setResult] = useState<VerifyResult | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const runVerification = async (rawToken: string) => {
    const cleaned = rawToken.trim();
    if (!cleaned) return;
    setLoading(true);
    setError(null);
    try {
      const res = await apiClient.get<{ data: VerifyResult }>(
        `/verify/${encodeURIComponent(cleaned)}`
      );
      setResult(res.data.data);
    } catch (err) {
      setError(extractApiError(err));
      setResult(null);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (urlToken) {
      setTokenInput(urlToken);
      runVerification(urlToken);
    }
  }, [urlToken]);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    runVerification(tokenInput);
  };

  return (
    <div className="min-h-screen bg-slate-100 flex flex-col justify-center px-4 py-8">
      <div className="mx-auto w-full max-w-lg">
        <div className="rounded-2xl bg-white p-6 sm:p-8 shadow-md border border-slate-200 border-t-4 border-t-[#157347]">
          <div className="flex items-center gap-3.5">
            <img
              src="/assets/anto-logo.jpg"
              alt="ANTO Grassroots Network Logo"
              className="h-12 w-12 shrink-0 rounded-full bg-white object-contain p-0.5 ring-2 ring-[#157347]"
            />
            <div>
              <h1 className="text-lg font-bold text-slate-900">
                AGCN Official Card Verification
              </h1>
              <p className="text-xs text-slate-600">
                ANTO Grassroots Coordination Network • Minimal Status Lookup (FR-13)
              </p>
            </div>
          </div>

          <form onSubmit={handleSubmit} className="mt-5 flex flex-col sm:flex-row gap-2">
            <label htmlFor="qr-token" className="sr-only">
              Opaque Verification Token
            </label>
            <input
              id="qr-token"
              type="text"
              value={tokenInput}
              onChange={(e) => setTokenInput(e.target.value)}
              placeholder="Paste or scan opaque verification token..."
              required
              className="min-h-12 flex-1 rounded-lg border border-slate-300 px-3.5 py-2 text-sm font-code text-slate-900"
            />
            <button
              type="submit"
              disabled={loading}
              className="inline-flex min-h-12 items-center justify-center gap-2 rounded-lg bg-[#0f4c81] px-5 py-2.5 text-sm font-bold text-white hover:bg-[#092c4c] disabled:opacity-60"
            >
              <Search className="h-4 w-4" />
              {loading ? 'Checking...' : 'Verify'}
            </button>
          </form>

          {error && (
            <div
              role="alert"
              className="mt-4 rounded-lg bg-amber-50 p-3 text-sm text-amber-900 border border-amber-200"
            >
              {error}
            </div>
          )}

          {result && (
            <div
              role="status"
              className={`mt-6 rounded-xl p-5 border-2 ${
                result.valid
                  ? 'bg-emerald-50 border-emerald-600 text-emerald-950'
                  : 'bg-red-50 border-red-600 text-red-950'
              }`}
            >
              <div className="flex items-center gap-3">
                {result.valid ? (
                  <ShieldCheck className="h-9 w-9 text-emerald-700 shrink-0" />
                ) : (
                  <ShieldX className="h-9 w-9 text-red-700 shrink-0" />
                )}
                <div>
                  <div className="text-base font-extrabold uppercase tracking-wide">
                    {result.valid ? 'Valid Active Membership Card' : 'Invalid / Inactive Credential'}
                  </div>
                  <div className="text-xs opacity-80">
                    Checked at {new Date(result.verified_at).toLocaleString('en-NG')}
                  </div>
                </div>
              </div>

              {result.valid ? (
                <dl className="mt-4 grid grid-cols-1 gap-2 border-t border-emerald-200 pt-3 text-sm">
                  <div className="flex justify-between">
                    <dt className="font-medium text-emerald-900">Member ID:</dt>
                    <dd className="font-bold font-code">{result.public_member_id}</dd>
                  </div>
                  <div className="flex justify-between">
                    <dt className="font-medium text-emerald-900">Cardholder:</dt>
                    <dd className="font-bold">{result.display_name}</dd>
                  </div>
                  <div className="flex justify-between">
                    <dt className="font-medium text-emerald-900">Network:</dt>
                    <dd className="font-semibold">{result.organization}</dd>
                  </div>
                </dl>
              ) : (
                <p className="mt-3 text-xs text-red-900 border-t border-red-200 pt-3">
                  This credential is unknown, expired, replaced, or revoked. Per privacy controls
                  (SRS §9), no personal details are disclosed for invalid tokens.
                </p>
              )}
            </div>
          )}

          <div className="mt-6 pt-4 border-t border-slate-200 flex items-center justify-between text-xs text-slate-600">
            <Link to="/login" className="font-semibold text-[#0f4c81] hover:underline">
              Authorized Staff Portal
            </Link>
            <span>Zero Tracking • Minimal Response</span>
          </div>
        </div>
        <p className="mt-4 text-center text-xs text-slate-600 font-medium">
          Powered by Coding Technology of Coding Group PLC
        </p>
      </div>
    </div>
  );
};
