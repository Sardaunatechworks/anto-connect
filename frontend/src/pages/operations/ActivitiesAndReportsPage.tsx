import React, { useEffect, useState } from 'react';
import { CalendarPlus, Download, FileSpreadsheet } from 'lucide-react';
import { apiClient, extractApiError } from '../../lib/api';
import { LocationCascadeSelect } from '../../components/common/LocationCascadeSelect';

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
  const [activities, setActivities] = useState<ActivityItem[]>([]);
  const [title, setTitle] = useState('');
  const [activityDate, setActivityDate] = useState(new Date().toISOString().split('T')[0]);
  const [attendance, setAttendance] = useState('');
  const [summary, setSummary] = useState('');
  const [lgaId, setLgaId] = useState<number | ''>('');
  const [wardId, setWardId] = useState<number | ''>('');

  const [exportPurpose, setExportPurpose] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);

  const loadActivities = async () => {
    try {
      const res = await apiClient.get<{ data: ActivityItem[] }>('/activities');
      setActivities(res.data.data);
    } catch (err) {
      setError(extractApiError(err));
    }
  };

  useEffect(() => {
    loadActivities();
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
        summary: summary.trim() || null,
      });
      setTitle('');
      setAttendance('');
      setSummary('');
      setMessage('Coordination meeting / activity recorded (FR-17).');
      await loadActivities();
    } catch (err) {
      setError(extractApiError(err));
    }
  };

  const handleScopedExport = async (e: React.FormEvent) => {
    e.preventDefault();
    if (exportPurpose.trim().length < 10) {
      setError('Enter a clear operational purpose (minimum 10 characters) to authorize export (FR-16).');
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
      link.setAttribute('download', `agcn-scoped-members-${new Date().toISOString().slice(0, 10)}.csv`);
      document.body.appendChild(link);
      link.click();
      link.remove();
      window.URL.revokeObjectURL(url);
      setExportPurpose('');
      setMessage('Scoped CSV export generated (NIN/VIN/DOB/Address excluded) and logged to Audit.');
    } catch (err) {
      setError(extractApiError(err));
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-slate-900">
          Activities, Scoped Reports &amp; Controlled Exports
        </h1>
        <p className="mt-1 text-sm text-slate-600">
          Record grassroots meetings without behavioral/opinion profiling (FR-17), and run
          permission-gated, purpose-logged exports (FR-15, FR-16).
        </p>
      </div>

      {error && (
        <div role="alert" className="rounded-xl bg-red-50 p-4 text-sm text-red-800 border border-red-200">
          {error}
        </div>
      )}
      {message && (
        <div role="status" className="rounded-xl bg-emerald-50 p-4 text-sm text-emerald-900 border border-emerald-200">
          {message}
        </div>
      )}

      {/* Controlled Export Box (FR-16) */}
      <form
        onSubmit={handleScopedExport}
        className="rounded-2xl bg-white p-5 shadow-xs border-2 border-[#0f4c81]/25 space-y-3"
      >
        <div className="flex items-center gap-2">
          <FileSpreadsheet className="h-5 w-5 text-[#0f4c81]" />
          <h2 className="text-base font-bold text-slate-900">
            Permission-Gated Scoped Roster Export (FR-16)
          </h2>
        </div>
        <p className="text-xs text-slate-600">
          Exports are strictly limited to your organizational scope, omit NIN/VIN/DOB/Address by
          default, and write an immutable audit entry with your stated purpose.
        </p>
        <div className="flex flex-col sm:flex-row gap-3">
          <input
            type="text"
            required
            aria-label="Mandatory export purpose"
            value={exportPurpose}
            onChange={(e) => setExportPurpose(e.target.value)}
            placeholder="State official administrative purpose for this export..."
            className="min-h-11 flex-1 rounded-lg border border-slate-300 px-3.5 py-2 text-sm"
          />
          <button
            type="submit"
            className="inline-flex min-h-11 items-center justify-center gap-2 rounded-lg bg-[#0f4c81] px-5 py-2.5 text-sm font-bold text-white hover:bg-[#092c4c]"
          >
            <Download className="h-4 w-4" />
            Authorize &amp; Download CSV
          </button>
        </div>
      </form>

      {/* Record Activity (FR-17) */}
      <form
        onSubmit={createActivity}
        className="rounded-2xl bg-white p-5 shadow-xs border border-slate-200 space-y-4"
      >
        <h2 className="text-base font-bold text-slate-900 flex items-center gap-2">
          <CalendarPlus className="h-5 w-5 text-[#157347]" />
          Log Committee Meeting / Coordination Activity
        </h2>

        <LocationCascadeSelect
          lgaId={lgaId}
          wardId={wardId}
          puId=""
          requirePu={false}
          onChange={({ lgaId: l, wardId: w }) => {
            setLgaId(l);
            setWardId(w);
          }}
        />

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
          <div className="sm:col-span-2">
            <label htmlFor="act-title" className="block text-xs font-bold text-slate-700 mb-1">
              Meeting / Activity Title *
            </label>
            <input
              id="act-title"
              type="text"
              required
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="e.g. Monthly Ward Committee Coordination Briefing"
              className="min-h-11 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
            />
          </div>
          <div>
            <label htmlFor="act-date" className="block text-xs font-bold text-slate-700 mb-1">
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

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
          <div>
            <label htmlFor="act-att" className="block text-xs font-bold text-slate-700 mb-1">
              Aggregate Attendance Count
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
            <label htmlFor="act-notes" className="block text-xs font-bold text-slate-700 mb-1">
              Administrative Summary Notes (No political persuasion/opinion profiling)
            </label>
            <input
              id="act-notes"
              type="text"
              value={summary}
              onChange={(e) => setSummary(e.target.value)}
              placeholder="Administrative minutes summary..."
              className="min-h-11 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
            />
          </div>
        </div>

        <div className="flex justify-end">
          <button
            type="submit"
            className="min-h-11 rounded-lg bg-[#157347] px-5 py-2.5 text-sm font-bold text-white hover:bg-[#0f5132]"
          >
            Save Activity Record
          </button>
        </div>
      </form>

      {/* Activities List */}
      <div className="rounded-2xl bg-white p-5 shadow-xs border border-slate-200 space-y-3">
        <h2 className="text-base font-bold text-slate-900">Recent Scoped Activities</h2>
        {activities.length === 0 ? (
          <p className="text-sm text-slate-600">No activities logged yet.</p>
        ) : (
          <div className="divide-y divide-slate-200">
            {activities.map((act) => (
              <div key={act.id} className="py-3 flex flex-col sm:flex-row sm:justify-between gap-1">
                <div>
                  <div className="font-bold text-slate-900 text-sm">{act.title}</div>
                  <div className="text-xs text-slate-600">
                    {act.unit_label} &bull; {act.summary ?? 'No notes'}
                  </div>
                </div>
                <div className="text-xs font-code text-slate-500">
                  {act.activity_date} &bull; Attendance: {act.aggregate_attendance ?? 'N/A'}
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
};
