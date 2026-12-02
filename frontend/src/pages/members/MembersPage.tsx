import React, { useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import {
  Plus,
  Search,
  Lock,
  CheckCircle2,
  AlertCircle,
  Eye,
  X,
  FileText,
} from 'lucide-react';
import { apiClient, extractApiError } from '../../lib/api';
import { StatusBadge } from '../../components/common/StatusBadge';
import { LocationCascadeSelect } from '../../components/common/LocationCascadeSelect';
import type { MemberRecord } from '../../types/domain';

interface RegistrationConfig {
  nin_enabled: boolean;
  vin_mode: 'off' | 'optional' | 'required';
  dob_mode: 'off' | 'optional' | 'required';
  address_mode: 'off' | 'optional' | 'required';
  photo_mode: 'off' | 'optional' | 'required';
  privacy_notice_summary: string;
}

const DRAFT_STORAGE_KEY = 'agcn_session_member_draft_v1';

export const MembersPage: React.FC = () => {
  const [searchParams, setSearchParams] = useSearchParams();
  const [members, setMembers] = useState<MemberRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [query, setQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  const [showRegister, setShowRegister] = useState(searchParams.get('register') === '1');
  const [regConfig, setRegConfig] = useState<RegistrationConfig | null>(null);
  const [selectedMember, setSelectedMember] = useState<MemberRecord | null>(null);
  const [memberHistory, setMemberHistory] = useState<
    Array<{ from_status: string | null; to_status: string; reason: string | null; actor_name: string; created_at: string }>
  >([]);

  // 3-Step Mobile-First Wizard State (NFR-04 360px flow + save/resume draft)
  const [step, setStep] = useState<1 | 2 | 3>(1);
  const [lgaId, setLgaId] = useState<number | ''>('');
  const [wardId, setWardId] = useState<number | ''>('');
  const [puId, setPuId] = useState<number | ''>('');
  const [fullName, setFullName] = useState('');
  const [phone, setPhone] = useState('');
  const [email, setEmail] = useState('');
  const [vin, setVin] = useState('');
  const [dob, setDob] = useState('');
  const [address, setAddress] = useState('');
  const [partyMembershipId, setPartyMembershipId] = useState('');
  const [privacyAccepted, setPrivacyAccepted] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  const loadMembers = async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await apiClient.get<{ data: MemberRecord[] }>('/members', {
        params: {
          q: query || undefined,
          status: statusFilter || undefined,
        },
      });
      setMembers(res.data.data);
    } catch (err) {
      setError(extractApiError(err));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadMembers();
  }, [statusFilter]);

  useEffect(() => {
    apiClient
      .get<{ data: RegistrationConfig }>('/settings/registration-policy')
      .then((res) => setRegConfig(res.data.data))
      .catch(() => {});

    // Restore non-sensitive session draft if interrupted on mobile connection
    try {
      const saved = sessionStorage.getItem(DRAFT_STORAGE_KEY);
      if (saved) {
        const parsed = JSON.parse(saved);
        if (parsed.fullName) setFullName(parsed.fullName);
        if (parsed.phone) setPhone(parsed.phone);
        if (parsed.email) setEmail(parsed.email);
        if (parsed.lgaId) setLgaId(parsed.lgaId);
        if (parsed.wardId) setWardId(parsed.wardId);
        if (parsed.puId) setPuId(parsed.puId);
      }
    } catch {
      // Ignore storage errors
    }
  }, []);

  useEffect(() => {
    try {
      sessionStorage.setItem(
        DRAFT_STORAGE_KEY,
        JSON.stringify({ fullName, phone, email, lgaId, wardId, puId })
      );
    } catch {
      // Ignore quota errors
    }
  }, [fullName, phone, email, lgaId, wardId, puId]);

  const handleSearch = (e: React.FormEvent) => {
    e.preventDefault();
    loadMembers();
  };

  const resetForm = () => {
    setFullName('');
    setPhone('');
    setEmail('');
    setVin('');
    setDob('');
    setAddress('');
    setPartyMembershipId('');
    setPrivacyAccepted(false);
    setStep(1);
    sessionStorage.removeItem(DRAFT_STORAGE_KEY);
  };

  const submitMember = async (saveAsDraft: boolean) => {
    if (!puId || !fullName.trim()) {
      setError('Please select a verified Polling Unit and enter the member full name.');
      return;
    }
    if (!saveAsDraft && !privacyAccepted) {
      setError('Please confirm the NDPA Collection Notice acknowledgment before submitting.');
      return;
    }

    setSubmitting(true);
    setError(null);
    setSuccessMsg(null);
    try {
      const res = await apiClient.post<{
        data: MemberRecord;
        duplicate_flagged?: boolean;
        message?: string;
      }>('/members', {
        lga_id: lgaId,
        ward_id: wardId,
        pu_id: puId,
        full_name: fullName.trim(),
        phone: phone.trim() || null,
        email: email.trim() || null,
        vin: vin.trim() || null,
        dob: dob || null,
        address: address.trim() || null,
        party_membership_id: partyMembershipId.trim() || null,
        privacy_notice_accepted: privacyAccepted,
        submit_immediately: !saveAsDraft,
      });

      resetForm();
      setShowRegister(false);
      setSearchParams({});
      setSuccessMsg(
        res.data.duplicate_flagged
          ? `Member ${res.data.data.public_member_id} saved and routed to Restricted Duplicate Review Queue (FR-08).`
          : res.data.message ??
              `Member ${res.data.data.public_member_id} recorded (${res.data.data.status}).`
      );
      await loadMembers();
    } catch (err) {
      setError(extractApiError(err));
    } finally {
      setSubmitting(false);
    }
  };

  const openProfile = async (member: MemberRecord) => {
    setSelectedMember(member);
    try {
      const res = await apiClient.get<{
        data: {
          member: MemberRecord;
          status_history: Array<{
            from_status: string | null;
            to_status: string;
            reason: string | null;
            actor_name: string;
            created_at: string;
          }>;
        };
      }>(`/members/${member.id}`);
      setSelectedMember(res.data.data.member);
      setMemberHistory(res.data.data.status_history);
    } catch {
      setMemberHistory([]);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">Membership Directory</h1>
          <p className="mt-1 text-sm text-slate-600">
            Scoped registration, status tracking, and correction workflows (FR-07, FR-11, FR-14)
          </p>
        </div>
        <button
          type="button"
          onClick={() => setShowRegister((v) => !v)}
          className="inline-flex min-h-11 items-center justify-center gap-2 rounded-lg bg-[#d95d00] px-4 py-2.5 text-sm font-bold text-white hover:bg-[#b84a00]"
        >
          {showRegister ? <X className="h-4 w-4" /> : <Plus className="h-4 w-4" />}
          {showRegister ? 'Close Registration Wizard' : 'Register New Member'}
        </button>
      </div>

      {error && (
        <div
          role="alert"
          className="rounded-xl bg-red-50 p-4 text-sm text-red-800 border border-red-200 flex items-start gap-2"
        >
          <AlertCircle className="h-5 w-5 text-red-600 shrink-0 mt-0.5" />
          <span>{error}</span>
        </div>
      )}

      {successMsg && (
        <div
          role="status"
          className="rounded-xl bg-emerald-50 p-4 text-sm text-emerald-900 border border-emerald-200 flex items-start gap-2"
        >
          <CheckCircle2 className="h-5 w-5 text-emerald-700 shrink-0 mt-0.5" />
          <span>{successMsg}</span>
        </div>
      )}

      {/* 3-Step Mobile-First Registration Wizard (360px tested) */}
      {showRegister && (
        <section
          aria-label="Member Registration Form"
          className="rounded-2xl bg-white p-5 sm:p-6 shadow-sm border-2 border-[#0f4c81]/30 space-y-5"
        >
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2 border-b border-slate-200 pb-4">
            <div>
              <h2 className="text-lg font-bold text-slate-900">
                Guided Member Registration (Step {step} of 3)
              </h2>
              <p className="text-xs text-slate-600">
                Draft progress auto-saves in session so intermittent field signal never loses entry.
              </p>
            </div>
            <div className="flex items-center gap-1.5 text-xs font-bold">
              {[1, 2, 3].map((n) => (
                <button
                  key={n}
                  type="button"
                  onClick={() => setStep(n as 1 | 2 | 3)}
                  className={`min-h-9 min-w-9 rounded-full px-3 ${
                    step === n
                      ? 'bg-[#0f4c81] text-white'
                      : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                  }`}
                >
                  {n}
                </button>
              ))}
            </div>
          </div>

          {step === 1 && (
            <div className="space-y-4">
              <LocationCascadeSelect
                lgaId={lgaId}
                wardId={wardId}
                puId={puId}
                onChange={({ lgaId: l, wardId: w, puId: p }) => {
                  setLgaId(l);
                  setWardId(w);
                  setPuId(p);
                }}
              />

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
                <div className="sm:col-span-1">
                  <label
                    htmlFor="member-fullname"
                    className="block text-sm font-semibold text-slate-800 mb-1"
                  >
                    Full Name <span className="text-red-700">*</span>
                  </label>
                  <input
                    id="member-fullname"
                    type="text"
                    required
                    value={fullName}
                    onChange={(e) => setFullName(e.target.value)}
                    placeholder="e.g. Aminu Musa Abdullahi"
                    className="min-h-12 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900"
                  />
                </div>

                <div>
                  <label
                    htmlFor="member-phone"
                    className="block text-sm font-semibold text-slate-800 mb-1"
                  >
                    Phone Number (Optional)
                  </label>
                  <input
                    id="member-phone"
                    type="tel"
                    value={phone}
                    onChange={(e) => setPhone(e.target.value)}
                    placeholder="+2348000000000"
                    className="min-h-12 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900"
                  />
                </div>

                <div>
                  <label
                    htmlFor="member-email"
                    className="block text-sm font-semibold text-slate-800 mb-1"
                  >
                    Email Address (Optional)
                  </label>
                  <input
                    id="member-email"
                    type="email"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="member@example.org"
                    className="min-h-12 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900"
                  />
                </div>
              </div>

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => submitMember(true)}
                  disabled={submitting}
                  className="min-h-11 rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-semibold text-slate-800 hover:bg-slate-50"
                >
                  Save as Draft
                </button>
                <button
                  type="button"
                  onClick={() => setStep(2)}
                  className="min-h-11 rounded-lg bg-[#0f4c81] px-5 py-2 text-sm font-bold text-white hover:bg-[#092c4c]"
                >
                  Next: Policy-Gated Fields &rarr;
                </button>
              </div>
            </div>
          )}

          {step === 2 && (
            <div className="space-y-4">
              {/* NIN Gate Notice (OD-03 / SRS §6) */}
              <div className="rounded-lg bg-slate-100 p-3.5 text-xs text-slate-700 border border-slate-300 flex items-start gap-2.5">
                <Lock className="h-4 w-4 shrink-0 text-slate-600 mt-0.5" />
                <div>
                  <span className="font-bold text-slate-900">
                    NIN Collection Gate ({regConfig?.nin_enabled ? 'Enabled' : 'Disabled — OD-03'}):
                  </span>{' '}
                  National Identification Number collection remains disabled until DPIA and Nigerian
                  privacy/legal approval are signed off. Sensitive fields below are encrypted at
                  rest and omitted from cards, QR codes, and general exports.
                </div>
              </div>

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div>
                  <label
                    htmlFor="party-id"
                    className="block text-sm font-semibold text-slate-800 mb-1"
                  >
                    Party Membership Reference (Optional, Masked)
                  </label>
                  <input
                    id="party-id"
                    type="text"
                    value={partyMembershipId}
                    onChange={(e) => setPartyMembershipId(e.target.value)}
                    placeholder="Optional party card reference"
                    className="min-h-12 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm font-code"
                  />
                </div>

                {regConfig?.vin_mode !== 'off' && (
                  <div>
                    <label
                      htmlFor="member-vin"
                      className="block text-sm font-semibold text-slate-800 mb-1"
                    >
                      Voter Identification Number — VIN (OD-02 Optional)
                    </label>
                    <input
                      id="member-vin"
                      type="text"
                      value={vin}
                      onChange={(e) => setVin(e.target.value)}
                      placeholder="INEC Voter Identification Number"
                      className="min-h-12 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm font-code"
                    />
                  </div>
                )}

                {regConfig?.dob_mode !== 'off' && (
                  <div>
                    <label
                      htmlFor="member-dob"
                      className="block text-sm font-semibold text-slate-800 mb-1"
                    >
                      Date of Birth (Encrypted, Optional)
                    </label>
                    <input
                      id="member-dob"
                      type="date"
                      max={new Date().toISOString().split('T')[0]}
                      value={dob}
                      onChange={(e) => setDob(e.target.value)}
                      className="min-h-12 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                    />
                  </div>
                )}

                {regConfig?.address_mode !== 'off' && (
                  <div>
                    <label
                      htmlFor="member-address"
                      className="block text-sm font-semibold text-slate-800 mb-1"
                    >
                      Locality / Residential Area (Avoid GPS Coordinates)
                    </label>
                    <input
                      id="member-address"
                      type="text"
                      value={address}
                      onChange={(e) => setAddress(e.target.value)}
                      placeholder="Community / locality name only"
                      className="min-h-12 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                    />
                  </div>
                )}
              </div>

              <div className="flex justify-between pt-2">
                <button
                  type="button"
                  onClick={() => setStep(1)}
                  className="min-h-11 rounded-lg border border-slate-300 px-4 py-2 text-sm font-semibold text-slate-700"
                >
                  &larr; Back
                </button>
                <button
                  type="button"
                  onClick={() => setStep(3)}
                  className="min-h-11 rounded-lg bg-[#0f4c81] px-5 py-2 text-sm font-bold text-white"
                >
                  Next: Privacy Notice &amp; Submit &rarr;
                </button>
              </div>
            </div>
          )}

          {step === 3 && (
            <div className="space-y-4">
              <div className="rounded-xl bg-[#f0f6fc] p-4 border border-sky-200 text-xs text-slate-800 space-y-2">
                <div className="font-bold text-[#092c4c] flex items-center gap-1.5">
                  <FileText className="h-4 w-4" />
                  NDPA 2023 Data Collection Notice (SRS §10)
                </div>
                <p>
                  {regConfig?.privacy_notice_summary ??
                    'ANTO Grassroots Coordination Network (AGCN) collects minimum necessary membership records strictly for internal committee coordination, card issuance, and accountable administration across Dutse and Kiyawa LGAs. No voter profiling, persuasion scoring, or unauthorized third-party sharing is performed.'}
                </p>
                <label className="flex items-start gap-2.5 pt-2 font-semibold text-slate-900 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={privacyAccepted}
                    onChange={(e) => setPrivacyAccepted(e.target.checked)}
                    className="mt-0.5 h-5 w-5 rounded border-slate-400 text-[#157347]"
                  />
                  <span>
                    I confirm the member has been presented with the AGCN Collection Notice and
                    consents to registration under approved governance rules.
                  </span>
                </label>
              </div>

              <div className="flex flex-wrap justify-between gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setStep(2)}
                  className="min-h-11 rounded-lg border border-slate-300 px-4 py-2 text-sm font-semibold text-slate-700"
                >
                  &larr; Back
                </button>
                <div className="flex flex-wrap gap-2">
                  <button
                    type="button"
                    disabled={submitting}
                    onClick={() => submitMember(true)}
                    className="min-h-11 rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-semibold text-slate-800 hover:bg-slate-50"
                  >
                    Save Draft
                  </button>
                  <button
                    type="button"
                    disabled={submitting}
                    onClick={() => submitMember(false)}
                    className="min-h-11 rounded-lg bg-[#157347] px-5 py-2.5 text-sm font-bold text-white hover:bg-[#0f5132] disabled:opacity-60"
                  >
                    {submitting ? 'Submitting...' : 'Submit for Review'}
                  </button>
                </div>
              </div>
            </div>
          )}
        </section>
      )}

      {/* Search & Filter Bar (FR-14: Scoped by Name and Opaque Member ID only) */}
      <form
        onSubmit={handleSearch}
        className="rounded-xl bg-white p-4 shadow-xs border border-slate-200 flex flex-col sm:flex-row gap-3"
      >
        <div className="relative flex-1">
          <label htmlFor="member-search" className="sr-only">
            Search by Member Name or Public Member ID
          </label>
          <input
            id="member-search"
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search scoped records by Name or Member ID (e.g. AGCN-...)..."
            className="min-h-11 w-full rounded-lg border border-slate-300 pl-3.5 pr-4 py-2 text-sm"
          />
        </div>
        <select
          aria-label="Filter by membership status"
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value)}
          className="min-h-11 rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
        >
          <option value="">All Statuses</option>
          <option value="draft">Draft</option>
          <option value="submitted">Submitted</option>
          <option value="needs_correction">Needs Correction</option>
          <option value="active">Active</option>
          <option value="suspended">Suspended</option>
          <option value="rejected">Rejected</option>
        </select>
        <button
          type="submit"
          className="inline-flex min-h-11 items-center justify-center gap-2 rounded-lg bg-[#0f4c81] px-4 py-2 text-sm font-semibold text-white hover:bg-[#092c4c]"
        >
          <Search className="h-4 w-4" />
          Search
        </button>
      </form>

      {/* Responsive List: Summary Cards on 360px Mobile, High-Contrast Table on >=640px */}
      <div className="rounded-xl bg-white shadow-xs border border-slate-200 overflow-hidden">
        {loading ? (
          <div className="p-8 text-center text-sm text-slate-600">Loading scoped members...</div>
        ) : members.length === 0 ? (
          <div className="p-8 text-center text-sm text-slate-600">
            No member records match the current filter within your authorized scope.
          </div>
        ) : (
          <>
            {/* Mobile Cards (<640px) */}
            <div className="sm:hidden divide-y divide-slate-200">
              {members.map((m) => (
                <div key={m.id} className="p-4 space-y-2">
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <div className="font-bold text-slate-900 text-sm">{m.full_name}</div>
                      <div className="text-xs font-code text-[#0f4c81] font-semibold">
                        {m.public_member_id}
                      </div>
                    </div>
                    <StatusBadge status={m.status} />
                  </div>
                  <div className="text-xs text-slate-600 font-code">
                    {m.lga.name} &rsaquo; {m.ward.name} &rsaquo; {m.polling_unit.display_label}
                  </div>
                  <button
                    type="button"
                    onClick={() => openProfile(m)}
                    className="inline-flex min-h-10 w-full items-center justify-center gap-1.5 rounded-lg border border-slate-300 bg-slate-50 px-3 py-1.5 text-xs font-semibold text-slate-800"
                  >
                    <Eye className="h-3.5 w-3.5" />
                    Inspect Record &amp; History
                  </button>
                </div>
              ))}
            </div>

            {/* Desktop Table (>=640px) */}
            <div className="hidden sm:block overflow-x-auto">
              <table className="min-w-full divide-y divide-slate-200 text-sm">
                <thead className="bg-slate-50 text-left text-xs font-bold uppercase text-slate-600">
                  <tr>
                    <th className="px-4 py-3">Member ID</th>
                    <th className="px-4 py-3">Full Name</th>
                    <th className="px-4 py-3">LGA / Ward / Polling Unit</th>
                    <th className="px-4 py-3">Status</th>
                    <th className="px-4 py-3">Appointments</th>
                    <th className="px-4 py-3 text-right">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200">
                  {members.map((m) => (
                    <tr key={m.id} className="hover:bg-slate-50">
                      <td className="px-4 py-3 font-code font-bold text-[#0f4c81]">
                        {m.public_member_id}
                      </td>
                      <td className="px-4 py-3 font-semibold text-slate-900">{m.full_name}</td>
                      <td className="px-4 py-3 text-xs text-slate-700">
                        <div>
                          {m.lga.name} &bull; {m.ward.name}
                        </div>
                        <div className="font-code text-slate-500">
                          {m.polling_unit.display_label}
                        </div>
                      </td>
                      <td className="px-4 py-3">
                        <StatusBadge status={m.status} />
                      </td>
                      <td className="px-4 py-3 text-xs text-slate-700">
                        {m.active_positions.length > 0
                          ? m.active_positions.map((p) => p.position_name).join(', ')
                          : 'General Member'}
                      </td>
                      <td className="px-4 py-3 text-right">
                        <button
                          type="button"
                          onClick={() => openProfile(m)}
                          className="inline-flex min-h-9 items-center gap-1 rounded-lg border border-slate-300 px-3 py-1.5 text-xs font-semibold text-slate-800 hover:bg-slate-100"
                        >
                          <Eye className="h-3.5 w-3.5" />
                          Details
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </>
        )}
      </div>

      {/* Member Detail & Immutable Status History Modal */}
      {selectedMember && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Member Profile Details"
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 p-4"
        >
          <div className="max-h-[90vh] w-full max-w-2xl overflow-y-auto rounded-2xl bg-white p-6 shadow-xl space-y-4">
            <div className="flex items-start justify-between border-b border-slate-200 pb-3">
              <div>
                <div className="text-xs font-code font-bold text-[#0f4c81]">
                  {selectedMember.public_member_id}
                </div>
                <h2 className="text-lg font-bold text-slate-900">{selectedMember.full_name}</h2>
              </div>
              <button
                type="button"
                onClick={() => setSelectedMember(null)}
                className="min-h-10 min-w-10 inline-flex items-center justify-center rounded-lg bg-slate-100 text-slate-700 hover:bg-slate-200"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-sm">
              <div className="rounded-lg bg-slate-50 p-3 border border-slate-200">
                <div className="text-xs text-slate-500">Current Status</div>
                <div className="mt-1">
                  <StatusBadge status={selectedMember.status} />
                </div>
              </div>
              <div className="rounded-lg bg-slate-50 p-3 border border-slate-200">
                <div className="text-xs text-slate-500">Assigned Polling Unit</div>
                <div className="mt-1 font-code text-xs font-semibold">
                  {selectedMember.polling_unit.display_label}
                </div>
              </div>
            </div>

            <div>
              <h3 className="text-sm font-bold text-slate-900 mb-2">
                Immutable Membership Status History (FR-11)
              </h3>
              <div className="space-y-2">
                {memberHistory.map((h, i) => (
                  <div
                    key={i}
                    className="rounded-lg border border-slate-200 p-3 text-xs flex flex-col sm:flex-row sm:items-center sm:justify-between gap-1"
                  >
                    <div>
                      <span className="font-semibold text-slate-900">
                        {h.from_status ?? 'initial'} &rarr; {h.to_status}
                      </span>
                      {h.reason && <span className="text-slate-600"> — {h.reason}</span>}
                    </div>
                    <div className="text-slate-500">
                      {h.actor_name} &bull; {new Date(h.created_at).toLocaleString('en-NG')}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
