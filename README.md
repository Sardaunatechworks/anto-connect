# ANTO Connect — Membership & Administration Portal

Controlled membership, committee structure, human duplicate review, ISO/IEC 7810 ID-1 (CR80) card issuance, online QR verification, and governance platform for the **ANTO Grassroots Coordination Network (AGCN)** across **Dutse (267 PUs)** and **Kiyawa (188 PUs)** Local Government Areas in **Jigawa State**.

**Engineered by:** Coding Technology of Coding Group PLC

---

## Repository Structure

- `backend/` — **PHP / Laravel REST API (`/api/v1`)** with Sanctum authentication, 12-role hierarchical `ScopeGuard`, AES-256 field encryption, keyed HMAC-SHA-256 duplicate-signal engine, Dompdf + SVG QR CR80 dual-sided PDF generator, and tamper-evident hash-chained `audit_events`.
- `frontend/` — **React 19 + TypeScript + Vite + Tailwind CSS v4** responsive administrative & public QR verification web application (`360px` mobile-first field workflows, WCAG 2.2 AA contrast & keyboard focus).
- `tools/extract_pu_master.py` — Deterministic DOCX master data parser producing `data/master/jigawa_agcn_locations_v1.json` and `.csv` with SHA-256 provenance.
- `docs/` — OpenAPI 3.1 specification (`docs/openapi/v1.yaml`), ERD & Data Dictionary (`docs/erd-and-data-dictionary.md`), and WhoGoHost Deployment & Operations Runbook (`docs/runbooks/whogohost-deployment-and-operations.md`).

---

## Quick Start (Local Development & Automated Verification)

### 1. Regenerate Authoritative Jigawa Location Master (2 LGAs, 22 Wards, 455 PUs)
```bash
python3 tools/extract_pu_master.py
```

### 2. Backend Setup & Acceptance Suite
```bash
cd backend
php artisan migrate:fresh --seed
php vendor/bin/phpunit --filter=AgcnAcceptanceSuiteTest
php artisan serve --port=8000
```

*Non-production synthetic pilot accounts seeded by `DatabaseSeeder` (never seeded when `APP_ENV=production`):*
- **Central Coordinator:** `coordinator@agcn-pilot.test` / `AgcnPilot#2026!`
- **PU 17-06-01-001 Registrar:** `registrar.abaya001@agcn-pilot.test` / `AgcnPilot#2026!`

### 3. Frontend Setup, Build & Tests
```bash
cd frontend
npm run dev     # Starts Vite on http://localhost:5173 proxying /api -> :8000
npm run build   # TypeScript strict check + production bundle
npm test        # Runs Vitest + React Testing Library suite
```

---

## Production Deployment: Vercel (Frontend) + WhoGoHost (Backend)

### A. Frontend on Vercel
1. Import `https://github.com/Sardaunatechworks/anto-connect.git` into **Vercel**.
2. Either keep Root Directory at `.` (uses root `vercel.json`) or set Root Directory to `frontend` (uses `frontend/vercel.json` with SPA rewrite rules and security headers).
3. Add Environment Variable in Vercel Project Settings:
   - `VITE_API_BASE_URL=https://api.<your-whogohost-domain>/api/v1`

### B. Backend on WhoGoHost
1. Deploy `backend/` (plus `data/master/` for initial location seeding) **outside** `public_html` (e.g., `/home/<acct>/anto-connect/backend`) and point your `api.<domain>` subdomain document root strictly to `backend/public`.
2. Copy `backend/.env.example` to `backend/.env` and set:
   - `CORS_ALLOWED_ORIGINS=https://<your-vercel-domain>.vercel.app,https://app.<your-domain>`
   - `AGCN_VERIFY_BASE_URL=https://<your-vercel-domain>.vercel.app/verify`
   - MySQL 8 credentials, `APP_KEY`, and `AGCN_IDENTIFIER_HMAC_SECRET`.
3. Run migrations & master data seed:
   ```bash
   composer install --no-dev --optimize-autoloader
   php artisan migrate --force
   php artisan db:seed --class=AgcnMasterSeeder --force
   php artisan config:cache && php artisan route:cache
   ```

---

## Open Sponsor Decisions (`OD-01` – `OD-08`) Pre-Production Gate

All eight SRS open decisions are implemented as **data-driven settings** rather than hardcoded assumptions and require sponsor sign-off prior to live production launch:
- **OD-01:** Confirm **5** (`6,943` total positions) vs. **6** (`6,965` total positions) Ward Committee slots in *Governance &rarr; Settings*.
- **OD-02 / OD-03:** Confirm `VIN` necessity (`optional` default) and keep `NIN` disabled (`AGCN_FEATURE_NIN_COLLECTION=false`) until Nigerian privacy/legal review and DPIA sign-off.
- **OD-04 / OD-05:** Confirm final approval matrix and card validity duration (`AGCN_CARD_VALIDITY_MONTHS`).
- **OD-06:** Supply official approved **APC** and **ANTO (AGCN)** artwork/logos and hex tokens.
- **OD-07:** Supply official INEC Polling Unit names for the 3 unlisted Duru Ward units (`17-06-04-020`, `17-06-04-021`, `17-06-04-022`), currently quarantined as `unverified_placeholder`.
- **OD-08:** Confirm WhoGoHost production tier, domain/TLS, RPO/RTO, and named privacy/incident owners.
