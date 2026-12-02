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
import type { CardRecord, MemberRecord } from '../../types/domain';

export const CardsStudioPage: React.FC = () => {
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
      setMessage(
        `Individual CR80 card ${res.data.data.card_number} issued with 128-bit+ opaque verification token.`
      );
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
        `Scoped bulk card run complete: ${res.data.issued_count} new cards issued (${res.data.skipped_count} already had active cards).`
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
        reason: revokeReason.trim() || 'Authorized card replacement requested',
      });
      setPreviewCard(res.data.data);
      setRevokeReason('');
      setMessage(
        `Card reissued as ${res.data.data.card_number}. Prior card token invalidated and preserved in history.`
      );
      await loadCards();
    } catch (err) {
      setError(extractApiError(err));
    }
  };

  const handleRevoke = async (cardId: number) => {
    if (!revokeReason.trim()) {
      setError('Enter a revocation reason before revoking an active card.');
      return;
    }
    setError(null);
    try {
      await apiClient.post(`/cards/${cardId}/revoke`, { reason: revokeReason.trim() });
      setRevokeReason('');
      setMessage('Card revoked and online verification token immediately invalidated.');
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
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">
            CR80 Membership ID Card Studio &amp; Lifecycle
          </h1>
          <p className="mt-1 text-sm text-slate-600">
            ISO/IEC 7810 ID-1 (85.60 &times; 53.98 mm) dual-sided PDF generation with opaque QR
            verification (FR-12, FR-13).
          </p>
        </div>
        <button
          type="button"
          onClick={handleBulkGenerate}
          className="inline-flex min-h-11 items-center gap-2 rounded-lg bg-[#0f4c81] px-4 py-2.5 text-sm font-bold text-white hover:bg-[#092c4c]"
        >
          <Layers className="h-4 w-4" />
          Authorized Scoped Bulk Issue
        </button>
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

      {/* Issue Individual Card */}
      <form
        onSubmit={handleIssueIndividual}
        className="rounded-2xl bg-white p-5 shadow-xs border border-slate-200 flex flex-col sm:flex-row gap-3 items-end"
      >
        <div className="flex-1 w-full">
          <label htmlFor="card-member" className="block text-xs font-bold text-slate-700 mb-1">
            Issue Individual Card to Eligible Active Member
          </label>
          <select
            id="card-member"
            required
            value={selectedMemberId}
            onChange={(e) => setSelectedMemberId(e.target.value ? Number(e.target.value) : '')}
            className="min-h-11 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
          >
            <option value="">Select eligible approved member...</option>
            {eligibleMembers.map((m) => (
              <option key={m.id} value={m.id}>
                {m.public_member_id} — {m.full_name} ({m.lga.name} / {m.ward.name})
              </option>
            ))}
          </select>
        </div>
        <button
          type="submit"
          className="inline-flex min-h-11 items-center gap-2 rounded-lg bg-[#d95d00] px-5 py-2.5 text-sm font-bold text-white hover:bg-[#b84a00]"
        >
          <CreditCard className="h-4 w-4" />
          Generate Individual Card
        </button>
      </form>

      {/* Live Dual-Sided CR80 Preview (85.60mm x 53.98mm aspect ratio = 1.5858) */}
      {previewCard && (
        <section
          aria-label="CR80 ID Card Front and Back Preview"
          className="rounded-2xl bg-slate-900 p-5 sm:p-6 text-white space-y-5"
        >
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <div className="text-xs font-semibold uppercase tracking-wider text-amber-400">
                ISO/IEC 7810 ID-1 CR80 Live Proof (85.60 mm &times; 53.98 mm)
              </div>
              <h2 className="text-lg font-bold">
                {previewCard.card_number} — {previewCard.member_name}
              </h2>
            </div>
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                onClick={() => downloadPdf(previewCard.id, previewCard.card_number)}
                className="inline-flex min-h-10 items-center gap-1.5 rounded-lg bg-[#157347] px-3.5 py-2 text-xs font-bold text-white hover:bg-[#0f5132]"
              >
                <Download className="h-4 w-4" />
                Download Print-Ready CR80 PDF
              </button>
            </div>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            {/* FRONT OF CARD */}
            <div className="mx-auto w-full max-w-[420px] aspect-[85.6/53.98] rounded-xl bg-white text-slate-900 shadow-lg overflow-hidden flex flex-col justify-between border-2 border-sky-300">
              <div className="bg-gradient-to-r from-[#092c4c] via-[#0f4c81] to-[#157347] px-3.5 py-2 text-white flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <div className="h-7 w-7 rounded bg-white/15 border border-white/40 flex items-center justify-center text-[9px] font-bold">
                    APC
                  </div>
                  <div>
                    <div className="text-[11px] font-extrabold leading-tight tracking-wide uppercase">
                      ANTO Grassroots Coordination Network
                    </div>
                    <div className="text-[9px] text-sky-100">Official Membership Identity Card</div>
                  </div>
                </div>
                <div className="h-7 w-7 rounded bg-[#d95d00] border border-white/40 flex items-center justify-center text-[9px] font-bold">
                  ANTO
                </div>
              </div>

              <div className="px-3.5 py-2 flex gap-3 items-center flex-1">
                <div className="h-20 w-16 shrink-0 rounded-md bg-slate-100 border border-slate-300 flex items-center justify-center text-[10px] font-semibold text-slate-500 text-center p-1">
                  Approved Photo Slot
                </div>
                <div className="min-w-0 space-y-0.5 text-xs">
                  <div className="font-extrabold text-slate-900 text-sm truncate">
                    {previewCard.member_name}
                  </div>
                  <div className="font-code text-[11px] font-bold text-[#0f4c81]">
                    ID: {previewCard.public_member_id}
                  </div>
                  <div className="text-[11px] font-semibold text-[#157347] truncate">
                    {previewCard.position_display}
                  </div>
                  <div className="text-[10px] text-slate-700 truncate">
                    LGA: {previewCard.lga_name} &bull; Ward: {previewCard.ward_name}
                  </div>
                  <div className="text-[10px] font-code text-slate-600 truncate">
                    PU: {previewCard.pu_label}
                  </div>
                </div>
              </div>

              <div className="bg-slate-100 px-3.5 py-1.5 border-t border-slate-200 flex items-center justify-between text-[9px] text-slate-700">
                <span>Card No: {previewCard.card_number}</span>
                <span>
                  Issued: {previewCard.issued_at.slice(0, 10)}
                  {previewCard.expires_at ? ` • Exp: ${previewCard.expires_at.slice(0, 10)}` : ''}
                </span>
              </div>
            </div>

            {/* BACK OF CARD */}
            <div className="mx-auto w-full max-w-[420px] aspect-[85.6/53.98] rounded-xl bg-white text-slate-900 shadow-lg overflow-hidden flex flex-col justify-between border-2 border-emerald-400">
              <div className="h-2.5 bg-gradient-to-r from-[#d95d00] via-[#0f4c81] to-[#157347]" />
              <div className="px-4 py-2 flex items-center gap-4 flex-1">
                <div className="rounded-lg border border-slate-300 p-2 bg-white shrink-0">
                  <QRCodeSVG
                    value={
                      previewCard.verification_url ??
                      `https://verify.antoconnect.org/verify/opaque-protected`
                    }
                    size={88}
                    level="M"
                  />
                </div>
                <div className="space-y-1.5 text-[10px] text-slate-700">
                  <div className="font-bold text-slate-900 text-xs flex items-center gap-1">
                    <ShieldCheck className="h-3.5 w-3.5 text-[#157347]" />
                    Online Credential Verification
                  </div>
                  <p>
                    Scan this QR code to verify live membership card validity online. Zero sensitive
                    identifiers (NIN/VIN/DOB) are stored in this QR payload.
                  </p>
                  <p className="font-code text-[9px] text-[#0f4c81]">
                    If found, return to AGCN Secretariat (Dutse / Kiyawa, Jigawa State).
                  </p>
                </div>
              </div>
              <div className="bg-[#092c4c] px-3.5 py-1.5 text-center text-[9.5px] font-bold text-white tracking-wide">
                Powered by Coding Technology of Coding Group PLC
              </div>
            </div>
          </div>

          {previewCard.status === 'active' && (
            <div className="flex flex-col sm:flex-row gap-2 pt-2 border-t border-white/15">
              <input
                type="text"
                aria-label="Card revocation or replacement reason"
                value={revokeReason}
                onChange={(e) => setRevokeReason(e.target.value)}
                placeholder="Reason for card replacement or revocation..."
                className="min-h-10 flex-1 rounded-lg bg-white px-3 py-1.5 text-xs text-slate-900"
              />
              <button
                type="button"
                onClick={() => handleReissue(previewCard.id)}
                className="inline-flex min-h-10 items-center gap-1.5 rounded-lg bg-[#d95d00] px-3.5 py-1.5 text-xs font-bold text-white"
              >
                <RefreshCw className="h-3.5 w-3.5" />
                Reissue &amp; Replace
              </button>
              <button
                type="button"
                onClick={() => handleRevoke(previewCard.id)}
                className="inline-flex min-h-10 items-center gap-1.5 rounded-lg bg-red-700 px-3.5 py-1.5 text-xs font-bold text-white"
              >
                <Ban className="h-3.5 w-3.5" />
                Revoke Immediately
              </button>
            </div>
          )}
        </section>
      )}

      {/* Issued Cards Ledger */}
      <div className="rounded-2xl bg-white p-5 shadow-xs border border-slate-200">
        <h2 className="text-base font-bold text-slate-900 mb-3">Issued Card History</h2>
        {loading ? (
          <p className="text-sm text-slate-600">Loading card ledger...</p>
        ) : cards.length === 0 ? (
          <p className="text-sm text-slate-600">No cards issued yet in this scope.</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="min-w-full divide-y divide-slate-200 text-sm">
              <thead className="bg-slate-50 text-left text-xs font-bold uppercase text-slate-600">
                <tr>
                  <th className="px-3 py-2.5">Card No.</th>
                  <th className="px-3 py-2.5">Member</th>
                  <th className="px-3 py-2.5">Location</th>
                  <th className="px-3 py-2.5">Status</th>
                  <th className="px-3 py-2.5 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200">
                {cards.map((c) => (
                  <tr key={c.id} className="hover:bg-slate-50">
                    <td className="px-3 py-2.5 font-code font-bold text-[#0f4c81]">
                      {c.card_number}
                    </td>
                    <td className="px-3 py-2.5">
                      <div className="font-semibold text-slate-900">{c.member_name}</div>
                      <div className="text-xs font-code text-slate-500">{c.public_member_id}</div>
                    </td>
                    <td className="px-3 py-2.5 text-xs text-slate-600">
                      {c.lga_name} &bull; {c.ward_name}
                    </td>
                    <td className="px-3 py-2.5">
                      <StatusBadge status={c.status} />
                    </td>
                    <td className="px-3 py-2.5 text-right space-x-2">
                      <button
                        type="button"
                        onClick={() => setPreviewCard(c)}
                        className="rounded-lg border border-slate-300 px-2.5 py-1 text-xs font-semibold text-slate-800 hover:bg-slate-100"
                      >
                        Preview
                      </button>
                      <button
                        type="button"
                        onClick={() => downloadPdf(c.id, c.card_number)}
                        className="rounded-lg bg-[#0f4c81] px-2.5 py-1 text-xs font-semibold text-white hover:bg-[#092c4c]"
                      >
                        PDF
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
};
