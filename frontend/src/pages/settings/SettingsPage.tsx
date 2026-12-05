import React, { useEffect, useState } from 'react';
import { Settings, ShieldCheck } from 'lucide-react';
import { apiClient, extractApiError } from '../../lib/api';
import { notify } from '../../lib/notify';
import { PageHeader } from '../../components/ui/PageHeader';
import { LoadingSkeleton } from '../../components/ui/LoadingSkeleton';
import { InlineAlert } from '../../components/feedback/InlineAlert';

export const SettingsPage: React.FC = () => {
  const [wardSlots, setWardSlots] = useState<number>(5);
  const [ninEnabled, setNinEnabled] = useState<boolean>(false);
  const [vinMode, setVinMode] = useState<string>('optional');
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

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
      .catch((err) => {
        const msg = extractApiError(err, 'Unable to load system configuration.');
        setError(msg);
        notify.error(msg);
      })
      .finally(() => setLoading(false));
  }, []);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (saving) return;
    setSaving(true);
    setError(null);
    try {
      await apiClient.post('/governance/settings', {
        ward_committee_slots: wardSlots,
        nin_collection_enabled: ninEnabled,
      });
      notify.success('Settings updated successfully.');
    } catch (err) {
      notify.error(extractApiError(err, 'Unable to save settings. Please try again.'));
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

      {error && <InlineAlert variant="error" message={error} onDismiss={() => setError(null)} />}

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

            <div className="flex items-center justify-between rounded-lg bg-[#F7F9FC] px-3.5 py-2.5 border border-slate-200/80 text-sm">
              <label htmlFor="nin-toggle" className="text-[#172B3A] font-medium cursor-pointer">
                Enable National ID (NIN) Collection
              </label>
              <input
                id="nin-toggle"
                type="checkbox"
                checked={ninEnabled}
                onChange={(e) => setNinEnabled(e.target.checked)}
                className="h-5 w-5 rounded border-slate-300 text-[#1769AA]"
              />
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
                <span className="text-xs font-semibold text-[#1769AA]">
                  {ninEnabled ? 'Enabled (Encrypted)' : 'Disabled'}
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
