import React, { useEffect, useState } from 'react';
import {
  CheckCircle2,
  RotateCcw,
  XCircle,
  AlertTriangle,
  ClipboardCheck,
  ShieldAlert,
} from 'lucide-react';
import { apiClient, extractApiError } from '../../lib/api';
import { StatusBadge } from '../../components/common/StatusBadge';
import { PageHeader } from '../../components/ui/PageHeader';
import { EmptyState } from '../../components/ui/EmptyState';
import { LoadingSkeleton } from '../../components/ui/LoadingSkeleton';
import { ToastBanner } from '../../components/ui/ToastBanner';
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
      setError('Please enter a reason before recording your decision.');
      return;
    }
    setError(null);
    setMessage(null);
    try {
      await apiClient.post(`/reviews/${reviewId}/decision`, { decision, reason });
      setMessage(
        decision === 'approved'
          ? 'Application approved and member activated.'
          : decision === 'returned_for_correction'
            ? 'Application returned for correction.'
            : 'Application rejected.'
      );
      await loadQueue();
    } catch (err) {
      setError(extractApiError(err));
    }
  };

  return (
    <div className="space-y-5">
      <PageHeader
        title="Review Queue"
        subtitle="Approve, request corrections, or reject pending membership applications."
      />

      {error && <ToastBanner type="error" message={error} onDismiss={() => setError(null)} />}
      {message && (
        <ToastBanner type="success" message={message} onDismiss={() => setMessage(null)} />
      )}

      {loading ? (
        <LoadingSkeleton rows={3} />
      ) : items.length === 0 ? (
        <EmptyState
          icon={ClipboardCheck}
          title="No applications awaiting approval"
          description="All pending membership applications and duplicate checks in your assigned area have been reviewed."
        />
      ) : (
        <div className="space-y-4">
          {items.map((item) => {
            const isOwnSubmission = item.member.submitted_by_id === user?.id;
            const isDuplicate = item.review_type === 'duplicate_match';

            return (
              <div
                key={item.id}
                className={`rounded-xl bg-white p-4 sm:p-5 border shadow-2xs space-y-4 ${
                  isDuplicate ? 'border-[#F28C28]' : 'border-slate-200'
                }`}
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex flex-wrap items-center gap-2">
                    {isDuplicate ? (
                      <span className="inline-flex items-center gap-1.5 rounded-full bg-[#FFF4E8] px-3 py-1 text-xs font-medium text-[#B45309]">
                        <AlertTriangle className="h-3.5 w-3.5 text-[#F28C28]" />
                        Possible Duplicate Match
                      </span>
                    ) : (
                      <span className="inline-flex items-center rounded-full bg-[#EBF4FB] px-3 py-1 text-xs font-medium text-[#1769AA]">
                        New Application
                      </span>
                    )}
                    <StatusBadge status={item.member.status} />
                  </div>
                  <div className="text-xs text-[#667085]">
                    Submitted {new Date(item.created_at).toLocaleDateString()} by{' '}
                    <span className="font-medium text-[#172B3A]">{item.submitted_by_name}</span>
                  </div>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                  <div className="rounded-lg bg-[#F7F9FC] p-3.5 border border-slate-200/80 space-y-1">
                    <div className="text-xs font-medium text-[#667085]">Applicant Details</div>
                    <div className="text-sm font-semibold text-[#172B3A]">
                      {item.member.full_name}
                    </div>
                    <div className="text-xs font-code text-[#1769AA]">
                      {item.member.public_member_id}
                    </div>
                    <div className="text-xs text-[#667085]">
                      {item.member.lga.name} &rsaquo; {item.member.ward.name} &rsaquo;{' '}
                      {item.member.polling_unit.display_label}
                    </div>
                    {item.masked_identifier && (
                      <div className="text-xs font-code text-[#B45309] pt-1">
                        Matched Reference: {item.masked_identifier}
                      </div>
                    )}
                  </div>

                  {item.candidate_member && (
                    <div className="rounded-lg bg-[#FFF4E8]/70 p-3.5 border border-[#F28C28]/40 space-y-1">
                      <div className="text-xs font-medium text-[#B45309]">
                        Existing Record Found
                      </div>
                      <div className="text-sm font-semibold text-[#172B3A]">
                        {item.candidate_member.full_name}
                      </div>
                      <div className="text-xs font-code text-[#172B3A]">
                        {item.candidate_member.public_member_id}
                      </div>
                      <div className="text-xs text-[#667085]">
                        Please compare both records and decide whether to approve, request
                        correction, or reject.
                      </div>
                    </div>
                  )}
                </div>

                {isOwnSubmission ? (
                  <div className="rounded-lg bg-[#F7F9FC] p-3 text-xs text-[#667085] border border-slate-200 flex items-center gap-2">
                    <ShieldAlert className="h-4 w-4 text-[#667085] shrink-0" />
                    <span>
                      You submitted this application. Another authorized reviewer must complete the
                      approval.
                    </span>
                  </div>
                ) : (
                  <div className="space-y-3 pt-1">
                    <div>
                      <label
                        htmlFor={`reason-${item.id}`}
                        className="block text-xs font-medium text-[#172B3A] mb-1"
                      >
                        Decision Reason <span className="text-[#C62828]">*</span>
                      </label>
                      <input
                        id={`reason-${item.id}`}
                        type="text"
                        value={reasons[item.id] ?? ''}
                        onChange={(e) =>
                          setReasons((prev) => ({ ...prev, [item.id]: e.target.value }))
                        }
                        placeholder="Add a brief note explaining your decision..."
                        className="min-h-11 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                      />
                    </div>
                    <div className="flex flex-wrap gap-2">
                      <button
                        type="button"
                        onClick={() => submitDecision(item.id, 'approved')}
                        className="inline-flex min-h-11 items-center gap-1.5 rounded-lg bg-[#23965B] px-4 py-2 text-xs font-semibold text-white hover:bg-[#1B7A49]"
                      >
                        <CheckCircle2 className="h-4 w-4" />
                        Approve
                      </button>
                      <button
                        type="button"
                        onClick={() => submitDecision(item.id, 'returned_for_correction')}
                        className="inline-flex min-h-11 items-center gap-1.5 rounded-lg border border-[#F28C28] bg-[#FFF4E8] px-4 py-2 text-xs font-semibold text-[#B45309] hover:bg-orange-100"
                      >
                        <RotateCcw className="h-4 w-4" />
                        Request Correction
                      </button>
                      <button
                        type="button"
                        onClick={() => submitDecision(item.id, 'rejected')}
                        className="inline-flex min-h-11 items-center gap-1.5 rounded-lg bg-[#C62828] px-4 py-2 text-xs font-semibold text-white hover:bg-red-800"
                      >
                        <XCircle className="h-4 w-4" />
                        Reject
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
