import React, { useEffect, useRef, useState } from 'react';
import { useParams, Link } from 'react-router-dom';
import { ShieldCheck, ShieldX, Search, Camera, CameraOff } from 'lucide-react';
import { apiClient, extractApiError } from '../../lib/api';
import { notify } from '../../lib/notify';
import { InlineAlert } from '../../components/feedback/InlineAlert';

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
  const [scanning, setScanning] = useState(false);

  const videoRef = useRef<HTMLVideoElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);

  const stopCamera = () => {
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((t) => t.stop());
      streamRef.current = null;
    }
    setScanning(false);
  };

  useEffect(() => {
    return () => stopCamera();
  }, []);

  const extractTokenFromInput = (raw: string): string => {
    const trimmed = raw.trim();
    const match = trimmed.match(/\/verify\/([A-Za-z0-9_-]+)/);
    return match ? match[1] : trimmed;
  };

  const runVerification = async (rawInput: string) => {
    const cleaned = extractTokenFromInput(rawInput);
    if (!cleaned) return;
    setLoading(true);
    setError(null);
    try {
      const res = await apiClient.get<{ data: VerifyResult }>(
        `/verify/${encodeURIComponent(cleaned)}`
      );
      setResult(res.data.data);
      if (res.data.data.valid) {
        notify.success('ID card verified as valid.');
      } else {
        notify.warning('ID card is invalid or inactive.');
      }
    } catch (err) {
      const msg = extractApiError(err, 'Unable to verify this ID card.');
      setError(msg);
      notify.error(msg);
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

  const startCameraScan = async () => {
    setError(null);
    const Detector = (window as unknown as { BarcodeDetector?: unknown }).BarcodeDetector as
      | (new (opts: { formats: string[] }) => {
          detect: (src: HTMLVideoElement) => Promise<Array<{ rawValue: string }>>;
        })
      | undefined;

    if (!navigator.mediaDevices?.getUserMedia || !Detector) {
      setError(
        'Live camera scanning is not supported in this browser. Please scan with your phone camera app or enter the verification reference below.'
      );
      return;
    }

    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: 'environment' },
      });
      streamRef.current = stream;
      setScanning(true);

      setTimeout(() => {
        if (videoRef.current) {
          videoRef.current.srcObject = stream;
          videoRef.current.play().catch(() => {});
        }
      }, 50);

      const detector = new Detector({ formats: ['qr_code'] });
      const tick = async () => {
        if (!streamRef.current || !videoRef.current) return;
        try {
          const codes = await detector.detect(videoRef.current);
          if (codes.length > 0 && codes[0].rawValue) {
            stopCamera();
            const val = codes[0].rawValue;
            setTokenInput(val);
            await runVerification(val);
            return;
          }
        } catch {
          // Continue scanning frames
        }
        if (streamRef.current) {
          requestAnimationFrame(tick);
        }
      };
      requestAnimationFrame(tick);
    } catch {
      setError('Camera permission was denied. Please enter the verification reference manually.');
      stopCamera();
    }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    runVerification(tokenInput);
  };

  return (
    <div className="min-h-screen bg-[#F7F9FC] flex flex-col justify-center px-4 py-8">
      <div className="mx-auto w-full max-w-lg">
        <div className="rounded-2xl bg-white p-6 sm:p-8 shadow-sm border border-slate-200">
          <div className="flex items-center gap-3.5">
            <img
              src="/assets/anto-logo.jpg"
              alt="ANTO Grassroots Network Logo"
              className="h-12 w-12 shrink-0 rounded-full bg-white object-contain border border-slate-200"
            />
            <div>
              <h1 className="text-lg font-semibold text-[#172B3A]">ID Card Verification</h1>
              <p className="text-xs text-[#667085]">
                Scan a card QR code or enter a verification reference
              </p>
            </div>
          </div>

          <div className="mt-5 flex flex-col gap-3">
            <button
              type="button"
              onClick={scanning ? stopCamera : startCameraScan}
              className="inline-flex min-h-11 w-full items-center justify-center gap-2 rounded-lg border border-slate-300 bg-[#F7F9FC] px-4 py-2 text-sm font-medium text-[#172B3A] hover:bg-slate-100"
            >
              {scanning ? (
                <>
                  <CameraOff className="h-4 w-4 text-[#C62828]" />
                  Stop Camera Scanner
                </>
              ) : (
                <>
                  <Camera className="h-4 w-4 text-[#1769AA]" />
                  Scan QR Code with Camera
                </>
              )}
            </button>

            {scanning && (
              <div className="rounded-xl overflow-hidden border border-slate-300 bg-black aspect-video">
                <video ref={videoRef} playsInline muted className="w-full h-full object-cover" />
              </div>
            )}

            <form onSubmit={handleSubmit} className="flex flex-col sm:flex-row gap-2">
              <label htmlFor="qr-token" className="sr-only">
                Verification Reference
              </label>
              <input
                id="qr-token"
                type="text"
                value={tokenInput}
                onChange={(e) => setTokenInput(e.target.value)}
                placeholder="Enter verification link or reference..."
                required
                className="min-h-11 flex-1 rounded-lg border border-slate-300 px-3.5 py-2 text-sm font-code text-[#172B3A]"
              />
              <button
                type="submit"
                disabled={loading}
                className="inline-flex min-h-11 items-center justify-center gap-2 rounded-lg bg-[#1769AA] px-5 py-2 text-sm font-semibold text-white hover:bg-[#12548A] disabled:opacity-60"
              >
                <Search className="h-4 w-4" />
                {loading ? 'Checking...' : 'Verify'}
              </button>
            </form>
          </div>

          {error && (
            <div className="mt-4">
              <InlineAlert variant="error" message={error} onDismiss={() => setError(null)} />
            </div>
          )}

          {result && (
            <div
              role="status"
              className={`mt-5 rounded-xl p-5 border ${
                result.valid
                  ? 'bg-[#ECF8F1] border-[#23965B] text-[#14532D]'
                  : 'bg-[#FEF2F2] border-[#C62828] text-[#991B1B]'
              }`}
            >
              <div className="flex items-center gap-3">
                {result.valid ? (
                  <ShieldCheck className="h-8 w-8 text-[#23965B] shrink-0" />
                ) : (
                  <ShieldX className="h-8 w-8 text-[#C62828] shrink-0" />
                )}
                <div>
                  <div className="text-base font-semibold">
                    {result.valid ? 'Valid Membership Card' : 'Invalid or Inactive Card'}
                  </div>
                  <div className="text-xs opacity-80">
                    Checked {new Date(result.verified_at).toLocaleString()}
                  </div>
                </div>
              </div>

              {result.valid ? (
                <dl className="mt-4 grid grid-cols-1 gap-2 border-t border-emerald-200 pt-3 text-sm">
                  <div className="flex justify-between">
                    <dt className="text-[#1B7A49]">Member ID</dt>
                    <dd className="font-semibold font-code">{result.public_member_id}</dd>
                  </div>
                  <div className="flex justify-between">
                    <dt className="text-[#1B7A49]">Name</dt>
                    <dd className="font-semibold">{result.display_name}</dd>
                  </div>
                  <div className="flex justify-between">
                    <dt className="text-[#1B7A49]">Organization</dt>
                    <dd className="font-medium">{result.organization}</dd>
                  </div>
                </dl>
              ) : (
                <p className="mt-3 text-xs border-t border-red-200 pt-3">
                  This ID card is expired, revoked, replaced, or not recognized.
                </p>
              )}
            </div>
          )}

          <div className="mt-6 pt-4 border-t border-slate-200 flex items-center justify-between text-xs text-[#667085]">
            <Link to="/login" className="font-medium text-[#1769AA] hover:underline">
              Staff Sign In
            </Link>
            <span>Public Verification</span>
          </div>
        </div>
        <p className="mt-5 text-center text-xs text-[#667085]">
          Powered by Coding Technology of Coding Group PLC
        </p>
      </div>
    </div>
  );
};
