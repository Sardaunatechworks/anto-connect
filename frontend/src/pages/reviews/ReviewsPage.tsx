import React, { useEffect, useState } from 'react';
import { CheckCircle2, RotateCcw, XCircle, AlertTriangle, ShieldAlert } from 'lucide-react';
import { apiClient, extractApiError } from '../../lib/api';
import { StatusBadge } from '../../components/common/StatusBadge';
import { useAuthStore } from '../../store/authStore';
import type { ReviewItem } from '../../types/domain';

export const ReviewsPage: React.FC = () => {
  const { user } = useAuthStore();
  const [items, setItems] = useState<ReviewItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [reasons, setReasons] = useState<Record<number, string>>({});
  const [error, setError] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);

  const loadQueue = async () => {
    setLoading(true);
    try {
      const res = await apiClient.get<{ data: ReviewItem[] }>('/reviews', {
        params: { status: 'pending' },
      });
      setItems(res.data.data);
    } catch (err) {
      setError(extractApiError(err));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadQueue();
  }, []);

  const submitDecision = async (
    reviewId: number,
    decision: 'approved' | 'returned_for_correction' | 'rejected'
  ) => {
    const reason = (reasons[reviewId] ?? '').trim();
    if (!reason) {
      setError('A documented human decision reason is mandatory for all review outcomes (FR-07, FR-08).');
      return;
    }
    setError(null);
    setMessage(null);
    try {
      await apiClient.post(`/reviews/${reviewId}/decision`, { decision, reason });
      setMessage(`Review #${reviewId} recorded as ${decision.replace(/_/g, ' ')}.`);
      await loadQueue();
    } catch (err) {
      setError(extractApiError(err));
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-slate-900">
          Membership Review &amp; Duplicate Resolution Workbench
        </h1>
        <p className="mt-1 text-sm text-slate-600">
          Human-only decision queue. Self-approval is blocked server-side; duplicate signals never
          auto-merge or auto-reject (FR-07, FR-08).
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

      {loading ? (
        <div className="p-8 text-center text-sm text-slate-600">Loading review queue...</div>
      ) : items.length === 0 ? (
        <div className="rounded-xl bg-white p-8 text-center text-sm text-slate-600 border border-slate-200">
          All pending membership reviews and duplicate cases in your scope have been cleared.
        </div>
      ) : (
        <div className="space-y-4">
          {items.map((item) => {
            const isOwnSubmission = item.member.submitted_by_id === user?.id;
            const isDuplicate = item.review_type === 'duplicate_match';

            return (
              <div
                key={item.id}
                className={`rounded-2xl bg-white p-5 shadow-xs border-2 ${
                  isDuplicate ? 'border-amber-400' : 'border-slate-200'
                } space-y-4`}
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    {isDuplicate ? (
                      <span className="inline-flex items-center gap-1 rounded-full bg-amber-100 px-3 py-1 text-xs font-bold text-amber-900">
                        <AlertTriangle className="h-3.5 w-3.5" />
                        Potential Duplicate Signal ({item.match_signal})
                      </span>
                    ) : (
                      <span className="inline-flex items-center rounded-full bg-sky-100 px-3 py-1 text-xs font-bold text-sky-900">
                        Initial Membership Approval
                      </span>
                    )}
                    <StatusBadge status={item.member.status} />
                  </div>
                  <div className="text-xs text-slate-500">
                    Submitted by <span className="font-semibold">{item.submitted_by_name}</span>
                  </div>
                </div>

                {/* Side-by-Side Comparison when Duplicate Signal Triggered */}
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div className="rounded-xl bg-slate-50 p-4 border border-slate-200 space-y-1">
                    <div className="text-xs font-bold uppercase text-slate-500">
                      Incoming Record
                    </div>
                    <div className="text-base font-bold text-slate-900">
                      {item.member.full_name}
                    </div>
                    <div className="text-xs font-code text-[#0f4c81]">
                      {item.member.public_member_id}
                    </div>
                    <div className="text-xs text-slate-600 font-code">
                      {item.member.lga.name} &rsaquo; {item.member.ward.name} &rsaquo;{' '}
                      {item.member.polling_unit.display_label}
                    </div>
                    {item.masked_identifier && (
                      <div className="text-xs font-code text-amber-900 pt-1">
                        Masked Match Signal: {item.masked_identifier}
                      </div>
                    )}
                  </div>

                  {item.candidate_member && (
                    <div className="rounded-xl bg-amber-50/60 p-4 border border-amber-200 space-y-1">
                      <div className="text-xs font-bold uppercase text-amber-900">
                        Existing Matched Candidate (Restricted View)
                      </div>
                      <div className="text-base font-bold text-slate-900">
                        {item.candidate_member.full_name}
                      </div>
                      <div className="text-xs font-code text-amber-900">
                        {item.candidate_member.public_member_id}
                      </div>
                      <div className="text-xs text-slate-600">
                        Status: {item.candidate_member.status}
                      </div>
                    </div>
                  )}
                </div>

                {isOwnSubmission ? (
                  <div className="rounded-lg bg-slate-100 p-3 text-xs text-slate-700 flex items-center gap-2">
                    <ShieldAlert className="h-4 w-4 text-slate-600 shrink-0" />
                    <span>
                      Separation of Duties (FR-07): You submitted this record and cannot approve
                      your own submission. Another authorized reviewer must decide.
                    </span>
                  </div>
                ) : (
                  <div className="space-y-3 pt-1">
                    <div>
                      <label
                        htmlFor={`reason-${item.id}`}
                        className="block text-xs font-bold text-slate-700 mb-1"
                      >
                        Mandatory Reviewer Decision Reason <span className="text-red-700">*</span>
                      </label>
                      <input
                        id={`reason-${item.id}`}
                        type="text"
                        value={reasons[item.id] ?? ''}
                        onChange={(e) =>
                          setReasons((prev) => ({ ...prev, [item.id]: e.target.value }))
                        }
                        placeholder="Record verification rationale or required field corrections..."
                        className="min-h-11 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                      />
                    </div>
                    <div className="flex flex-wrap gap-2">
                      <button
                        type="button"
                        onClick={() => submitDecision(item.id, 'approved')}
                        className="inline-flex min-h-11 items-center gap-1.5 rounded-lg bg-[#157347] px-4 py-2 text-xs font-bold text-white hover:bg-[#0f5132]"
                      >
                        <CheckCircle2 className="h-4 w-4" />
                        Approve &amp; Activate
                      </button>
                      <button
                        type="button"
                        onClick={() => submitDecision(item.id, 'returned_for_correction')}
                        className="inline-flex min-h-11 items-center gap-1.5 rounded-lg bg-[#d95d00] px-4 py-2 text-xs font-bold text-white hover:bg-[#b84a00]"
                      >
                        <RotateCcw className="h-4 w-4" />
                        Return for Correction
                      </button>
                      <button
                        type="button"
                        onClick={() => submitDecision(item.id, 'rejected')}
                        className="inline-flex min-h-11 items-center gap-1.5 rounded-lg bg-red-700 px-4 py-2 text-xs font-bold text-white hover:bg-red-800"
                      >
                        <XCircle className="h-4 w-4" />
                        Reject Record
                      </button>
                    </div>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
};
