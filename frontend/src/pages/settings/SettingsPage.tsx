import React, { useEffect, useState } from 'react';
import { Settings, ShieldCheck } from 'lucide-react';
import { apiClient, extractApiError } from '../../lib/api';
import { PageHeader } from '../../components/ui/PageHeader';
import { LoadingSkeleton } from '../../components/ui/LoadingSkeleton';
import { ToastBanner } from '../../components/ui/ToastBanner';

export const SettingsPage: React.FC = () => {
  const [wardSlots, setWardSlots] = useState<number>(5);
  const [ninEnabled, setNinEnabled] = useState<boolean>(false);
  const [vinMode, setVinMode] = useState<string>('optional');
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);

  useEffect(() => {
    apiClient
      .get<{
        data: {
          ward_committee_slots: number;
          nin_collection_enabled: boolean;
          vin_mode: string;
        };
      }>('/governance/settings')
      .then((res) => {
        setWardSlots(res.data.data.ward_committee_slots ?? 5);
        setNinEnabled(Boolean(res.data.data.nin_collection_enabled));
        setVinMode(res.data.data.vin_mode ?? 'optional');
      })
      .catch((err) => setError(extractApiError(err)))
      .finally(() => setLoading(false));
  }, []);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setError(null);
    setMessage(null);
    try {
      await apiClient.post('/governance/settings', {
        ward_committee_slots: wardSlots,
      });
      setMessage(
        `System configuration updated. Total committee capacity is now ${
          wardSlots === 5 ? '6,943' : '6,965'
        } positions.`
      );
    } catch (err) {
      setError(extractApiError(err));
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-5">
      <PageHeader
        title="Settings"
        subtitle="Manage committee capacity, privacy rules, and branding configuration."
      />

      {error && <ToastBanner type="error" message={error} onDismiss={() => setError(null)} />}
      {message && (
        <ToastBanner type="success" message={message} onDismiss={() => setMessage(null)} />
      )}

      {loading ? (
        <LoadingSkeleton rows={3} />
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <form
            onSubmit={handleSave}
            className="rounded-xl bg-white p-5 border border-slate-200 shadow-2xs space-y-4"
          >
            <div className="flex items-center gap-2">
              <Settings className="h-5 w-5 text-[#1769AA]" />
              <h2 className="text-base font-semibold text-[#172B3A]">System Configuration</h2>
            </div>

            <div>
              <label
                htmlFor="ward-slots-select"
                className="block text-sm font-medium text-[#172B3A] mb-1.5"
              >
                Ward Committee Positions per Ward
              </label>
              <select
                id="ward-slots-select"
                value={wardSlots}
                onChange={(e) => setWardSlots(Number(e.target.value))}
                className="min-h-11 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
              >
                <option value={5}>5 Positions per Ward (6,943 total positions)</option>
                <option value={6}>6 Positions per Ward (6,965 total positions)</option>
              </select>
            </div>

            <button
              type="submit"
              disabled={saving}
              className="min-h-11 rounded-lg bg-[#1769AA] px-5 py-2 text-sm font-semibold text-white hover:bg-[#12548A] disabled:opacity-60"
            >
              {saving ? 'Saving...' : 'Save Configuration'}
            </button>
          </form>

          <div className="rounded-xl bg-white p-5 border border-slate-200 shadow-2xs space-y-4">
            <div className="flex items-center gap-2">
              <ShieldCheck className="h-5 w-5 text-[#23965B]" />
              <h2 className="text-base font-semibold text-[#172B3A]">
                Data Collection &amp; Branding
              </h2>
            </div>
            <div className="space-y-3 text-sm">
              <div className="flex items-center justify-between rounded-lg bg-[#F7F9FC] px-3.5 py-2.5 border border-slate-200/80">
                <span className="text-[#172B3A]">National ID (NIN) Collection</span>
                <span className="text-xs font-semibold text-[#667085]">
                  {ninEnabled ? 'Enabled' : 'Disabled'}
                </span>
              </div>
              <div className="flex items-center justify-between rounded-lg bg-[#F7F9FC] px-3.5 py-2.5 border border-slate-200/80">
                <span className="text-[#172B3A]">Voter ID (VIN) Field</span>
                <span className="text-xs font-semibold capitalize text-[#1769AA]">{vinMode}</span>
              </div>
              <div className="flex items-center justify-between rounded-lg bg-[#F7F9FC] px-3.5 py-2.5 border border-slate-200/80">
                <span className="text-[#172B3A]">Official Organization Logo</span>
                <img
                  src="/assets/anto-logo.jpg"
                  alt="ANTO Logo"
                  className="h-8 w-8 rounded-full object-contain border border-slate-200 bg-white"
                />
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
