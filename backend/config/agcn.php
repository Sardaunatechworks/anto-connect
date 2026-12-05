<?php

return [
    // OD-01: Baseline 5 positions per ward (= 6,943 total); 6 alternative (= 6,965 total).
    'ward_committee_slots' => (int) env('AGCN_WARD_COMMITTEE_SLOTS', 5),

    // OD-03: NIN collection toggle (encrypted at rest, keyed HMAC blind index; never in cards/QR/exports).
    'nin_collection_enabled' => (bool) env('AGCN_FEATURE_NIN_COLLECTION', true),

    // Keyed HMAC secret held outside database for privacy-preserving duplicate detection (SRS §6).
    'identifier_hmac_key_version' => env('AGCN_HMAC_KEY_VERSION', 'v1'),
    'identifier_hmac_secret' => env('AGCN_IDENTIFIER_HMAC_SECRET', 'dev-only-synthetic-hmac-key-change-in-prod-kms'),

    // Appointment conflict policy (FR-09)
    'allow_multiple_active_appointments' => (bool) env('AGCN_ALLOW_MULTIPLE_APPOINTMENTS', false),

    // Card & QR Verification settings (SRS §9)
    'card_validity_months' => (int) env('AGCN_CARD_VALIDITY_MONTHS', 24),
    'verification_base_url' => rtrim(env('AGCN_VERIFY_BASE_URL', 'https://verify.antoconnect.org/verify'), '/'),
    'card_attribution' => 'Powered by Coding Technology of Coding Group PLC',
];
