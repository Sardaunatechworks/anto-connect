import React, { useEffect, useState } from 'react';
import { QRCodeSVG } from 'qrcode.react';
import {
  CreditCard,
  Download,
  RefreshCw,
  Ban,
  Layers,
  ShieldCheck,
} from 'lucide-react';
import { apiClient, extractApiError } from '../../lib/api';
import { StatusBadge } from '../../components/common/StatusBadge';
import { PageHeader } from '../../components/ui/PageHeader';
import { EmptyState } from '../../components/ui/EmptyState';
import { LoadingSkeleton } from '../../components/ui/LoadingSkeleton';
import { ToastBanner } from '../../components/ui/ToastBanner';
import { useAuthStore } from '../../store/authStore';
import type { CardRecord, MemberRecord } from '../../types/domain';

export const CardsStudioPage: React.FC = () => {
  const { hasPermission } = useAuthStore();
  const [cards, setCards] = useState<CardRecord[]>([]);
  const [eligibleMembers, setEligibleMembers] = useState<MemberRecord[]>([]);
  const [selectedMemberId, setSelectedMemberId] = useState<number | ''>('');
  const [previewCard, setPreviewCard] = useState<CardRecord | null>(null);
  const [revokeReason, setRevokeReason] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);

  const loadCards = async () => {
    setLoading(true);
    try {
      const [cRes, mRes] = await Promise.all([
        apiClient.get<{ data: CardRecord[] }>('/cards'),
        apiClient.get<{ data: MemberRecord[] }>('/members', { params: { status: 'active' } }),
      ]);
      setCards(cRes.data.data);
      setEligibleMembers(mRes.data.data);
      if (cRes.data.data.length > 0 && !previewCard) {
        setPreviewCard(cRes.data.data[0]);
      }
    } catch (err) {
      setError(extractApiError(err));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadCards();
  }, []);

  const handleIssueIndividual = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedMemberId) return;
    setError(null);
    setMessage(null);
    try {
      const res = await apiClient.post<{ data: CardRecord }>('/cards/issue', {
        member_id: selectedMemberId,
      });
      setPreviewCard(res.data.data);
      setMessage(`ID card ${res.data.data.card_number} generated.`);
      setSelectedMemberId('');
      await loadCards();
    } catch (err) {
      setError(extractApiError(err));
    }
  };

  const handleBulkGenerate = async () => {
    setError(null);
    setMessage(null);
    try {
      const res = await apiClient.post<{ issued_count: number; skipped_count: number }>(
        '/cards/bulk-issue'
      );
      setMessage(
        `Generated ${res.data.issued_count} new ID card(s) (${res.data.skipped_count} already active).`
      );
      await loadCards();
    } catch (err) {
      setError(extractApiError(err));
    }
  };

  const handleReissue = async (cardId: number) => {
    setError(null);
    try {
      const res = await apiClient.post<{ data: CardRecord }>(`/cards/${cardId}/reissue`, {
        reason: revokeReason.trim() || 'Card replacement requested',
      });
      setPreviewCard(res.data.data);
      setRevokeReason('');
      setMessage(
        `Replacement card ${res.data.data.card_number} issued. Previous QR code is now invalid.`
      );
      await loadCards();
    } catch (err) {
      setError(extractApiError(err));
    }
  };

  const handleRevoke = async (cardId: number) => {
    if (!revokeReason.trim()) {
      setError('Please enter a reason before revoking an ID card.');
      return;
    }
    setError(null);
    try {
      const res = await apiClient.post<{ data: CardRecord }>(`/cards/${cardId}/revoke`, {
        reason: revokeReason.trim(),
      });
      setPreviewCard(res.data.data);
      setRevokeReason('');
      setMessage('ID card revoked. Verification will now fail for this card.');
      await loadCards();
    } catch (err) {
      setError(extractApiError(err));
    }
  };

  const downloadPdf = async (cardId: number, cardNumber: string) => {
    try {
      const res = await apiClient.get(`/cards/${cardId}/pdf`, { responseType: 'blob' });
      const url = window.URL.createObjectURL(new Blob([res.data], { type: 'application/pdf' }));
      const link = document.createElement('a');
      link.href = url;
      link.setAttribute('download', `${cardNumber}-CR80.pdf`);
      document.body.appendChild(link);
      link.click();
      link.remove();
      window.URL.revokeObjectURL(url);
    } catch (err) {
      setError(extractApiError(err));
    }
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="ID Cards"
        subtitle="Generate, preview, print, reissue, or revoke official membership ID cards."
        actions={
          hasPermission('cards.bulk_issue') && (
            <button
              type="button"
              onClick={handleBulkGenerate}
              className="inline-flex min-h-11 items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-medium text-[#172B3A] hover:bg-slate-50"
            >
              <Layers className="h-4 w-4 text-[#1769AA]" />
              Generate Multiple ID Cards
            </button>
          )
        }
      />

      {error && <ToastBanner type="error" message={error} onDismiss={() => setError(null)} />}
      {message && (
        <ToastBanner type="success" message={message} onDismiss={() => setMessage(null)} />
      )}

      {/* 1. Member Selection */}
      {hasPermission('cards.issue') && (
        <form
          onSubmit={handleIssueIndividual}
          className="rounded-xl bg-white p-4 sm:p-5 border border-slate-200 shadow-2xs flex flex-col sm:flex-row gap-3 items-stretch sm:items-end"
        >
          <div className="flex-1">
            <label htmlFor="card-member" className="block text-sm font-medium text-[#172B3A] mb-1">
              Select Eligible Active Member
            </label>
            <select
              id="card-member"
              required
              value={selectedMemberId}
              onChange={(e) => setSelectedMemberId(e.target.value ? Number(e.target.value) : '')}
              className="min-h-11 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
            >
              <option value="">Choose an active member...</option>
              {eligibleMembers.map((m) => (
                <option key={m.id} value={m.id}>
                  {m.full_name} ({m.public_member_id}) — {m.lga.name} / {m.ward.name}
                </option>
              ))}
            </select>
          </div>
          <button
            type="submit"
            className="inline-flex min-h-11 items-center justify-center gap-2 rounded-lg bg-[#1769AA] px-5 py-2.5 text-sm font-semibold text-white hover:bg-[#12548A]"
          >
            <CreditCard className="h-4 w-4" />
            Generate ID Card
          </button>
        </form>
      )}

      {/* 2–5. Clean Light Card Workspace (Member Info, Front/Back Preview, PDF Download & Actions) */}
      {previewCard && (
        <section
          aria-label="Selected ID Card Preview and Actions"
          className="rounded-xl bg-white border border-slate-200 shadow-2xs p-4 sm:p-6 space-y-5"
        >
          {/* 2. Member Information & 4. Download PDF Action */}
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 pb-4 border-b border-slate-200">
            <div className="space-y-1">
              <div className="flex items-center gap-2">
                <h2 className="text-base font-semibold text-[#172B3A]">
                  {previewCard.member_name}
                </h2>
                <StatusBadge status={previewCard.status} />
              </div>
              <p className="text-xs text-[#667085]">
                Card <span className="font-code text-[#172B3A]">{previewCard.card_number}</span>{' '}
                &bull; Member{' '}
                <span className="font-code text-[#1769AA]">{previewCard.public_member_id}</span>{' '}
                &bull; {previewCard.lga_name} / {previewCard.ward_name}
              </p>
            </div>
            <button
              type="button"
              onClick={() => downloadPdf(previewCard.id, previewCard.card_number)}
              className="inline-flex min-h-11 items-center justify-center gap-2 rounded-lg bg-[#23965B] px-4 py-2 text-sm font-semibold text-white hover:bg-[#1B7A49]"
            >
              <Download className="h-4 w-4" />
              Download Print-Ready PDF
            </button>
          </div>

          {/* 3. Front and Back Card Preview (Print-ready 85.60 x 53.98 mm ratio) */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 bg-[#F7F9FC] p-4 sm:p-6 rounded-xl border border-slate-200/80">
            {/* FRONT */}
            <div className="mx-auto w-full max-w-[380px] aspect-[85.6/53.98] rounded-xl bg-white text-[#172B3A] shadow-sm overflow-hidden flex flex-col justify-between border border-slate-300">
              <div className="bg-[#1769AA] border-b-2 border-[#F28C28] px-3 py-2 text-white flex items-center gap-2.5">
                <img
                  src="/assets/anto-logo.jpg"
                  alt="ANTO Grassroots Network Logo"
                  className="h-8 w-8 shrink-0 rounded-full bg-white object-contain p-0.5"
                />
                <div className="min-w-0">
                  <div className="text-[10px] font-bold uppercase tracking-wide truncate">
                    APC &bull; ANTO Grassroots Network
                  </div>
                  <div className="text-[8.5px] text-sky-100">Official Membership ID Card</div>
                </div>
              </div>

              <div className="px-3 py-2 flex gap-3 items-center flex-1">
                <div className="h-16 w-14 sm:h-20 sm:w-16 shrink-0 rounded bg-[#F7F9FC] border border-slate-300 flex items-center justify-center text-[9px] font-medium text-[#667085] text-center p-1">
                  Photo
                </div>
                <div className="min-w-0 space-y-0.5">
                  <div className="font-bold text-[#172B3A] text-xs sm:text-sm truncate">
                    {previewCard.member_name}
                  </div>
                  <div className="font-code text-[10px] font-semibold text-[#1769AA]">
                    {previewCard.public_member_id}
                  </div>
                  <div className="text-[10px] font-semibold text-[#23965B] truncate">
                    {previewCard.position_display}
                  </div>
                  <div className="text-[9.5px] text-[#667085] truncate">
                    {previewCard.lga_name} &bull; {previewCard.ward_name}
                  </div>
                  <div className="text-[9px] font-code text-[#667085] truncate">
                    {previewCard.pu_label}
                  </div>
                </div>
              </div>

              <div className="bg-[#F7F9FC] px-3 py-1 border-t border-slate-200 flex items-center justify-between text-[8.5px] text-[#667085]">
                <span>Card: {previewCard.card_number}</span>
                <span>
                  Issued: {previewCard.issued_at.slice(0, 10)}
                  {previewCard.expires_at ? ` • Exp: ${previewCard.expires_at.slice(0, 10)}` : ''}
                </span>
              </div>
            </div>

            {/* BACK */}
            <div className="mx-auto w-full max-w-[380px] aspect-[85.6/53.98] rounded-xl bg-white text-[#172B3A] shadow-sm overflow-hidden flex flex-col justify-between border border-slate-300">
              <div className="h-2 bg-[#23965B] border-b border-[#F28C28]" />
              <div className="px-4 py-2 flex items-center gap-3.5 flex-1">
                <div className="rounded-lg border border-slate-200 p-1.5 bg-white shrink-0">
                  {previewCard.verification_url ? (
                    <QRCodeSVG value={previewCard.verification_url} size={78} level="M" />
                  ) : (
                    <div className="h-[78px] w-[78px] flex items-center justify-center text-[9px] text-center text-[#C62828] font-medium bg-[#FEF2F2] rounded">
                      Token Inactive
                    </div>
                  )}
                </div>
                <div className="space-y-1 text-[9.5px] text-[#667085]">
                  <div className="font-semibold text-[#172B3A] text-[11px] flex items-center gap-1">
                    <ShieldCheck className="h-3.5 w-3.5 text-[#23965B]" />
                    Online Card Verification
                  </div>
                  <p>
                    Scan this QR code to verify card validity online. If found, please return to
                    the AGCN Secretariat.
                  </p>
                </div>
              </div>
              <div className="bg-[#172B3A] px-3 py-1.5 text-center text-[9px] font-semibold text-white">
                Powered by Coding Technology of Coding Group PLC
              </div>
            </div>
          </div>

          {/* 5. Card Management Actions */}
          {previewCard.status === 'active' && hasPermission('cards.revoke') && (
            <div className="flex flex-col sm:flex-row gap-2.5 pt-2">
              <input
                type="text"
                aria-label="Reason for card replacement or revocation"
                value={revokeReason}
                onChange={(e) => setRevokeReason(e.target.value)}
                placeholder="Reason for replacing or revoking this card..."
                className="min-h-11 flex-1 rounded-lg border border-slate-300 px-3.5 py-2 text-sm"
              />
              <button
                type="button"
                onClick={() => handleReissue(previewCard.id)}
                className="inline-flex min-h-11 items-center justify-center gap-1.5 rounded-lg border border-[#F28C28] bg-[#FFF4E8] px-4 py-2 text-xs font-semibold text-[#B45309]"
              >
                <RefreshCw className="h-4 w-4" />
                Reissue Card
              </button>
              <button
                type="button"
                onClick={() => handleRevoke(previewCard.id)}
                className="inline-flex min-h-11 items-center justify-center gap-1.5 rounded-lg bg-[#C62828] px-4 py-2 text-xs font-semibold text-white"
              >
                <Ban className="h-4 w-4" />
                Revoke Card
              </button>
            </div>
          )}
        </section>
      )}

      {/* 6. Issued Card History */}
      {loading ? (
        <LoadingSkeleton rows={4} />
      ) : cards.length === 0 ? (
        <EmptyState
          icon={CreditCard}
          title="No ID cards generated yet"
          description="Select an active member above to generate their official membership ID card."
        />
      ) : (
        <div className="rounded-xl bg-white border border-slate-200 shadow-2xs overflow-hidden">
          <div className="px-5 py-3.5 border-b border-slate-200">
            <h2 className="text-sm font-semibold text-[#172B3A]">Issued Card History</h2>
          </div>

          {/* Mobile Cards */}
          <div className="sm:hidden divide-y divide-slate-200">
            {cards.map((c) => (
              <div key={c.id} className="p-4 space-y-2">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <div className="font-semibold text-sm text-[#172B3A]">{c.member_name}</div>
                    <div className="text-xs font-code text-[#1769AA]">{c.card_number}</div>
                  </div>
                  <StatusBadge status={c.status} />
                </div>
                <div className="flex gap-2">
                  <button
                    type="button"
                    onClick={() => setPreviewCard(c)}
                    className="flex-1 min-h-10 rounded-lg border border-slate-300 text-xs font-medium text-[#172B3A]"
                  >
                    Preview
                  </button>
                  <button
                    type="button"
                    onClick={() => downloadPdf(c.id, c.card_number)}
                    className="flex-1 min-h-10 rounded-lg bg-[#1769AA] text-xs font-semibold text-white"
                  >
                    PDF
                  </button>
                </div>
              </div>
            ))}
          </div>

          {/* Desktop Table */}
          <div className="hidden sm:block overflow-x-auto">
            <table className="min-w-full divide-y divide-slate-200 text-sm">
              <thead className="bg-[#F7F9FC] text-left text-xs font-medium text-[#667085]">
                <tr>
                  <th className="px-5 py-3">Card Number</th>
                  <th className="px-4 py-3">Member</th>
                  <th className="px-4 py-3">Location</th>
                  <th className="px-4 py-3">Status</th>
                  <th className="px-5 py-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200">
                {cards.map((c) => (
                  <tr key={c.id} className="hover:bg-slate-50/80">
                    <td className="px-5 py-3 font-code font-medium text-[#1769AA]">
                      {c.card_number}
                    </td>
                    <td className="px-4 py-3">
                      <div className="font-medium text-[#172B3A]">{c.member_name}</div>
                      <div className="text-xs font-code text-[#667085]">{c.public_member_id}</div>
                    </td>
                    <td className="px-4 py-3 text-xs text-[#667085]">
                      {c.lga_name} &bull; {c.ward_name}
                    </td>
                    <td className="px-4 py-3">
                      <StatusBadge status={c.status} />
                    </td>
                    <td className="px-5 py-3 text-right space-x-2">
                      <button
                        type="button"
                        onClick={() => setPreviewCard(c)}
                        className="rounded-lg border border-slate-200 px-3 py-1.5 text-xs font-medium text-[#172B3A] hover:bg-slate-100"
                      >
                        Preview
                      </button>
                      <button
                        type="button"
                        onClick={() => downloadPdf(c.id, c.card_number)}
                        className="rounded-lg bg-[#1769AA] px-3 py-1.5 text-xs font-semibold text-white hover:bg-[#12548A]"
                      >
                        PDF
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
};
