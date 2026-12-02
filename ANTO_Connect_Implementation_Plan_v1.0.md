# ANTO Connect

## Implementation Plan and Technical Delivery Guide

**Document:** Implementation Plan\
**Product:** ANTO Connect -- Membership and Administration Portal\
**Organization:** ANTO Grassroots Coordination Network (AGCN)\
**Implementation team:** Coding Technology of Coding Group PLC\
**Source specification:** ANTO Connect Software Requirements
Specification (SRS) v1.0, prepared 1 December 2026\
**Version:** 1.0\
**Status:** Implementation baseline; sponsor decisions remain open

------------------------------------------------------------------------

## 1. Project Overview

ANTO Connect is a membership and administration platform for the ANTO
Grassroots Coordination Network (AGCN), initially covering Dutse and
Kiyawa Local Government Areas in Jigawa State.

The platform will provide a controlled source of truth for:

-   Member registration and administration.
-   Committee structures and appointments.
-   Membership review and approval.
-   Location master data.
-   Membership ID card generation and management.
-   QR-based card verification.
-   Activity records and administrative reporting.
-   Role-based access control and audit trails.

The platform is not an electoral register, voter-profiling system,
political persuasion-scoring system, predictive targeting tool, or
election-operations platform. Those exclusions in the SRS must remain in
force throughout implementation.

### 1.1 Implementation decisions

The following technology and design decisions have been selected:

  -----------------------------------------------------------------------
  Area                                Decision
  ----------------------------------- -----------------------------------
  Backend language                    PHP

  Backend framework                   Laravel (recommended implementation
                                      framework)

  Frontend                            React

  Frontend build tool                 Vite

  Database                            MySQL

  Hosting provider                    WhoGoHost

  API architecture                    Versioned REST API

  UI color direction                  Orange, blue and green

  ID card                             Individually generated membership
                                      card for each eligible approved
                                      member

  ID card artwork                     APC and ANTO images/logos supplied
                                      separately by the project owner

  ID card QR                          Unique QR code supporting online
                                      verification

  ID card attribution                 "Powered by Coding Technology of
                                      Coding Group PLC"
  -----------------------------------------------------------------------

The SRS recommends Django, Django REST Framework, PostgreSQL and
React/Next.js, but permits an equivalent stack where the security,
audit, scope and API requirements are maintained. The selected
PHP/Laravel and MySQL implementation must therefore preserve the SRS
requirements and acceptance criteria.

### 1.2 Recommended stack

  -----------------------------------------------------------------------
  Layer                               Technology
  ----------------------------------- -----------------------------------
  Frontend                            React + Vite

  Styling                             Tailwind CSS

  Frontend routing                    React Router

  State management                    Zustand, where shared client state
                                      is needed

  API client                          Axios or Fetch with a centralized
                                      API layer

  Backend                             PHP + Laravel

  Database                            MySQL version supported by the
                                      selected Laravel release and
                                      WhoGoHost package

  Authentication                      Laravel Sanctum using secure
                                      cookie-based sessions where
                                      deployment permits

  Authorization                       Laravel Policies, Gates and
                                      explicit role/scope grants

  Validation                          Laravel Form Requests and
                                      domain-level validation

  PDF generation                      Dompdf or an equivalent maintained
                                      PDF library

  QR generation                       A maintained PHP QR-code library

  Backend tests                       PHPUnit or Pest

  Frontend tests                      React Testing Library and an
                                      appropriate test runner

  Source control                      GitHub

  Hosting                             WhoGoHost, subject to package and
                                      capability verification
  -----------------------------------------------------------------------

Do not assume that a particular WhoGoHost shared-hosting package
supports every Laravel operational requirement. Confirm the actual
package before implementation and deployment.

------------------------------------------------------------------------

## 2. Product Scope

### 2.1 In scope

1.  Secure, invitation-based system accounts.
2.  Role-based access and organizational data scopes.
3.  Central Secretariat, LGA, ward and polling-unit hierarchy.
4.  Controlled location master data and imports.
5.  Member registration, correction, review, approval, suspension and
    archival.
6.  Duplicate-signal detection and restricted human review.
7.  Committee positions and appointments.
8.  Appointment history and conflict warnings.
9.  Scoped dashboards, reports and approved exports.
10. Individual and authorized bulk ID card PDF generation.
11. QR-based membership card verification.
12. Activity and meeting records.
13. Notifications through approved channels.
14. Append-only audit events.
15. Privacy request workflows and retention controls.
16. System settings and approved branding configuration.

### 2.2 Explicitly out of scope

Do not build:

-   Voter profiling or political persuasion scoring.
-   Predictive political targeting or ranking.
-   Election operations, vote tracking or polling-day turnout
    monitoring.
-   Biometric collection, facial recognition or fingerprint matching.
-   Unapproved scraping or integration with INEC or NIMC databases.
-   Payroll, fundraising, dues collection or unapproved mass messaging.
-   Advertising pixels, unapproved third-party analytics or unapproved
    sharing of membership information.

------------------------------------------------------------------------

## 3. Organizational Model and Capacity

The hierarchy is:

**Central Secretariat → LGA → Ward → Polling Unit**

Initial geography:

-   2 Local Government Areas: Dutse and Kiyawa.
-   11 wards in each LGA, 22 wards total.
-   455 polling units in total.
-   Dutse: 267 polling units.
-   Kiyawa: 188 polling units.

### 3.1 Committee position baseline

The SRS baseline is:

  Level                       Units   Positions per unit   Total positions
  ------------------------- ------- -------------------- -----------------
  Central Secretariat             1                    2                 2
  LGA committees                  2                    3                 6
  Ward committees                22                    5               110
  Polling-unit committees       455                   15             6,825
  **Total**                                                      **6,943**

**Open sponsor decision OD-01:** Confirm whether each ward committee has
five or six total positions. The five-position baseline gives 6,943
total positions. The six-position alternative gives 6,965. Do not
hard-code either value; make the position configuration data-driven and
obtain sponsor approval before production setup.

Position capacity is not the same as unique registered member count. A
member may hold multiple appointments if policy permits.

------------------------------------------------------------------------

## 4. System Architecture

Use a decoupled React frontend and Laravel backend connected through a
versioned REST API.

``` text
Users
  |
  v
React + Vite Web Application
  |
  | HTTPS / JSON
  v
Laravel REST API (/api/v1)
  |
  +-- Authentication and session management
  +-- Role and organizational-scope authorization
  +-- Membership and review services
  +-- Committee and appointment services
  +-- ID card and QR verification services
  +-- Reporting and export services
  +-- Notifications and audit services
  |
  +--------------------+
  |                    |
  v                    v
MySQL Database     Private File Storage
  |
  v
Encrypted Backups / Recovery
```

### 4.1 Application boundaries

-   React handles presentation, navigation, client-side form feedback
    and user interaction.
-   Laravel is the authority for business rules, validation,
    authentication, authorization and data access.
-   MySQL stores relational application data.
-   Uploaded photographs and generated documents are kept in private
    storage, not publicly browsable directories.
-   Public QR verification is a deliberately limited endpoint, not
    access to the member-management API.
-   All protected requests must be authorized on the server. Hiding a
    menu item or route in React is not a security control.

### 4.2 Suggested hostnames

Use the final approved domain and DNS configuration. The following are
examples only:

  Service                   Suggested hostname
  ------------------------- ----------------------------
  Public website / portal   `www.<approved-domain>`
  React application         `app.<approved-domain>`
  Laravel API               `api.<approved-domain>`
  Public QR verification    `verify.<approved-domain>`

If the hosting arrangement uses a single domain, configure the frontend
and API paths securely without weakening the separation of public and
private resources.

------------------------------------------------------------------------

## 5. Backend Implementation

### 5.1 Laravel module structure

Organize backend code by business domain. Avoid placing all business
logic in controllers.

Recommended modules:

  -----------------------------------------------------------------------
  Module                              Responsibilities
  ----------------------------------- -----------------------------------
  Authentication                      Login, logout, invitation,
                                      recovery, MFA integration, session
                                      revocation

  User Administration                 System accounts, activation,
                                      suspension and offboarding

  Roles and Permissions               Role catalogue, permission grants
                                      and organizational scopes

  Organization and Locations          State, LGA, ward, polling unit and
                                      hierarchy validation

  Members                             Registration, profiles, status and
                                      member history

  Membership Reviews                  Review queues, duplicate cases,
                                      corrections and decisions

  Committees                          Position catalogue, position slots
                                      and capacity configuration

  Appointments                        Assignment, effective dates,
                                      approvals, conflicts and history

  ID Cards                            Templates, generation, issue,
                                      reissue, expiry and revocation

  QR Verification                     Opaque token creation, lookup,
                                      validity checks and minimal
                                      response

  Activities                          Meeting/activity records and
                                      approved attendance information

  Reports and Exports                 Scoped summaries, report generation
                                      and controlled downloads

  Notifications                       In-portal, email or SMS
                                      notifications after provider
                                      approval

  Audit                               Append-only security and business
                                      audit events

  Privacy Requests                    Locate, correct, restrict, export
                                      or erase records as policy and law
                                      permit

  Settings                            Approved branding, templates,
                                      workflow and retention
                                      configuration
  -----------------------------------------------------------------------

### 5.2 Service-layer pattern

Controllers should remain thin. Put transactional business operations
into services or action classes.

Example:

``` text
MemberController
  ├── MemberService
  ├── RegistrationService
  ├── DuplicateDetectionService
  ├── MembershipStatusService
  └── MemberPolicy
```

Use database transactions for operations that must succeed or fail
together, including:

-   Member approval and status history creation.
-   Appointment approval and previous appointment closure.
-   Card issue and verification-token creation.
-   Card replacement and previous-token invalidation.
-   Role grant and corresponding audit event.
-   Export authorization and export-job creation.

### 5.3 Backend implementation rules

-   Use Laravel migrations for all schema changes.
-   Use Form Requests for request validation.
-   Use Policies and Gates for authorization.
-   Use Eloquent relationships and explicit query scopes.
-   Use transactions for multi-record operations.
-   Use pagination for list endpoints.
-   Use consistent JSON response and error formats.
-   Avoid mass assignment of protected fields.
-   Use explicit serializers/resources so sensitive fields are not
    returned by default.
-   Use database constraints as a second line of protection.
-   Keep secrets outside source control and outside publicly accessible
    directories.
-   Do not use production personal data in development or test
    environments.

------------------------------------------------------------------------

## 6. Frontend Implementation

### 6.1 Design direction

Create a professional, accessible administrative interface. The selected
UI color direction is:

-   Orange.
-   Blue.
-   Green.

Use the supplied official brand assets and approved color values when
provided. Until exact color values and usage rules are supplied, use
these colors as the design direction only. Do not invent or redraw
official APC or ANTO logos.

Recommended visual treatment:

-   Clear white or light-neutral page backgrounds.
-   Orange, blue and green used consistently for emphasis and interface
    states.
-   Strong, readable typography.
-   High-contrast tables and form labels.
-   Consistent spacing and reusable components.
-   Responsive layouts for desktop, tablet and mobile.
-   Accessible focus states, keyboard navigation and form errors.
-   Avoid excessive gradients, decorative effects and clutter.

The core registration and administrative workflows must work at a
viewport width of 360px and target WCAG 2.2 AA.

### 6.2 Frontend pages

  -----------------------------------------------------------------------
  Area                                Pages
  ----------------------------------- -----------------------------------
  Authentication                      Login, invitation acceptance,
                                      recovery and MFA

  Dashboard                           Scoped overview, queues, counts and
                                      activity

  Members                             Member list, registration, profile,
                                      edit and history

  Reviews                             Pending reviews, duplicate cases,
                                      correction and decisions

  Committees                          Organizational hierarchy, position
                                      catalogue and capacity

  Appointments                        Appointment list, assignment,
                                      approval and history

  Locations                           LGA, ward and polling-unit master
                                      data

  ID Cards                            Card preview, individual
                                      generation, authorized bulk
                                      generation and card history

  Verification                        QR verification result and public
                                      verification page

  Activities                          Activity list, creation and details

  Reports                             Filters, summaries, tables and
                                      authorized exports

  Users and Roles                     User accounts, role grants and
                                      scope management

  Audit                               Authorized audit-event search

  Privacy                             Privacy request handling

  Settings                            Approved brand assets, templates,
                                      workflow and configuration
  -----------------------------------------------------------------------

### 6.3 Suggested React project structure

``` text
anto-connect-frontend/
├── public/
├── src/
│   ├── assets/
│   ├── components/
│   │   ├── common/
│   │   ├── forms/
│   │   ├── tables/
│   │   ├── dashboard/
│   │   ├── cards/
│   │   └── layout/
│   ├── layouts/
│   ├── pages/
│   │   ├── auth/
│   │   ├── dashboard/
│   │   ├── members/
│   │   ├── reviews/
│   │   ├── committees/
│   │   ├── appointments/
│   │   ├── locations/
│   │   ├── cards/
│   │   ├── verification/
│   │   ├── activities/
│   │   ├── reports/
│   │   ├── administration/
│   │   └── settings/
│   ├── hooks/
│   ├── services/
│   ├── store/
│   ├── routes/
│   ├── utils/
│   ├── types/
│   ├── App.jsx
│   └── main.jsx
├── .env.example
├── package.json
└── vite.config.js
```

### 6.4 Frontend security rules

-   Prefer secure, HTTP-only, SameSite cookies for session
    authentication.
-   Do not store long-lived authentication credentials in local storage.
-   Configure CSRF protection for cookie-authenticated state-changing
    requests.
-   Use route guards for user experience only; backend authorization
    remains mandatory.
-   Do not expose secrets in Vite environment variables.
-   Do not return sensitive member fields to screens that do not need
    them.
-   Avoid logging sensitive form values or API payloads in browser
    consoles.
-   Use a centralized API client with consistent error handling.

------------------------------------------------------------------------

## 7. Database Design

Use MySQL with foreign keys, suitable indexes, unique constraints where
approved, migrations and controlled deletion/retention workflows.

### 7.1 Proposed logical table groups

#### Organization and location

-   `states`
-   `local_governments`
-   `wards`
-   `polling_units`
-   `location_units` or equivalent normalized hierarchy model
-   `committee_positions`
-   `committee_position_slots`

Choose either a normalized set of location tables or a well-designed
common location-unit model. Document the choice in the ERD and enforce
parent-child relationships.

#### Membership

-   `members`
-   `member_identifiers`
-   `member_contacts`
-   `membership_status_histories`
-   `membership_reviews`
-   `duplicate_review_cases`

#### Accounts and access control

-   `users`
-   `roles`
-   `permissions`
-   `role_permissions`
-   `user_role_grants`
-   `organizational_scopes`

#### Appointments

-   `appointments`
-   `appointment_histories`
-   `appointment_decisions`

#### Cards and verification

-   `member_cards`
-   `card_templates`
-   `card_verification_tokens`
-   `card_events`

#### Activities, operations and governance

-   `activities`
-   `activity_participants`, only where participant-level data is
    necessary
-   `notifications`
-   `audit_events`
-   `privacy_requests`
-   `system_settings`
-   `master_data_imports`

### 7.2 Data model principles

-   Keep `users` separate from `members`.
-   One member can have multiple appointment records.
-   Position slots and user accounts are separate entities.
-   Use opaque, non-sequential public Member IDs.
-   Do not derive Member IDs from NIN, VIN or date of birth.
-   Use foreign keys and indexes for organizational scope and common
    queries.
-   Preserve status and appointment history.
-   Apply soft deletion only where appropriate; implement a separate
    retention and purge process.
-   Encrypt backups and sensitive columns.
-   Store cryptographic keys outside the database.
-   Do not make an identifier unique unless the issuer and scope of that
    identifier have been confirmed.

### 7.3 Sensitive identifiers

The SRS defines NIN collection as disabled until privacy/legal review
approves the purpose, lawful basis, notice, retention and DPIA.

If later approved:

-   Use TLS in transit and field-level encryption at rest.
-   Use keyed HMAC-SHA-256 for duplicate matching, with the key held in
    a managed secret store or equivalent protected environment.
-   Store key version information to support rotation.
-   Restrict access to designated roles.
-   Mask values in authorized interfaces.
-   Never include raw NIN in logs, analytics, URLs, cards, QR payloads,
    email or ordinary exports.
-   Do not use plain unsalted hashes for identifier matching.

VIN, date of birth, address and photographs must also remain optional or
disabled until their purposes and safeguards are approved.

------------------------------------------------------------------------

## 8. Authentication, Roles and Organizational Authorization

### 8.1 Roles from the SRS

Implement the following role catalogue:

1.  Central Coordinator.
2.  Central Secretary.
3.  LGA Coordinator.
4.  LGA Assistant.
5.  LGA Secretary.
6.  Ward Coordinator.
7.  Ward Secretary.
8.  PU Coordinator.
9.  Other Committee Members.
10. Registrar.
11. Verifier.
12. System Administrator.

The role catalogue must be configurable through controlled
administration, but the initial role definitions and permissions require
sponsor approval.

### 8.2 Role and scope model

A role grant must associate:

-   User.
-   Role.
-   Scope type.
-   Scope ID.
-   Validity period.
-   Grantor.
-   Reason.

Membership in a committee must not automatically create a system account
or grant system permissions.

### 8.3 Required authorization controls

-   Deny by default.
-   Enforce authorization server-side on every protected request, search
    and export.
-   Scope data to assigned organizational units.
-   Prevent self-elevation.
-   Prevent self-approval of role elevation.
-   Prevent registrars from approving their own records.
-   Prevent appointment submitters from approving their own
    appointments.
-   Support emergency break-glass access with reason, expiry,
    notification and audit.
-   Log privileged actions and sensitive access.

Create automated tests proving that a user cannot access another unit's
data by changing an identifier in a URL or API request.

------------------------------------------------------------------------

## 9. Membership Registration and Review

### 9.1 Registration workflow

1.  Registrar signs in.
2.  Registrar selects an authorized location.
3.  System loads controlled location options.
4.  Registrar enters the approved minimum fields.
5.  Backend validates field values and location relationships.
6.  System checks configured duplicate signals.
7.  Potential duplicates enter a restricted review queue.
8.  Reviewer makes a human decision and records a reason.
9.  Record is approved, rejected or returned for correction.
10. Approval activates membership according to the approved policy.
11. Eligible members can proceed to appointment and card workflows.

### 9.2 Membership states

Implement the states defined by the SRS:

-   Draft.
-   Submitted.
-   Needs Correction.
-   Active.
-   Suspended.
-   Expired.
-   Withdrawn/Archived.
-   Rejected.

Store status history, reasons, actor and timestamps. Do not silently
overwrite a prior decision.

### 9.3 Duplicate handling

-   Support exact and possible-match workflows using only approved
    signals.
-   Mask identifiers in review interfaces.
-   Restrict duplicate cases to authorized reviewers.
-   Require a human decision.
-   Never automatically merge or reject records based on a match signal.
-   Record the reviewer, decision, reason and timestamps.

------------------------------------------------------------------------

## 10. Committee and Appointment Management

### 10.1 Committee configuration

Build a configurable position catalogue tied to organizational units.

The application must support the SRS baseline:

-   Central Secretariat: 2 positions.
-   LGA committees: 3 positions per LGA.
-   Ward committees: 5 or 6 positions, pending sponsor decision.
-   Polling-unit committees: 15 positions per polling unit.

Do not hard-code committee totals in dashboard components. Calculate
capacity from approved position and slot configuration.

### 10.2 Appointment workflow

1.  Authorized user selects an organizational unit.
2.  User selects an approved position slot.
3.  User selects an approved member or submits a registration.
4.  System checks active appointments and configured conflicts.
5.  System warns about conflicts.
6.  Appointment is submitted for review.
7.  Authorized reviewer approves, rejects or returns it.
8.  Effective dates, approver and reason are stored.
9.  Previous assignments are closed rather than overwritten.

Allow multiple appointments only according to sponsor-approved policy.

Report position counts separately from unique member counts.

------------------------------------------------------------------------

## 11. ID Card Generation and QR Verification

This is a core ANTO Connect feature. The system must generate an
individual membership ID card for each eligible, approved member. Card
generation must not be limited to manual design or external editing.

### 11.1 Card eligibility

-   A card can only be generated for an approved member whose membership
    status is eligible under sponsor-approved rules.
-   The system must check eligibility on the backend before issuing a
    card.
-   Every card issue must be recorded.
-   Reissue must preserve the prior card history and invalidate the
    prior verification token.
-   Expired, revoked, replaced or otherwise invalid cards must fail
    verification.

### 11.2 Physical card specification

Use the SRS physical format:

-   ISO/IEC 7810 ID-1 / CR80.
-   85.60 mm × 53.98 mm.
-   Print-ready PDF.
-   Bleed and safe margins where required by the printing vendor.

### 11.3 Front of card

The front design must include:

-   Approved APC logo/artwork.
-   Approved ANTO image/logo/artwork.
-   Organization/product identification.
-   Member photograph, where approved.
-   Member full name.
-   Unique Member ID.
-   Committee position.
-   LGA.
-   Ward.
-   Polling-unit code/name where approved.
-   Issue date.
-   Optional expiry date, subject to approved policy.

Use the actual approved image assets supplied by the project owner. Do
not recreate, approximate, distort or substitute official logos.

### 11.4 Back of card

The back must include:

-   A unique QR code.
-   Clear instruction to scan for online verification.
-   Approved verification domain or support information.
-   The exact attribution text:

**Powered by Coding Technology of Coding Group PLC**

The QR code must not contain raw NIN, VIN, date of birth, address, party
membership ID, internal notes or database primary keys.

### 11.5 QR token design

-   Generate a cryptographically random opaque token with at least 128
    bits of entropy.
-   Put only the token in the HTTPS verification URL.
-   Store a hash of the token where feasible.
-   Rate-limit public verification.
-   Prevent token enumeration.
-   Return only the approved minimum information, such as validity,
    Member ID and display name/initials.
-   Return a generic invalid result for unknown, revoked or otherwise
    invalid tokens.
-   Do not add tracking pixels.

### 11.6 Card states and history

Support the SRS states:

-   Pending.
-   Active.
-   Expired.
-   Revoked.
-   Replaced.

Track:

-   Member.
-   Card number.
-   Token hash.
-   Template version.
-   Issue date.
-   Expiry date.
-   Status.
-   Revocation/replacement details.
-   Issuing actor.
-   Card event history.

### 11.7 Card management interface

Provide:

-   Individual card preview.
-   Individual PDF generation.
-   Authorized bulk PDF generation.
-   Card issue history.
-   Reissue action.
-   Revocation action.
-   Expiry handling.
-   Verification status.
-   Search by permitted member/card references.
-   Permission-controlled downloads.

Bulk generation and exports must be scoped, authorized and audited. Use
background processing if the hosting environment supports it reliably.
If not, implement controlled batches with bounded processing and retry
handling.

------------------------------------------------------------------------

## 12. Dashboard, Reporting and Exports

### 12.1 Dashboard

Provide scoped dashboard information, including:

-   Member counts by approved status.
-   Counts by organizational unit.
-   Appointment and position counts.
-   Pending review queues.
-   Card issuance and status counts.
-   Activity summaries.
-   Recent authorized administrative events.

Do not expose sensitive personal attributes in aggregate dashboards.

### 12.2 Reports

Support authorized reports by:

-   Location.
-   Membership status.
-   Committee role and appointment.
-   Card status.
-   Approved period/date filters.

Reports must show generation time and selected filters.

### 12.3 Exports

-   Require explicit export permission.
-   Confirm the purpose where required.
-   Apply the user's organizational scope.
-   Include only necessary columns.
-   Log requester, time, filters, purpose, outcome and file reference.
-   Do not provide bulk NIN, VIN, DOB or address by default.
-   Protect generated files using private storage and short-lived
    authorized download links where supported.

------------------------------------------------------------------------

## 13. Activity Records and Notifications

### 13.1 Activity records

Support:

-   Activity or meeting title.
-   Date.
-   Location.
-   Summary/notes.
-   Creator.
-   Participants or aggregate attendance, only where necessary and
    approved.

Do not create opinion or behavior profiles.

### 13.2 Notifications

The SRS allows in-portal, email and SMS notifications for:

-   Invitations.
-   Correction requests.
-   Approvals.
-   Card events.
-   Security events.

Select providers only after security and processor review. Never include
NIN or full date of birth in notification messages.

------------------------------------------------------------------------

## 14. Audit, Privacy and Governance

### 14.1 Audit events

Create append-only audit records for:

-   Authentication events.
-   Sensitive data access.
-   Member creation and changes.
-   Membership decisions.
-   Appointment decisions.
-   Role grants and revocations.
-   Exports.
-   Card generation, revocation and replacement.
-   Administrative changes.
-   Break-glass access.

Each event should record actor, action, entity, scope, timestamp,
request ID, reason and outcome where applicable.

Protect audit data against unauthorized modification and deletion. Do
not log secrets or raw sensitive identifiers.

### 14.2 Privacy requirements

Before production collection, AGCN must establish:

-   Controller and processor responsibilities.
-   Purpose and lawful basis.
-   Privacy notice.
-   Data categories and recipients.
-   Retention and deletion schedule.
-   Rights-request process.
-   Security and incident responsibilities.
-   Processor/vendor terms.
-   DPIA and legal/privacy review where required.

The SRS identifies the Nigeria Data Protection Act 2023 and NDPC
guidance as relevant sources. This implementation plan is technical
guidance, not legal advice.

### 14.3 Privacy request workflow

Authorized privacy staff should be able to locate, export, correct,
restrict or erase records as policy and law permit. Log the request,
handler, decision, resolution and timestamps.

------------------------------------------------------------------------

## 15. WhoGoHost Hosting and Deployment

### 15.1 Hosting approach

WhoGoHost is the selected hosting provider. The actual package must be
assessed before committing to the final deployment design.

The SRS expects background jobs, PDF generation, private file storage,
managed secrets or equivalent protection, secure backups, monitoring and
tested recovery.

A basic shared-hosting package may not support all of these
requirements. Prefer a WhoGoHost VPS or managed environment if it
provides the required capabilities and capacity. If shared hosting is
selected, document all limitations and implement a compatible processing
design.

### 15.2 Pre-purchase and pre-deployment verification

Confirm all of the following with the exact package/provider:

-   Supported PHP version compatible with the selected Laravel release.
-   Supported MySQL version.
-   SSH access.
-   Composer support.
-   PHP CLI access.
-   Required PHP extensions.
-   Document-root configuration for Laravel.
-   URL rewriting.
-   Cron availability and permitted frequency.
-   Background worker/process restrictions.
-   Storage permissions.
-   Private storage outside the public web root.
-   SSL support.
-   Staging environment.
-   Git deployment support, if required.
-   CPU, RAM, disk and database connection limits.
-   Backup availability, frequency and retention.
-   Restore procedure and support responsibilities.

Do not assume that shared hosting permits a permanently running Laravel
queue worker. If long-running workers are unavailable, choose a
supported VPS/managed arrangement or design bounded scheduled processing
with appropriate retry and monitoring.

### 15.3 Deployment layout

A conceptual deployment layout:

``` text
WhoGoHost Environment
├── React application build
│   └── Public web directory for frontend
│
├── Laravel application
│   ├── app/
│   ├── bootstrap/
│   ├── config/
│   ├── database/
│   ├── routes/
│   ├── storage/
│   └── vendor/
│
├── MySQL database
├── Private member-photo storage
├── Private generated-card/report storage
├── Scheduled tasks / supported job processing
└── Encrypted backup destination
```

The Laravel application source, `.env`, private uploads, database
backups and generated private documents must not be directly exposed
through the public web root.

### 15.4 Environments

Maintain separate:

-   Local development.
-   Staging/testing.
-   Production.

Use synthetic data in development and staging. Production secrets and
data must never be copied into ordinary test environments.

### 15.5 CI/CD

Use GitHub for source control and a controlled deployment workflow.

Suggested branches:

-   `main`: production releases.
-   `develop`: integration.
-   `feature/*`: individual modules.
-   `hotfix/*`: urgent production fixes.

Deployment pipeline:

1.  Run code-quality checks.
2.  Run backend automated tests.
3.  Run frontend tests and build.
4.  Review dependency/security findings.
5.  Deploy to staging.
6.  Run smoke and acceptance tests.
7.  Obtain release approval.
8.  Back up production before risky schema changes.
9.  Deploy approved release.
10. Run migrations safely.
11. Verify health checks.
12. Keep a rollback plan.

Never commit `.env`, credentials, API secrets, encryption keys or
production data.

------------------------------------------------------------------------

## 16. Non-Functional Requirements

The following targets come from the SRS and should be retained as
acceptance targets:

  -----------------------------------------------------------------------
  ID                      Requirement             Target
  ----------------------- ----------------------- -----------------------
  NFR-01                  Performance             p95 ordinary reads ≤ 2
                                                  seconds; standard saves
                                                  ≤ 3 seconds under
                                                  agreed pilot load

  NFR-02                  Scale                   50,000 members and 100
                                                  concurrent users
                                                  without redesign

  NFR-03                  Availability            99.5% monthly,
                                                  excluding announced
                                                  maintenance and subject
                                                  to hosting contract

  NFR-04                  Mobile                  Core flows usable at
                                                  360px; save/resume
                                                  drafts; clear errors

  NFR-05                  Accessibility           WCAG 2.2 AA target for
                                                  core flows

  NFR-06                  Security                No open critical/high
                                                  finding at launch;
                                                  independent pre-launch
                                                  review

  NFR-07                  Recovery                Sponsor-approved
                                                  RPO/RTO; SRS proposal
                                                  is RPO ≤ 24 hours and
                                                  RTO ≤ 8 hours

  NFR-08                  Maintainability         Setup guide, data
                                                  dictionary, migrations,
                                                  API schema, runbook and
                                                  automated regression
                                                  suite

  NFR-09                  Localization            English initially; UTC
                                                  storage and
                                                  Africa/Lagos display

  NFR-10                  Audit                   Approvals, role grants,
                                                  exports, sensitive
                                                  reads and card changes
                                                  attributable and
                                                  searchable by
                                                  authorized auditors
  -----------------------------------------------------------------------

Do not claim these targets are achieved until they have been tested in
the selected hosting environment.

------------------------------------------------------------------------

## 17. Development Phases and Deliverables

Follow the SRS delivery phases.

### Phase 0 --- Decisions and preparation

**Scope**

-   Resolve OD-01 to OD-08.
-   Identify privacy owner and lawful basis.
-   Complete required privacy assessment and data inventory.
-   Obtain authoritative location master data.
-   Obtain approved APC and ANTO logo/image assets and usage permission.
-   Confirm official colors, wording and card design approval.
-   Confirm hosting package, domain and operational owners.

**Deliverables**

-   Approved decision log.
-   Data inventory and privacy/governance plan.
-   Approved location master.
-   Approved brand assets.
-   Hosting capability assessment.
-   UI/UX design and implementation backlog.

### Phase 1 --- Foundation

**Scope**

-   Laravel and React project setup.
-   MySQL schema and migrations.
-   Authentication and account lifecycle.
-   Role and organizational-scope grants.
-   Location hierarchy.
-   Master-data import.
-   Audit framework.
-   Responsive application shell.
-   Staging deployment.

**Exit criteria**

-   Role isolation demonstrated.
-   Location parent-child validation demonstrated.
-   Privileged authentication and audit controls tested.
-   Staging environment operational.

### Phase 2 --- Membership

**Scope**

-   Registration.
-   Member profiles.
-   Duplicate signals and restricted review.
-   Correction workflow.
-   Approval and rejection.
-   Membership status history.
-   Privacy-gated fields.

**Exit criteria**

-   End-to-end membership flow works.
-   No self-approval.
-   Sensitive fields remain gated.
-   Duplicate signals do not automatically merge or reject records.

### Phase 3 --- Appointments and reporting

**Scope**

-   Position slots and configuration.
-   Appointment workflow.
-   Effective dates and history.
-   Conflict warnings.
-   Scoped dashboards.
-   Reports and exports.

**Exit criteria**

-   Position count and unique member count are distinct.
-   Appointment history is retained.
-   Exports are scoped, permission-gated and logged.

### Phase 4 --- Cards and QR

**Scope**

-   Approved card templates.
-   Individual card PDF generation.
-   Authorized bulk generation.
-   Secure QR tokens.
-   Public verification.
-   Expiry, revocation and replacement.

**Exit criteria**

-   CR80 proof approved.
-   Required APC and ANTO artwork included.
-   Required Coding Technology attribution included.
-   QR response is minimal.
-   Revoked/expired/replaced card tokens fail verification.
-   Card replacement preserves history.

### Phase 5 --- Pilot and launch

**Scope**

-   Synthetic-data pilot.
-   Security and accessibility testing.
-   Performance/load testing.
-   Backup and recovery testing.
-   User training.
-   Operational runbooks.
-   Privacy and operational sign-off.

**Exit criteria**

-   No open critical/high security issue.
-   Restore tested.
-   Privacy and operational sign-off obtained.
-   Core acceptance tests passed.

------------------------------------------------------------------------

## 18. Testing and Acceptance Checklist

Convert the SRS acceptance criteria into automated tests and documented
manual checks.

### Access control

-   [ ] PU registrar cannot access another PU by changing URL/API
    identifiers.
-   [ ] Ward user cannot view another ward's records.
-   [ ] LGA user cannot access another LGA outside their scope.
-   [ ] User cannot elevate their own privileges.
-   [ ] Registrar cannot approve their own member record.
-   [ ] Appointment submitter cannot approve their own appointment.
-   [ ] Unauthorized exports are denied and audited.

### Membership and duplicate review

-   [ ] Required approved fields validate correctly.
-   [ ] Invalid location parent-child relationships are rejected.
-   [ ] Duplicate signal creates restricted review.
-   [ ] No automatic merge or rejection occurs.
-   [ ] Status changes retain history and reasons.
-   [ ] NIN remains unavailable until privacy approval.

### Appointments and capacity

-   [ ] Position slots are configured from approved master data.
-   [ ] Position count is distinct from unique member count.
-   [ ] Multiple appointments follow approved policy.
-   [ ] Previous appointments are closed rather than overwritten.
-   [ ] Five- or six-person ward configuration calculates totals
    correctly after sponsor decision.

### ID cards and verification

-   [ ] Only eligible approved members can receive cards.
-   [ ] Each eligible member can receive an individual card.
-   [ ] Card front and back match the approved template.
-   [ ] Card uses CR80 dimensions.
-   [ ] APC and ANTO artwork is the approved supplied artwork.
-   [ ] Back displays a QR code for online verification.
-   [ ] Back displays "Powered by Coding Technology of Coding Group
    PLC".
-   [ ] QR payload contains no sensitive identifiers.
-   [ ] Unknown, altered, expired and revoked tokens fail safely.
-   [ ] Reissue invalidates the previous token.
-   [ ] Card issue and replacement history is retained.
-   [ ] Bulk generation is permission-gated, scoped and audited.

### Performance, recovery and usability

-   [ ] Core workflows work at 360px.
-   [ ] Core flows support keyboard-only navigation.
-   [ ] Accessibility checks are completed.
-   [ ] Agreed load test covers 50,000 members and 100 concurrent users.
-   [ ] Performance targets are measured and documented.
-   [ ] Encrypted backup restores within approved RPO/RTO.
-   [ ] Production monitoring and incident escalation are operational.

------------------------------------------------------------------------

## 19. Project Deliverables

Coding Technology should deliver the following:

  -----------------------------------------------------------------------
  Deliverable                         Description
  ----------------------------------- -----------------------------------
  Source code                         Separate frontend and backend
                                      repositories

  Database ERD                        Approved entity relationships

  Database migrations                 Version-controlled schema changes

  Data dictionary                     Field definitions, sensitivity and
                                      validation

  API documentation                   Versioned OpenAPI specification

  UI/UX design                        Approved screens, components and
                                      responsive states

  Membership module                   Registration and review workflows

  Committee module                    Positions and appointments

  ID card module                      Individual/bulk card generation and
                                      lifecycle

  Verification module                 QR verification service

  Reporting module                    Scoped reports and exports

  Security documentation              Roles, scopes, encryption and audit
                                      controls

  Test documentation                  Automated tests and acceptance
                                      evidence

  Deployment guide                    WhoGoHost setup and release
                                      procedure

  Operations runbook                  Backups, restore, incidents and
                                      account administration

  User documentation                  Role-specific operating
                                      instructions

  Handover                            Source, credentials transfer
                                      procedure, documentation and
                                      training
  -----------------------------------------------------------------------

------------------------------------------------------------------------

## 20. Open Sponsor Decisions

These decisions are listed in the original SRS and must not be silently
assumed by the development team.

  -----------------------------------------------------------------------
  ID                      Open decision           Required action
  ----------------------- ----------------------- -----------------------
  OD-01                   Ward committee: five or Obtain sponsor sign-off
                          six total positions?    

  OD-02                   Meaning and purpose of  Confirm whether it is
                          VIN                     required and approved

  OD-03                   Is NIN necessary and    Privacy/legal review
                          approved?               and DPIA before
                                                  enabling

  OD-04                   Who approves membership Approve the
                          and appointments?       decision/approval
                                                  matrix

  OD-05                   Active status and card  Approve configurable
                          expiry                  status and validity
                                                  rules

  OD-06                   Logo and brand approval Supply approved APC and
                                                  ANTO artwork, colors
                                                  and usage permission

  OD-07                   Authoritative           Supply approved
                          polling-unit codes      location master and
                                                  provenance

  OD-08                   Hosting, contracts,     Document owners and
                          retention and support   operational
                                                  arrangements
  -----------------------------------------------------------------------

### Additional implementation confirmations

Before production, also confirm:

-   Final domain and DNS ownership.
-   Exact WhoGoHost package and resource limits.
-   Final PHP and MySQL versions supported by the package.
-   Whether SSH, Composer, CLI, cron and job processing are available.
-   Approved email/SMS provider, if any.
-   Approved card validity and replacement policy.
-   Card support contact/domain.
-   Approved photo collection purpose and retention.
-   Data controller, processor, privacy contact and incident lead.

------------------------------------------------------------------------

## 21. Implementation Rules for the Development Agent

The development agent and engineering team must follow these rules:

1.  Treat the supplied ANTO Connect SRS v1.0 as the source of truth for
    product requirements.
2.  Treat this plan as the selected PHP, React, MySQL and WhoGoHost
    implementation direction.
3.  Do not remove or weaken any SRS security, privacy, audit or
    acceptance requirement.
4.  Do not silently resolve open sponsor decisions.
5.  Do not invent official logos, brand assets, member data, location
    codes or approval rules.
6.  Use synthetic data in development and testing.
7.  Build and test backend authorization before relying on frontend
    route protection.
8.  Keep users, members, committee positions and appointments as
    separate concepts.
9.  Make card generation a real system capability, not a manual design
    task.
10. Keep the QR verification endpoint minimal and independently tested.
11. Never expose sensitive identifiers in cards, QR codes, ordinary logs
    or unapproved exports.
12. Do not commit secrets, production data or encryption keys.
13. Document any proposed deviation and obtain approval before
    implementing it.
14. Deliver working, tested modules rather than placeholder screens
    presented as completed functionality.
15. Maintain setup instructions, migrations, API documentation, tests
    and deployment instructions as the application evolves.

### Required development sequence

``` text
Sponsor decisions and assets
        |
        v
Technical design and ERD
        |
        v
Repository and hosting foundation
        |
        v
Authentication, roles and scopes
        |
        v
Location hierarchy and master data
        |
        v
Membership and review
        |
        v
Committee appointments
        |
        v
Dashboard, reports and exports
        |
        v
ID cards and QR verification
        |
        v
Security, performance and recovery tests
        |
        v
Pilot, training and production approval
```

------------------------------------------------------------------------

## 22. Source Specification and References

This implementation plan is based primarily on:

**ANTO Connect --- Software Requirements Specification, Version 1.0,
prepared 1 December 2026.**

Relevant SRS sections:

-   Sections 1--2: Product overview, scope and organizational capacity.
-   Section 3: Open decisions and assumptions.
-   Section 4: Users, roles and access.
-   Section 5: Functional requirements FR-01 to FR-22.
-   Section 6: Registration data and validation.
-   Section 7: Data model.
-   Section 8: Core workflows.
-   Section 9: ID card and QR verification.
-   Section 10: Privacy, security and governance.
-   Section 11: Technical architecture.
-   Section 12: Non-functional requirements.
-   Section 13: API and integration outline.
-   Section 14: Delivery phases and acceptance criteria.
-   Section 15: Operational readiness.

The original SRS remains authoritative where this plan does not
explicitly define an implementation detail. Where this plan recommends a
framework, library or deployment arrangement, treat it as an engineering
recommendation subject to compatibility and sponsor approval.

------------------------------------------------------------------------

## Final Implementation Direction

Build ANTO Connect as a secure, responsive, API-driven membership and
administration platform using **PHP/Laravel, React, MySQL and
WhoGoHost**.

Prioritize the organizational hierarchy, database integrity, server-side
authorization, membership lifecycle and auditability before building the
more visible dashboard and card interfaces.

The finished product must support individual ID card generation for
every eligible approved member, secure online QR verification,
controlled card lifecycle management and the required "Powered by Coding
Technology of Coding Group PLC" attribution.

**End of implementation plan.**
