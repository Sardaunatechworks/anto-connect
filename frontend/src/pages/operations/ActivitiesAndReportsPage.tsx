import React, { useEffect, useState } from 'react';
import { CalendarPlus, Download, FileSpreadsheet, CalendarDays } from 'lucide-react';
import { apiClient, extractApiError } from '../../lib/api';
import { notify } from '../../lib/notify';
import { LocationCascadeSelect } from '../../components/common/LocationCascadeSelect';
import { PageHeader } from '../../components/ui/PageHeader';
import { EmptyState } from '../../components/ui/EmptyState';
import { LoadingSkeleton } from '../../components/ui/LoadingSkeleton';
import { InlineAlert } from '../../components/feedback/InlineAlert';
import { FormError } from '../../components/feedback/FormError';
import { useAuthStore } from '../../store/authStore';
import type { DashboardSummary } from '../../types/domain';

interface ActivityItem {
  id: number;
  title: string;
  activity_date: string;
  unit_label: string;
  aggregate_attendance: number | null;
  summary: string | null;
  creator_name: string;
}

export const ActivitiesAndReportsPage: React.FC = () => {
  const { hasPermission } = useAuthStore();
  const [activities, setActivities] = useState<ActivityItem[]>([]);
  const [summary, setSummary] = useState<DashboardSummary | null>(null);
  const [loading, setLoading] = useState(true);

  const [title, setTitle] = useState('');
  const [activityDate, setActivityDate] = useState(new Date().toISOString().split('T')[0]);
  const [attendance, setAttendance] = useState('');
  const [notes, setNotes] = useState('');
  const [lgaId, setLgaId] = useState<number | ''>('');
  const [wardId, setWardId] = useState<number | ''>('');
  const [savingActivity, setSavingActivity] = useState(false);

  const [exportPurpose, setExportPurpose] = useState('');
  const [exportError, setExportError] = useState<string | null>(null);
  const [exporting, setExporting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const loadData = async () => {
    setLoading(true);
    try {
      const [actRes, sumRes] = await Promise.all([
        apiClient.get<{ data: ActivityItem[] }>('/activities'),
        apiClient.get<{ data: DashboardSummary }>('/dashboard/summary'),
      ]);
      setActivities(actRes.data.data);
      setSummary(sumRes.data.data);
    } catch (err) {
      const msg = extractApiError(err, 'Something went wrong while loading activities and reports.');
      setError(msg);
      notify.error(msg);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, []);

  const createActivity = async (e: React.FormEvent) => {
    e.preventDefault();
    if (savingActivity) return;
    setSavingActivity(true);
    setError(null);
    try {
      await apiClient.post('/activities', {
        title: title.trim(),
        activity_date: activityDate,
        lga_id: lgaId || null,
        ward_id: wardId || null,
        aggregate_attendance: attendance ? Number(attendance) : null,
        summary: notes.trim() || null,
      });
      setTitle('');
      setAttendance('');
      setNotes('');
      notify.success('Activity recorded successfully.');
      await loadData();
    } catch (err) {
      notify.error(extractApiError(err, 'Unable to save activity.'));
    } finally {
      setSavingActivity(false);
    }
  };

  const handleScopedExport = async (e: React.FormEvent) => {
    e.preventDefault();
    if (exporting) return;
    if (exportPurpose.trim().length < 10) {
      setExportError('Please enter a brief purpose (at least 10 characters).');
      notify.warning('Some required fields are incomplete.');
      return;
    }
    setExportError(null);
    setExporting(true);
    notify.info('Your report is being prepared.');
    try {
      const res = await apiClient.post(
        '/reports/export-members',
        { purpose: exportPurpose.trim() },
        { responseType: 'blob' }
      );
      const url = window.URL.createObjectURL(new Blob([res.data], { type: 'text/csv' }));
      const link = document.createElement('a');
      link.href = url;
      link.setAttribute(
        'download',
        `anto-connect-members-${new Date().toISOString().slice(0, 10)}.csv`
      );
      document.body.appendChild(link);
      link.click();
      link.remove();
      window.URL.revokeObjectURL(url);
      setExportPurpose('');
      notify.success('Report generated successfully.');
    } catch (err) {
      notify.error(extractApiError(err, 'Unable to generate report.'));
    } finally {
      setExporting(false);
    }
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="Activities & Reports"
        subtitle="View location summaries, export authorized rosters, and log coordination meetings."
      />

      {error && <InlineAlert variant="error" message={error} onDismiss={() => setError(null)} />}

      {summary && (
        <div className="rounded-xl bg-white border border-slate-200 shadow-2xs overflow-hidden">
          <div className="px-5 py-3.5 border-b border-slate-200">
            <h2 className="text-sm font-semibold text-[#172B3A]">
              Location Membership &amp; Committee Report
            </h2>
          </div>
          <div className="overflow-x-auto">
            <table className="min-w-full divide-y divide-slate-200 text-sm">
              <thead className="bg-[#F7F9FC] text-left text-xs font-medium text-[#667085]">
                <tr>
                  <th className="px-5 py-3">LGA</th>
                  <th className="px-4 py-3">Wards</th>
                  <th className="px-4 py-3">Polling Units</th>
                  <th className="px-4 py-3">Active Members</th>
                  <th className="px-5 py-3">Committee Positions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200">
                {summary.lga_breakdown.map((row) => (
                  <tr key={row.lga_code}>
                    <td className="px-5 py-3 font-medium text-[#172B3A]">{row.lga_name}</td>
                    <td className="px-4 py-3 font-code text-[#667085]">{row.ward_count}</td>
                    <td className="px-4 py-3 font-code text-[#667085]">{row.pu_count}</td>
                    <td className="px-4 py-3 font-code font-semibold text-[#23965B]">
                      {row.active_members.toLocaleString()}
                    </td>
                    <td className="px-5 py-3 font-code text-[#172B3A]">
                      {row.filled_slots.toLocaleString()} / {row.total_slots.toLocaleString()}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {hasPermission('exports.execute') && (
        <form
          onSubmit={handleScopedExport}
          className="rounded-xl bg-white p-5 border border-slate-200 shadow-2xs space-y-3"
        >
          <div className="flex items-center gap-2">
            <FileSpreadsheet className="h-5 w-5 text-[#1769AA]" />
            <h2 className="text-sm font-semibold text-[#172B3A]">Export Membership Report (CSV)</h2>
          </div>
          <div className="flex flex-col sm:flex-row gap-2.5">
            <div className="flex-1">
              <input
                type="text"
                required
                disabled={exporting}
                aria-label="Purpose of export"
                value={exportPurpose}
                onChange={(e) => {
                  setExportPurpose(e.target.value);
                  if (exportError) setExportError(null);
                }}
                placeholder="Enter reason for downloading this report..."
                className="min-h-11 w-full rounded-lg border border-slate-300 px-3.5 py-2 text-sm"
              />
              <FormError message={exportError} />
            </div>
            <button
              type="submit"
              disabled={exporting}
              className="inline-flex min-h-11 items-center justify-center gap-2 rounded-lg bg-[#1769AA] px-5 py-2 text-sm font-semibold text-white hover:bg-[#12548A] disabled:opacity-60"
            >
              <Download className="h-4 w-4" />
              {exporting ? 'Preparing...' : 'Download CSV'}
            </button>
          </div>
        </form>
      )}

      {hasPermission('activities.create') && (
        <form
          onSubmit={createActivity}
          className="rounded-xl bg-white p-5 border border-slate-200 shadow-2xs space-y-4"
        >
          <h2 className="text-sm font-semibold text-[#172B3A] flex items-center gap-2">
            <CalendarPlus className="h-4 w-4 text-[#23965B]" />
            Record Meeting or Activity
          </h2>

          <LocationCascadeSelect
            lgaId={lgaId}
            wardId={wardId}
            puId=""
            requirePu={false}
            required={false}
            onChange={({ lgaId: l, wardId: w }) => {
              setLgaId(l);
              setWardId(w);
            }}
          />

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            <div className="sm:col-span-2">
              <label htmlFor="act-title" className="block text-xs font-medium text-[#172B3A] mb-1">
                Activity Title *
              </label>
              <input
                id="act-title"
                type="text"
                required
                disabled={savingActivity}
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="e.g. Monthly Ward Coordination Meeting"
                className="min-h-11 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label htmlFor="act-date" className="block text-xs font-medium text-[#172B3A] mb-1">
                Date *
              </label>
              <input
                id="act-date"
                type="date"
                required
                disabled={savingActivity}
                value={activityDate}
                onChange={(e) => setActivityDate(e.target.value)}
                className="min-h-11 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            <div>
              <label htmlFor="act-att" className="block text-xs font-medium text-[#172B3A] mb-1">
                Attendance Count
              </label>
              <input
                id="act-att"
                type="number"
                min={1}
                disabled={savingActivity}
                value={attendance}
                onChange={(e) => setAttendance(e.target.value)}
                placeholder="e.g. 24"
                className="min-h-11 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
            </div>
            <div className="sm:col-span-2">
              <label htmlFor="act-notes" className="block text-xs font-medium text-[#172B3A] mb-1">
                Summary Notes
              </label>
              <input
                id="act-notes"
                type="text"
                disabled={savingActivity}
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                placeholder="Brief summary of meeting outcomes..."
                className="min-h-11 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
            </div>
          </div>

          <div className="flex justify-end">
            <button
              type="submit"
              disabled={savingActivity}
              className="min-h-11 rounded-lg bg-[#23965B] px-5 py-2 text-sm font-semibold text-white hover:bg-[#1B7A49] disabled:opacity-60"
            >
              {savingActivity ? 'Saving...' : 'Save Activity'}
            </button>
          </div>
        </form>
      )}

      {loading ? (
        <LoadingSkeleton rows={3} />
      ) : activities.length === 0 ? (
        <EmptyState
          icon={CalendarDays}
          title="No activities recorded yet"
          description="Record a committee meeting or grassroots activity above."
        />
      ) : (
        <div className="rounded-xl bg-white border border-slate-200 shadow-2xs divide-y divide-slate-200">
          {activities.map((act) => (
            <div
              key={act.id}
              className="p-4 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-1.5"
            >
              <div>
                <div className="font-medium text-[#172B3A] text-sm">{act.title}</div>
                <div className="text-xs text-[#667085]">
                  {act.unit_label} {act.summary ? `• ${act.summary}` : ''}
                </div>
              </div>
              <div className="text-xs font-code text-[#667085] shrink-0">
                {act.activity_date}
                {act.aggregate_attendance ? ` • ${act.aggregate_attendance} attendees` : ''}
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
};
