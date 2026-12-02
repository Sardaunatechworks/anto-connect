# ANTO Connect — Database ERD & Data Dictionary

## 1. Entity-Relationship Model

`users`, `members`, `committee_position_slots`, and `appointments` are strictly separated entities (`SRS §7`).

```mermaid
erDiagram
    USERS ||--o{ USER_ROLE_GRANTS : "explicit scoped grants"
    ROLES ||--o{ USER_ROLE_GRANTS : "role definition"
    ROLES ||--o{ ROLE_PERMISSIONS : "grants permission"
    PERMISSIONS ||--o{ ROLE_PERMISSIONS : "capability"
    LOCATION_UNITS ||--o{ LOCATION_UNITS : "hierarchy"
    LOCATION_UNITS ||--o{ COMMITTEE_POSITION_SLOTS : "unit capacity"
    COMMITTEE_POSITIONS ||--o{ COMMITTEE_POSITION_SLOTS : "position template"
    LOCATION_UNITS ||--o{ MEMBERS : "state / lga / ward / pu"
    MEMBERS ||--o{ MEMBER_IDENTIFIERS : "AES-256 + Keyed HMAC"
    MEMBERS ||--o{ MEMBERSHIP_STATUS_HISTORIES : "immutable transitions"
    MEMBERS ||--o{ MEMBERSHIP_REVIEWS : "human review & duplicate cases"
    MEMBERS ||--o{ APPOINTMENTS : "0..N tenures"
    COMMITTEE_POSITION_SLOTS ||--o{ APPOINTMENTS : "occupied slot"
    APPOINTMENTS ||--o{ APPOINTMENT_HISTORIES : "immutable log"
    MEMBERS ||--o{ MEMBER_CARDS : "CR80 cards"
    MEMBER_CARDS ||--|| CARD_VERIFICATION_TOKENS : "SHA-256 token hash"
    MEMBER_CARDS ||--o{ CARD_EVENTS : "issue / replace / revoke"
    USERS ||--o{ AUDIT_EVENTS : "append-only hash chain"
    MEMBERS ||--o{ PRIVACY_REQUESTS : "NDPA rights"
```

## 2. Sensitivity & Cryptographic Data Dictionary

| Table.Column | Type | Sensitivity | Protection & Validation Control |
| :--- | :--- | :--- | :--- |
| `members.public_member_id` | `VARCHAR(24)` Unique | Internal / Card | Crockford Base32 `AGCN-XXXXXXXX` (`CSPRNG`); non-sequential; never derived from NIN/VIN/DOB. |
| `members.full_name` | `VARCHAR(160)` | Personal | Trimmed Unicode text (`3–160` chars); scoped visibility. |
| `members.encrypted_dob` | `TEXT` Nullable | High (PII) | AES-256 encrypted (`Crypt`); hidden on model serialization; omitted from cards, QR, and exports. |
| `members.encrypted_address` | `TEXT` Nullable | High (PII) | Locality only (no GPS coordinates); AES-256 encrypted; omitted from cards, QR, and exports. |
| `members.photo_private_path` | `VARCHAR(255)` | High (PII) | Stored in `storage/app/private/`; never exposed via public web root or QR verification. |
| `member_identifiers.ciphertext` | `TEXT` | Restricted | AES-256 encrypted raw `VIN` / `Party ID` / `NIN` (when `OD-03` enabled; disabled by default). |
| `member_identifiers.blind_index` | `CHAR(64)` | Internal | Keyed `HMAC-SHA256(key_version \| type \| normalized_id, AGCN_IDENTIFIER_HMAC_SECRET)` held outside DB. |
| `member_identifiers.masked_value` | `VARCHAR(40)` | Reviewer Only | Masked suffix (`*******1234`) shown only to authorized duplicate reviewers (`duplicates.review`). |
| `card_verification_tokens.token_hash` | `CHAR(64)` Unique | Security | `SHA-256` digest of 144-bit CSPRNG URL token; invalidated immediately on card replace/revoke/suspend. |
| `audit_events.event_hash` | `CHAR(64)` Unique | Governance | `SHA-256(prev_event_hash \|\| payload)`; `updating` and `deleting` throw `LogicException`. |
