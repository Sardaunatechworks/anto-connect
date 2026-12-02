export type ScopeType = 'central' | 'state' | 'lga' | 'ward' | 'pu' | 'verification';

export type MembershipStatus =
  | 'draft'
  | 'submitted'
  | 'needs_correction'
  | 'active'
  | 'suspended'
  | 'expired'
  | 'withdrawn_archived'
  | 'rejected';

export type CardStatus = 'pending' | 'active' | 'expired' | 'revoked' | 'replaced';

export interface RoleGrant {
  id: number;
  role_code: string;
  role_name: string;
  scope_type: ScopeType;
  scope_unit_id: number | null;
  scope_unit_code: string | null;
  scope_unit_name: string | null;
  valid_from: string;
  valid_until: string | null;
  is_break_glass: boolean;
}

export interface AuthUser {
  id: number;
  name: string;
  email: string;
  phone: string | null;
  status: 'invited' | 'active' | 'suspended' | 'offboarded';
  mfa_enabled: boolean;
  mfa_verified: boolean;
  permissions: string[];
  grants: RoleGrant[];
}

export interface LocationUnit {
  id: number;
  unit_type: 'central' | 'state' | 'lga' | 'ward' | 'pu';
  code: string;
  name: string;
  display_label: string;
  parent_id: number | null;
  lga_id: number | null;
  ward_id: number | null;
  verification_status: 'verified' | 'unverified_placeholder' | 'inactive';
}

export interface MemberRecord {
  id: number;
  public_member_id: string;
  full_name: string;
  phone: string | null;
  email: string | null;
  status: MembershipStatus;
  lga: { id: number; code: string; name: string };
  ward: { id: number; code: string; name: string };
  polling_unit: { id: number; code: string; name: string; display_label: string };
  active_positions: Array<{
    appointment_id: number;
    position_name: string;
    unit_label: string;
    effective_from: string;
  }>;
  active_card: {
    id: number;
    card_number: string;
    status: CardStatus;
    issued_at: string;
    expires_at: string | null;
  } | null;
  has_photo: boolean;
  submitted_by_id: number | null;
  created_at: string;
  updated_at: string;
  version: number;
}

export interface ReviewItem {
  id: number;
  review_type: 'initial_approval' | 'duplicate_match' | 'correction_resubmission';
  status: 'pending' | 'approved' | 'returned_for_correction' | 'rejected';
  match_signal: string | null;
  masked_identifier: string | null;
  member: MemberRecord;
  candidate_member: Partial<MemberRecord> | null;
  submitted_by_name: string;
  decision_reason: string | null;
  reviewed_by_name: string | null;
  reviewed_at: string | null;
  created_at: string;
}

export interface CommitteeSlotSummary {
  id: number;
  unit_id: number;
  unit_type: string;
  unit_code: string;
  unit_name: string;
  position_code: string;
  position_title: string;
  max_slots: number;
  filled_slots: number;
  vacant_slots: number;
}

export interface AppointmentRecord {
  id: number;
  member_id: number;
  public_member_id: string;
  member_name: string;
  unit_id: number;
  unit_type: string;
  unit_label: string;
  position_code: string;
  position_title: string;
  status: 'pending_review' | 'active' | 'returned' | 'rejected' | 'closed';
  conflict_warning: string | null;
  effective_from: string;
  effective_to: string | null;
  submitted_by_name: string;
  approved_by_name: string | null;
  decision_reason: string | null;
  created_at: string;
}

export interface CardRecord {
  id: number;
  card_number: string;
  member_id: number;
  public_member_id: string;
  member_name: string;
  position_display: string;
  lga_name: string;
  ward_name: string;
  pu_label: string;
  template_version: string;
  status: CardStatus;
  issued_at: string;
  expires_at: string | null;
  revoked_reason: string | null;
  verification_url: string | null;
}

export interface DashboardSummary {
  scope_label: string;
  members_by_status: Record<string, number>;
  unique_active_members: number;
  committee_capacity: {
    total_configured_slots: number;
    filled_active_slots: number;
    vacant_slots: number;
    ward_slots_per_unit: number;
  };
  queues: {
    pending_member_reviews: number;
    pending_duplicate_cases: number;
    pending_appointments: number;
  };
  cards_by_status: Record<string, number>;
  lga_breakdown: Array<{
    lga_code: string;
    lga_name: string;
    ward_count: number;
    pu_count: number;
    verified_pu_count: number;
    active_members: number;
    total_slots: number;
    filled_slots: number;
  }>;
  recent_activities_count: number;
}
