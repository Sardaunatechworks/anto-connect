import React, { useEffect, useState } from 'react';
import { CalendarPlus, Download, FileSpreadsheet, CalendarDays } from 'lucide-react';
import { apiClient, extractApiError } from '../../lib/api';
import { LocationCascadeSelect } from '../../components/common/LocationCascadeSelect';
import { PageHeader } from '../../components/ui/PageHeader';
import { EmptyState } from '../../components/ui/EmptyState';
import { LoadingSkeleton } from '../../components/ui/LoadingSkeleton';
import { ToastBanner } from '../../components/ui/ToastBanner';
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

  const [exportPurpose, setExportPurpose] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);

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
      setError(extractApiError(err));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, []);

  const createActivity = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setMessage(null);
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
      setMessage('Activity recorded.');
      await loadData();
    } catch (err) {
      setError(extractApiError(err));
    }
  };

  const handleScopedExport = async (e: React.FormEvent) => {
    e.preventDefault();
    if (exportPurpose.trim().length < 10) {
      setError('Please enter a brief purpose (at least 10 characters) for this export.');
      return;
    }
    setError(null);
    setMessage(null);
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
      setMessage('Member report downloaded.');
    } catch (err) {
      setError(extractApiError(err));
    }
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="Activities & Reports"
        subtitle="View location summaries, export authorized rosters, and log coordination meetings."
      />

      {error && <ToastBanner type="error" message={error} onDismiss={() => setError(null)} />}
      {message && (
        <ToastBanner type="success" message={message} onDismiss={() => setMessage(null)} />
      )}

      {/* Location-based Summary Report */}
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

      {/* Authorized Roster Export */}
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
            <input
              type="text"
              required
              aria-label="Purpose of export"
              value={exportPurpose}
              onChange={(e) => setExportPurpose(e.target.value)}
              placeholder="Enter reason for downloading this report..."
              className="min-h-11 flex-1 rounded-lg border border-slate-300 px-3.5 py-2 text-sm"
            />
            <button
              type="submit"
              className="inline-flex min-h-11 items-center justify-center gap-2 rounded-lg bg-[#1769AA] px-5 py-2 text-sm font-semibold text-white hover:bg-[#12548A]"
            >
              <Download className="h-4 w-4" />
              Download CSV
            </button>
          </div>
        </form>
      )}

      {/* Record Activity */}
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
              className="min-h-11 rounded-lg bg-[#23965B] px-5 py-2 text-sm font-semibold text-white hover:bg-[#1B7A49]"
            >
              Save Activity
            </button>
          </div>
        </form>
      )}

      {/* Activity Records List */}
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
