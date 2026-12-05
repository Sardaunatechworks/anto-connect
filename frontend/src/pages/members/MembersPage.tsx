import React, { useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import {
  Plus,
  Search,
  Eye,
  Users,
  Edit3,
  Check,
  Lock,
  Archive,
} from 'lucide-react';
import { apiClient, extractApiError, extractFieldErrors } from '../../lib/api';
import { notify } from '../../lib/notify';
import { StatusBadge } from '../../components/common/StatusBadge';
import { LocationCascadeSelect } from '../../components/common/LocationCascadeSelect';
import { PageHeader } from '../../components/ui/PageHeader';
import { ModalSheet } from '../../components/ui/ModalSheet';
import { EmptyState } from '../../components/ui/EmptyState';
import { LoadingSkeleton } from '../../components/ui/LoadingSkeleton';
import { InlineAlert } from '../../components/feedback/InlineAlert';
import { FormError } from '../../components/feedback/FormError';
import { ConfirmationModal } from '../../components/feedback/ConfirmationModal';
import { Pagination } from '../../components/ui/Pagination';
import { useAuthStore } from '../../store/authStore';
import type { MemberRecord } from '../../types/domain';

interface RegistrationConfig {
  nin_enabled: boolean;
  vin_mode: 'off' | 'optional' | 'required';
  dob_mode: 'off' | 'optional' | 'required';
  address_mode: 'off' | 'optional' | 'required';
  photo_mode: 'off' | 'optional' | 'required';
  privacy_notice_summary: string;
}

const DRAFT_STORAGE_KEY = 'agcn_session_member_draft_v2';

export const MembersPage: React.FC = () => {
  const { hasPermission } = useAuthStore();
  const [searchParams, setSearchParams] = useSearchParams();

  const [members, setMembers] = useState<MemberRecord[]>([]);
  const [totalMembers, setTotalMembers] = useState(0);
  const [page, setPage] = useState(1);
  const [loading, setLoading] = useState(true);

  const [query, setQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [filterLgaId, setFilterLgaId] = useState<number | ''>('');
  const [filterWardId, setFilterWardId] = useState<number | ''>('');
  const [filterPuId, setFilterPuId] = useState<number | ''>('');
  const [loadError, setLoadError] = useState<string | null>(null);

  // Registration Modal (4-Step)
  const [registerOpen, setRegisterOpen] = useState(searchParams.get('register') === '1');
  const [regConfig, setRegConfig] = useState<RegistrationConfig | null>(null);
  const [step, setStep] = useState<1 | 2 | 3 | 4>(1);
  const [fullName, setFullName] = useState('');
  const [nin, setNin] = useState('');
  const [dob, setDob] = useState('');
  const [partyMembershipId, setPartyMembershipId] = useState('');
  const [phone, setPhone] = useState('');
  const [email, setEmail] = useState('');
  const [address, setAddress] = useState('');
  const [lgaId, setLgaId] = useState<number | ''>('');
  const [wardId, setWardId] = useState<number | ''>('');
  const [puId, setPuId] = useState<number | ''>('');
  const [vin, setVin] = useState('');
  const [privacyAccepted, setPrivacyAccepted] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [regFieldErrors, setRegFieldErrors] = useState<Record<string, string>>({});

  // Profile, Edit & Archive Confirmation
  const [selectedMember, setSelectedMember] = useState<MemberRecord | null>(null);
  const [memberHistory, setMemberHistory] = useState<
    Array<{
      from_status: string | null;
      to_status: string;
      reason: string | null;
      actor_name: string;
      created_at: string;
    }>
  >([]);
  const [editing, setEditing] = useState(false);
  const [editName, setEditName] = useState('');
  const [editPhone, setEditPhone] = useState('');
  const [editEmail, setEditEmail] = useState('');
  const [editFieldErrors, setEditFieldErrors] = useState<Record<string, string>>({});
  const [savingEdit, setSavingEdit] = useState(false);

  const [archiveConfirmOpen, setArchiveConfirmOpen] = useState(false);
  const [archiving, setArchiving] = useState(false);

  const loadMembers = async (targetPage = page) => {
    setLoading(true);
    setLoadError(null);
    try {
      const res = await apiClient.get<{
        data: MemberRecord[];
        meta?: { current_page: number; total: number };
      }>('/members', {
        params: {
          page: targetPage,
          q: query.trim() || undefined,
          status: statusFilter || undefined,
          lga_id: filterLgaId || undefined,
          ward_id: filterWardId || undefined,
          pu_id: filterPuId || undefined,
        },
      });
      setMembers(res.data.data);
      setTotalMembers(res.data.meta?.total ?? res.data.data.length);
    } catch (err) {
      const msg = extractApiError(err, 'Something went wrong while loading members.');
      setLoadError(msg);
      notify.error(msg);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadMembers(page);
  }, [page, statusFilter, filterLgaId, filterWardId, filterPuId]);

  useEffect(() => {
    apiClient
      .get<{ data: RegistrationConfig }>('/settings/registration-policy')
      .then((res) => setRegConfig(res.data.data))
      .catch(() => {});

    try {
      const saved = sessionStorage.getItem(DRAFT_STORAGE_KEY);
      if (saved) {
        const p = JSON.parse(saved);
        if (p.fullName) setFullName(p.fullName);
        if (p.phone) setPhone(p.phone);
        if (p.email) setEmail(p.email);
        if (p.lgaId) setLgaId(p.lgaId);
        if (p.wardId) setWardId(p.wardId);
        if (p.puId) setPuId(p.puId);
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
    setPage(1);
    loadMembers(1);
  };

  const resetForm = () => {
    setFullName('');
    setNin('');
    setDob('');
    setPartyMembershipId('');
    setPhone('');
    setEmail('');
    setAddress('');
    setVin('');
    setPrivacyAccepted(false);
    setRegFieldErrors({});
    setStep(1);
    sessionStorage.removeItem(DRAFT_STORAGE_KEY);
  };

  const closeRegister = () => {
    setRegisterOpen(false);
    setSearchParams({});
  };

  const submitMember = async (saveAsDraft: boolean) => {
    if (submitting) return;
    setRegFieldErrors({});

    if (!fullName.trim()) {
      setRegFieldErrors({ full_name: 'Please enter the member full name.' });
      notify.warning('Some required fields are incomplete.');
      setStep(1);
      return;
    }
    if (!puId) {
      setRegFieldErrors({ pu_id: 'Please select a verified LGA, Ward, and Polling Unit.' });
      notify.warning('Some required fields are incomplete.');
      setStep(3);
      return;
    }
    if (!saveAsDraft && !privacyAccepted) {
      setRegFieldErrors({
        privacy_notice_accepted: 'Please confirm the member data notice before submitting.',
      });
      notify.warning('Some required fields are incomplete.');
      return;
    }

    setSubmitting(true);
    try {
      const res = await apiClient.post<{
        data: MemberRecord;
        duplicate_flagged?: boolean;
      }>('/members', {
        lga_id: lgaId,
        ward_id: wardId,
        pu_id: puId,
        full_name: fullName.trim(),
        phone: phone.trim() || null,
        email: email.trim() || null,
        nin: nin.trim() || null,
        vin: vin.trim() || null,
        dob: dob || null,
        address: address.trim() || null,
        party_membership_id: partyMembershipId.trim() || null,
        privacy_notice_accepted: privacyAccepted,
        submit_immediately: !saveAsDraft,
      });

      resetForm();
      closeRegister();

      if (res.data.duplicate_flagged) {
        notify.warning('This record requires further review due to a possible duplicate match.');
      } else if (saveAsDraft) {
        notify.info('Your changes have been saved as a draft.');
      } else {
        notify.success('Member registered successfully.');
      }
      await loadMembers(1);
    } catch (err) {
      setRegFieldErrors(extractFieldErrors(err));
      notify.error(extractApiError(err, 'Unable to save member registration. Please try again.'));
    } finally {
      setSubmitting(false);
    }
  };

  const openProfile = async (member: MemberRecord) => {
    setSelectedMember(member);
    setEditing(false);
    setEditFieldErrors({});
    setEditName(member.full_name);
    setEditPhone(member.phone ?? '');
    setEditEmail(member.email ?? '');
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
    } catch (err) {
      notify.error(extractApiError(err, 'Unable to load member details.'));
      setMemberHistory([]);
    }
  };

  const handleSaveEdit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedMember || savingEdit) return;
    setSavingEdit(true);
    setEditFieldErrors({});
    try {
      const res = await apiClient.patch<{ data: MemberRecord }>(`/members/${selectedMember.id}`, {
        full_name: editName.trim(),
        phone: editPhone.trim() || null,
        email: editEmail.trim() || null,
        version: selectedMember.version,
      });
      setSelectedMember(res.data.data);
      setEditing(false);
      notify.success('Member updated successfully.');
      await loadMembers(page);
    } catch (err) {
      setEditFieldErrors(extractFieldErrors(err));
      notify.error(extractApiError(err, 'Unable to save changes. Please try again.'));
    } finally {
      setSavingEdit(false);
    }
  };

  const handleArchiveMember = async (reason: string) => {
    if (!selectedMember || archiving) return;
    setArchiving(true);
    try {
      const res = await apiClient.patch<{ data: MemberRecord }>(`/members/${selectedMember.id}`, {
        status_transition: 'withdrawn_archived',
        reason,
      });
      setSelectedMember(res.data.data);
      setArchiveConfirmOpen(false);
      notify.success('Member record archived successfully.');
      await loadMembers(page);
    } catch (err) {
      notify.error(extractApiError(err, 'Unable to archive member record.'));
    } finally {
      setArchiving(false);
    }
  };

  return (
    <div className="space-y-5">
      <PageHeader
        title="Members"
        subtitle="Search, filter, view, and register members in your assigned area."
        actions={
          hasPermission('members.create') && (
            <button
              type="button"
              onClick={() => setRegisterOpen(true)}
              className="inline-flex min-h-11 items-center gap-1.5 rounded-lg bg-[#1769AA] px-4 py-2 text-sm font-semibold text-white hover:bg-[#12548A]"
            >
              <Plus className="h-4 w-4" />
              Register Member
            </button>
          )
        }
      />

      {loadError && (
        <InlineAlert variant="error" message={loadError} onDismiss={() => setLoadError(null)} />
      )}

      <form
        onSubmit={handleSearch}
        className="rounded-xl bg-white p-4 border border-slate-200 shadow-2xs space-y-3"
      >
        <div className="flex flex-col sm:flex-row gap-2.5">
          <div className="relative flex-1">
            <label htmlFor="member-search" className="sr-only">
              Search by name or Member ID
            </label>
            <input
              id="member-search"
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search by name or Member ID..."
              className="min-h-11 w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-sm text-[#172B3A]"
            />
          </div>
          <select
            aria-label="Filter by status"
            value={statusFilter}
            onChange={(e) => {
              setStatusFilter(e.target.value);
              setPage(1);
            }}
            className="min-h-11 rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-[#172B3A]"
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
            className="inline-flex min-h-11 items-center justify-center gap-2 rounded-lg bg-[#1769AA] px-4 py-2 text-sm font-semibold text-white hover:bg-[#12548A]"
          >
            <Search className="h-4 w-4" />
            Search
          </button>
        </div>

        <LocationCascadeSelect
          lgaId={filterLgaId}
          wardId={filterWardId}
          puId={filterPuId}
          required={false}
          blockPlaceholders={false}
          onChange={({ lgaId: l, wardId: w, puId: p }) => {
            setFilterLgaId(l);
            setFilterWardId(w);
            setFilterPuId(p);
            setPage(1);
          }}
        />
      </form>

      {loading ? (
        <LoadingSkeleton rows={5} />
      ) : members.length === 0 ? (
        <EmptyState
          icon={Users}
          title="No members found"
          description="Register a member or adjust your search filters to view records."
          action={
            hasPermission('members.create') ? (
              <button
                type="button"
                onClick={() => setRegisterOpen(true)}
                className="inline-flex min-h-11 items-center gap-1.5 rounded-lg bg-[#1769AA] px-4 py-2 text-sm font-semibold text-white"
              >
                <Plus className="h-4 w-4" />
                Register Member
              </button>
            ) : undefined
          }
        />
      ) : (
        <div className="rounded-xl bg-white border border-slate-200 shadow-2xs overflow-hidden">
          <div className="md:hidden divide-y divide-slate-200">
            {members.map((m) => (
              <div key={m.id} className="p-4 space-y-2.5">
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <div className="font-semibold text-sm text-[#172B3A] truncate">
                      {m.full_name}
                    </div>
                    <div className="text-xs font-code text-[#1769AA]">{m.public_member_id}</div>
                  </div>
                  <StatusBadge status={m.status} />
                </div>
                <div className="text-xs text-[#667085]">
                  {m.lga.name} &rsaquo; {m.ward.name} &rsaquo; {m.polling_unit.name}
                </div>
                <button
                  type="button"
                  onClick={() => openProfile(m)}
                  className="inline-flex min-h-11 w-full items-center justify-center gap-1.5 rounded-lg border border-slate-200 bg-[#F7F9FC] px-3 py-2 text-xs font-semibold text-[#172B3A]"
                >
                  <Eye className="h-4 w-4" />
                  View Profile
                </button>
              </div>
            ))}
          </div>

          <div className="hidden md:block overflow-x-auto">
            <table className="min-w-full divide-y divide-slate-200 text-sm">
              <thead className="bg-[#F7F9FC] text-left text-xs font-medium text-[#667085]">
                <tr>
                  <th className="px-5 py-3">Member ID</th>
                  <th className="px-4 py-3">Full Name</th>
                  <th className="px-4 py-3">Assigned Location</th>
                  <th className="px-4 py-3">Status</th>
                  <th className="px-4 py-3">Committee Role</th>
                  <th className="px-5 py-3 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200">
                {members.map((m) => (
                  <tr key={m.id} className="hover:bg-slate-50/80">
                    <td className="px-5 py-3.5 font-code font-medium text-[#1769AA]">
                      {m.public_member_id}
                    </td>
                    <td className="px-4 py-3.5 font-medium text-[#172B3A]">{m.full_name}</td>
                    <td className="px-4 py-3.5 text-xs text-[#667085]">
                      <div className="text-[#172B3A]">
                        {m.lga.name} &bull; {m.ward.name}
                      </div>
                      <div className="font-code">{m.polling_unit.display_label}</div>
                    </td>
                    <td className="px-4 py-3.5">
                      <StatusBadge status={m.status} />
                    </td>
                    <td className="px-4 py-3.5 text-xs text-[#667085]">
                      {m.active_positions.length > 0
                        ? m.active_positions.map((p) => p.position_name).join(', ')
                        : 'Member'}
                    </td>
                    <td className="px-5 py-3.5 text-right">
                      <button
                        type="button"
                        onClick={() => openProfile(m)}
                        className="inline-flex min-h-10 items-center gap-1.5 rounded-lg border border-slate-200 px-3 py-1.5 text-xs font-medium text-[#172B3A] hover:bg-slate-100"
                      >
                        <Eye className="h-3.5 w-3.5" />
                        View
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <Pagination
            currentPage={page}
            totalItems={totalMembers}
            onPageChange={(p) => setPage(p)}
          />
        </div>
      )}

      {/* 4-Step Guided Member Registration Sheet */}
      <ModalSheet
        open={registerOpen}
        onClose={closeRegister}
        title="Register New Member"
        subtitle={`Step ${step} of 4 — ${
          step === 1
            ? 'Personal Information'
            : step === 2
              ? 'Contact Information'
              : step === 3
                ? 'Location Information'
                : 'Review and Submit'
        }`}
      >
        <div className="space-y-5">
          <div className="grid grid-cols-4 gap-2">
            {[
              { n: 1, label: 'Personal' },
              { n: 2, label: 'Contact' },
              { n: 3, label: 'Location' },
              { n: 4, label: 'Review' },
            ].map((s) => (
              <button
                key={s.n}
                type="button"
                onClick={() => setStep(s.n as 1 | 2 | 3 | 4)}
                className={`rounded-lg px-2 py-2 text-xs font-medium text-center border transition-colors ${
                  step === s.n
                    ? 'bg-[#FFF4E8] border-[#F28C28] text-[#172B3A] font-semibold'
                    : step > s.n
                      ? 'bg-[#ECF8F1] border-[#23965B]/30 text-[#1B7A49]'
                      : 'bg-[#F7F9FC] border-slate-200 text-[#667085]'
                }`}
              >
                {s.n}. {s.label}
              </button>
            ))}
          </div>

          {step === 1 && (
            <div className="space-y-4">
              <div>
                <label
                  htmlFor="reg-fullname"
                  className="block text-sm font-medium text-[#172B3A] mb-1"
                >
                  Full Name <span className="text-[#C62828]">*</span>
                </label>
                <input
                  id="reg-fullname"
                  type="text"
                  required
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                  placeholder="Enter member full name"
                  className="min-h-11 w-full rounded-lg border border-slate-300 px-3.5 py-2 text-sm"
                />
                <FormError message={regFieldErrors.full_name} />
              </div>

              {regConfig?.dob_mode !== 'off' && (
                <div>
                  <label htmlFor="reg-dob" className="block text-sm font-medium text-[#172B3A] mb-1">
                    Date of Birth (Optional)
                  </label>
                  <input
                    id="reg-dob"
                    type="date"
                    max={new Date().toISOString().split('T')[0]}
                    value={dob}
                    onChange={(e) => setDob(e.target.value)}
                    className="min-h-11 w-full rounded-lg border border-slate-300 px-3.5 py-2 text-sm"
                  />
                  <FormError message={regFieldErrors.dob} />
                </div>
              )}

              <div>
                <label
                  htmlFor="reg-party-id"
                  className="block text-sm font-medium text-[#172B3A] mb-1"
                >
                  Party Membership Reference (Optional)
                </label>
                <input
                  id="reg-party-id"
                  type="text"
                  value={partyMembershipId}
                  onChange={(e) => setPartyMembershipId(e.target.value)}
                  placeholder="Optional card reference"
                  className="min-h-11 w-full rounded-lg border border-slate-300 px-3.5 py-2 text-sm font-code"
                />
              </div>

              {regConfig?.nin_enabled !== false ? (
                <div>
                  <label
                    htmlFor="reg-nin"
                    className="block text-sm font-medium text-[#172B3A] mb-1"
                  >
                    National Identification Number — NIN (Optional)
                  </label>
                  <input
                    id="reg-nin"
                    type="text"
                    inputMode="numeric"
                    maxLength={11}
                    value={nin}
                    onChange={(e) => setNin(e.target.value.replace(/\D/g, '').slice(0, 11))}
                    placeholder="11-digit NIN (encrypted, never shown on ID card)"
                    className="min-h-11 w-full rounded-lg border border-slate-300 px-3.5 py-2 text-sm font-code"
                  />
                  <FormError message={regFieldErrors.nin} />
                </div>
              ) : (
                <div className="rounded-lg bg-[#F7F9FC] p-3 text-xs text-[#667085] border border-slate-200 flex items-center gap-2">
                  <Lock className="h-4 w-4 shrink-0 text-[#667085]" />
                  <span>
                    National Identification Number (NIN) collection is currently disabled in
                    Settings.
                  </span>
                </div>
              )}

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setStep(2)}
                  className="min-h-11 rounded-lg bg-[#1769AA] px-5 py-2 text-sm font-semibold text-white hover:bg-[#12548A]"
                >
                  Continue
                </button>
              </div>
            </div>
          )}

          {step === 2 && (
            <div className="space-y-4">
              <div>
                <label
                  htmlFor="reg-phone"
                  className="block text-sm font-medium text-[#172B3A] mb-1"
                >
                  Phone Number (Optional)
                </label>
                <input
                  id="reg-phone"
                  type="tel"
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  placeholder="+234 800 000 0000"
                  className="min-h-11 w-full rounded-lg border border-slate-300 px-3.5 py-2 text-sm"
                />
                <FormError message={regFieldErrors.phone} />
              </div>

              <div>
                <label
                  htmlFor="reg-email"
                  className="block text-sm font-medium text-[#172B3A] mb-1"
                >
                  Email Address (Optional)
                </label>
                <input
                  id="reg-email"
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="member@example.org"
                  className="min-h-11 w-full rounded-lg border border-slate-300 px-3.5 py-2 text-sm"
                />
                <FormError message={regFieldErrors.email} />
              </div>

              {regConfig?.address_mode !== 'off' && (
                <div>
                  <label
                    htmlFor="reg-address"
                    className="block text-sm font-medium text-[#172B3A] mb-1"
                  >
                    Community / Locality (Optional)
                  </label>
                  <input
                    id="reg-address"
                    type="text"
                    value={address}
                    onChange={(e) => setAddress(e.target.value)}
                    placeholder="Area or town name"
                    className="min-h-11 w-full rounded-lg border border-slate-300 px-3.5 py-2 text-sm"
                  />
                </div>
              )}

              <div className="flex justify-between pt-2">
                <button
                  type="button"
                  onClick={() => setStep(1)}
                  className="min-h-11 rounded-lg border border-slate-300 px-4 py-2 text-sm font-medium text-[#172B3A]"
                >
                  Back
                </button>
                <button
                  type="button"
                  onClick={() => setStep(3)}
                  className="min-h-11 rounded-lg bg-[#1769AA] px-5 py-2 text-sm font-semibold text-white hover:bg-[#12548A]"
                >
                  Continue
                </button>
              </div>
            </div>
          )}

          {step === 3 && (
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
              <FormError message={regFieldErrors.pu_id} />

              {regConfig?.vin_mode !== 'off' && (
                <div>
                  <label htmlFor="reg-vin" className="block text-sm font-medium text-[#172B3A] mb-1">
                    Voter Identification Number — VIN (Optional)
                  </label>
                  <input
                    id="reg-vin"
                    type="text"
                    value={vin}
                    onChange={(e) => setVin(e.target.value)}
                    placeholder="Optional voter card number"
                    className="min-h-11 w-full rounded-lg border border-slate-300 px-3.5 py-2 text-sm font-code"
                  />
                  <FormError message={regFieldErrors.vin} />
                </div>
              )}

              <div className="flex justify-between pt-2">
                <button
                  type="button"
                  onClick={() => setStep(2)}
                  className="min-h-11 rounded-lg border border-slate-300 px-4 py-2 text-sm font-medium text-[#172B3A]"
                >
                  Back
                </button>
                <button
                  type="button"
                  onClick={() => setStep(4)}
                  className="min-h-11 rounded-lg bg-[#1769AA] px-5 py-2 text-sm font-semibold text-white hover:bg-[#12548A]"
                >
                  Review Details
                </button>
              </div>
            </div>
          )}

          {step === 4 && (
            <div className="space-y-4">
              <div className="rounded-xl bg-[#F7F9FC] p-4 border border-slate-200 space-y-2 text-sm">
                <div className="flex justify-between">
                  <span className="text-[#667085]">Full Name</span>
                  <span className="font-semibold text-[#172B3A]">{fullName || 'Not entered'}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-[#667085]">Phone</span>
                  <span className="text-[#172B3A]">{phone || '—'}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-[#667085]">Email</span>
                  <span className="text-[#172B3A]">{email || '—'}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-[#667085]">Polling Unit</span>
                  <span className="font-medium text-[#1769AA]">
                    {puId ? 'Selected' : 'Missing — go to Step 3'}
                  </span>
                </div>
              </div>

              <div className="rounded-xl bg-[#EBF4FB] p-4 border border-sky-200 text-xs text-[#172B3A] space-y-2">
                <div className="font-semibold">Member Data Notice</div>
                <p className="text-[#667085]">
                  Information collected is used strictly for AGCN membership administration,
                  committee coordination, and official ID card issuance.
                </p>
                <label className="flex items-start gap-2.5 pt-1 font-medium text-[#172B3A] cursor-pointer">
                  <input
                    type="checkbox"
                    checked={privacyAccepted}
                    onChange={(e) => setPrivacyAccepted(e.target.checked)}
                    className="mt-0.5 h-5 w-5 rounded border-slate-400 text-[#23965B]"
                  />
                  <span>
                    I confirm the member has been informed and consents to this registration.
                  </span>
                </label>
                <FormError message={regFieldErrors.privacy_notice_accepted} />
              </div>

              <div className="flex flex-wrap justify-between gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setStep(3)}
                  className="min-h-11 rounded-lg border border-slate-300 px-4 py-2 text-sm font-medium text-[#172B3A]"
                >
                  Back
                </button>
                <div className="flex flex-wrap gap-2">
                  <button
                    type="button"
                    disabled={submitting}
                    onClick={() => submitMember(true)}
                    className="min-h-11 rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-medium text-[#172B3A] hover:bg-slate-50 disabled:opacity-60"
                  >
                    {submitting ? 'Saving...' : 'Save Draft'}
                  </button>
                  <button
                    type="button"
                    disabled={submitting}
                    onClick={() => submitMember(false)}
                    className="inline-flex min-h-11 items-center gap-1.5 rounded-lg bg-[#23965B] px-5 py-2 text-sm font-semibold text-white hover:bg-[#1B7A49] disabled:opacity-60"
                  >
                    <Check className="h-4 w-4" />
                    {submitting ? 'Submitting...' : 'Submit Registration'}
                  </button>
                </div>
              </div>
            </div>
          )}
        </div>
      </ModalSheet>

      {/* Member Profile, Edit & Archive Sheet */}
      <ModalSheet
        open={Boolean(selectedMember)}
        onClose={() => setSelectedMember(null)}
        title={selectedMember?.full_name ?? 'Member Profile'}
        subtitle={selectedMember?.public_member_id}
      >
        {selectedMember && (
          <div className="space-y-5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <StatusBadge status={selectedMember.status} />
              <div className="flex flex-wrap gap-2">
                {hasPermission('members.update') &&
                  ['draft', 'needs_correction', 'active'].includes(selectedMember.status) && (
                    <button
                      type="button"
                      onClick={() => setEditing((v) => !v)}
                      className="inline-flex min-h-10 items-center gap-1.5 rounded-lg border border-slate-300 px-3 py-1.5 text-xs font-semibold text-[#172B3A] hover:bg-slate-50"
                    >
                      <Edit3 className="h-3.5 w-3.5" />
                      {editing ? 'Cancel Edit' : 'Edit Details'}
                    </button>
                  )}
                {hasPermission('reviews.decide') && selectedMember.status === 'active' && (
                  <button
                    type="button"
                    onClick={() => setArchiveConfirmOpen(true)}
                    className="inline-flex min-h-10 items-center gap-1.5 rounded-lg border border-red-200 bg-[#FEF2F2] px-3 py-1.5 text-xs font-semibold text-[#C62828] hover:bg-red-100"
                  >
                    <Archive className="h-3.5 w-3.5" />
                    Archive Member
                  </button>
                )}
              </div>
            </div>

            {editing ? (
              <form
                onSubmit={handleSaveEdit}
                className="space-y-3 rounded-xl bg-[#F7F9FC] p-4 border border-slate-200"
              >
                <div>
                  <label
                    htmlFor="edit-name"
                    className="block text-xs font-medium text-[#172B3A] mb-1"
                  >
                    Full Name
                  </label>
                  <input
                    id="edit-name"
                    type="text"
                    required
                    value={editName}
                    onChange={(e) => setEditName(e.target.value)}
                    className="min-h-11 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
                  />
                  <FormError message={editFieldErrors.full_name} />
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label
                      htmlFor="edit-phone"
                      className="block text-xs font-medium text-[#172B3A] mb-1"
                    >
                      Phone
                    </label>
                    <input
                      id="edit-phone"
                      type="tel"
                      value={editPhone}
                      onChange={(e) => setEditPhone(e.target.value)}
                      className="min-h-11 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
                    />
                    <FormError message={editFieldErrors.phone} />
                  </div>
                  <div>
                    <label
                      htmlFor="edit-email"
                      className="block text-xs font-medium text-[#172B3A] mb-1"
                    >
                      Email
                    </label>
                    <input
                      id="edit-email"
                      type="email"
                      value={editEmail}
                      onChange={(e) => setEditEmail(e.target.value)}
                      className="min-h-11 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
                    />
                    <FormError message={editFieldErrors.email} />
                  </div>
                </div>
                <button
                  type="submit"
                  disabled={savingEdit}
                  className="min-h-11 rounded-lg bg-[#1769AA] px-4 py-2 text-sm font-semibold text-white disabled:opacity-60"
                >
                  {savingEdit ? 'Saving...' : 'Save Changes'}
                </button>
              </form>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-sm">
                <div className="rounded-lg bg-[#F7F9FC] p-3 border border-slate-200">
                  <div className="text-xs text-[#667085]">Assigned Location</div>
                  <div className="mt-1 font-medium text-[#172B3A]">
                    {selectedMember.lga.name} &rsaquo; {selectedMember.ward.name}
                  </div>
                  <div className="text-xs font-code text-[#667085]">
                    {selectedMember.polling_unit.display_label}
                  </div>
                </div>
                <div className="rounded-lg bg-[#F7F9FC] p-3 border border-slate-200">
                  <div className="text-xs text-[#667085]">Contact</div>
                  <div className="mt-1 text-[#172B3A]">{selectedMember.phone ?? 'No phone'}</div>
                  <div className="text-xs text-[#667085]">{selectedMember.email ?? 'No email'}</div>
                </div>
              </div>
            )}

            <div>
              <h3 className="text-sm font-semibold text-[#172B3A] mb-2">Membership History</h3>
              <div className="space-y-2">
                {memberHistory.map((h, i) => (
                  <div
                    key={i}
                    className="rounded-lg border border-slate-200 px-3 py-2.5 text-xs flex flex-col sm:flex-row sm:items-center sm:justify-between gap-1"
                  >
                    <div>
                      <span className="font-medium text-[#172B3A]">
                        {h.from_status ? `${h.from_status} → ${h.to_status}` : h.to_status}
                      </span>
                      {h.reason && <span className="text-[#667085]"> — {h.reason}</span>}
                    </div>
                    <div className="text-[#667085]">
                      {h.actor_name} &bull; {new Date(h.created_at).toLocaleDateString()}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        )}
      </ModalSheet>

      <ConfirmationModal
        open={archiveConfirmOpen}
        title="Archive Member Record?"
        description={`Archiving ${selectedMember?.full_name ?? 'this member'} will deactivate their membership and revoke any active ID card.`}
        confirmLabel="Archive Member"
        variant="danger"
        requireReason
        reasonLabel="Reason for archiving"
        loading={archiving}
        onCancel={() => setArchiveConfirmOpen(false)}
        onConfirm={handleArchiveMember}
      />
    </div>
  );
};
