# ANTO Connect — WhoGoHost Deployment & Operations Runbook

## 1. Pre-Deployment WhoGoHost Capability Checklist (`SRS §15`)
Confirm the following against the contracted WhoGoHost VPS / Managed / cPanel tier before production cutover:
- **PHP Runtime:** PHP `8.2+` (`8.3`/`8.4` recommended) with `pdo_mysql`, `mbstring`, `dom`, `xml`, `gd`, `bcmath`, `curl`, `openssl`, `zip`, `fileinfo`.
- **Database:** MySQL `8.0+` with `InnoDB` foreign-key enforcement and UTF8MB4 (`utf8mb4_unicode_ci`).
- **TLS & Webroot Isolation:** Enforce HTTPS (`TLS 1.2+`). Place the `backend/` directory **outside** `public_html` (e.g., `/home/<acct>/anto-connect-backend/`) and symlink or point the API vhost document root strictly to `backend/public`. Never place `.env`, `storage/app/private`, or backups inside `public_html`.

## 2. Production Deployment Procedure
1. **Database & Secrets Setup:**
   - Provision isolated MySQL database & least-privilege DB user.
   - Configure `.env` outside webroot with unique `APP_KEY`, `AGCN_IDENTIFIER_HMAC_SECRET` (held in secret manager / protected env), `APP_ENV=production`, `APP_DEBUG=false`, `SESSION_SECURE_COOKIE=true`.
2. **Backend Release:**
   ```bash
   composer install --no-dev --optimize-autoloader
   php artisan migrate --force
   php artisan db:seed --class=AgcnMasterSeeder --force
   php artisan config:cache && php artisan route:cache
   ```
3. **Background Jobs (VPS vs. Shared cPanel):**
   - **WhoGoHost VPS:** Run `php artisan queue:work --tries=3 --timeout=90` under `systemd` / `Supervisor`.
   - **Shared cPanel Fallback:** Add 1-minute Cron job:
     `* * * * * /usr/local/bin/php /home/<acct>/anto-connect-backend/artisan queue:work --stop-when-empty --max-time=50 >> /dev/null 2>&1`
4. **Frontend Release (Vercel):**
   - Connect `https://github.com/Sardaunatechworks/anto-connect.git` to **Vercel** (`vercel.json` and `frontend/vercel.json` enforce React Router SPA rewrites to `/index.html` and security headers).
   - Set `VITE_API_BASE_URL=https://api.<your-whogohost-domain>/api/v1` in Vercel Environment Variables.
   - Set `CORS_ALLOWED_ORIGINS` and `AGCN_VERIFY_BASE_URL` in WhoGoHost `backend/.env` to match the live Vercel frontend origin.

## 3. Backup, Recovery (`RPO <= 24h`, `RTO <= 8h`) & Restore Drill
- **Daily Encrypted Backup:** Dump MySQL (`mysqldump --single-transaction`) + `storage/app/private/`, encrypt archive with `gpg --symmetric --cipher-algo AES256` (or `openssl enc -aes-256-cbc -pbkdf2`), and ship off-host.
- **Quarterly Restore Rehearsal:** Restore encrypted archive into isolated staging DB, verify `AuditEvent` hash-chain continuity, test public QR verification, and record RTO duration.

## 4. Incident Response & NDPA 2023 Data-Subject Rights Runbook
1. **Incident Handling:** Detect &rarr; Revoke compromised sessions/tokens (`personal_access_tokens` / `card_verification_tokens`) &rarr; Preserve `audit_events` ledger &rarr; Assess personal-data impact with AGCN Privacy Contact &rarr; Execute statutory NDPC notification within 72 hours where required by Nigeria Data Protection Act 2023.
2. **Break-Glass Emergency Access (`FR-03`):** Requires dual-person invocation (`POST /api/v1/governance/break-glass`), auto-expires in `<= 240` minutes, displays red banner in UI, and logs high-priority security audit event.
3. **NDPA Rights Requests (`FR-22`):** Log via Governance &rarr; Privacy Requests (`locate`, `correct`, `export`, `restrict`, `erase`), verify requester identity out-of-band, complete within 30-day statutory SLA, and retain redacted audit proof without retaining erased personal attributes.
