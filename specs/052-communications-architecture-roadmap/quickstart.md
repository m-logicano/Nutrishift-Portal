# Quickstart & Operational Verification: Multi-Tenant Communications Platform

This guide verifies the hardened `specs/052` communications architecture: VPS `mail.nutri-shift.com` SMTP over TLS (`465`), fail-loud Vault resolution, Redis rate limiting, cryptographic webhooks, Cairo-anchored telemetry, and strict quality gates.

---

## 1. Environment Variables (Strict Fail-Loud Schema)

Configure `.env.local` (development) or `.env.production` (VPS):

```env
# Required MariaDB & Redis
DATABASE_URL="mysql://user:pass@127.0.0.1:3306/nutrishift"
REDIS_URL="redis://127.0.0.1:6379"

# 256-bit Master Key for AES-256-GCM Provider Vault (MUST be exactly 64 hex chars / 32 bytes)
COMMUNICATION_VAULT_KEY="<64-hex-characters>"

# Admin alert destination & required tenant defaults (NO silent fallback literals in code)
ADMIN_EMAIL="billing@nutri-shift.com"
DEFAULT_TENANT_ID="nutrishift"

# Primary Platform SMTP (mail.nutri-shift.com:465 SMTPS)
SMTP_HOST="mail.nutri-shift.com"
SMTP_PORT="465"
SMTP_SECURE="true"
SMTP_USER="no-reply@nutri-shift.com"
SMTP_PASS="<mailbox-password>"
SMTP_FROM_EMAIL="no-reply@nutri-shift.com"
SMTP_FROM_NAME="Nutrishift"

# Fail-Closed Inbound Webhook Secrets (when using env-scoped verification)
META_APP_SECRET="<meta-app-secret>"
META_WEBHOOK_VERIFY_TOKEN="<meta-verify-token>"
EVOLUTION_WEBHOOK_SECRET="<evolution-webhook-secret>"
TELEGRAM_BOT_SECRET_TOKEN="<telegram-secret-token>"
CHATWOOT_WEBHOOK_SECRET="<chatwoot-webhook-secret>"
```

*(Obsolete variables `EMAIL_PROVIDER`, `RESEND_API_KEY`, and typo `noreply@nutri-shift.com` in `EMAIL_FROM` are removed from `.env*` unless explicitly configuring a `resend` vault account via `RESEND_API_KEY` + `RESEND_FROM_EMAIL`.)*

---

## 2. Database Migrations & Seeders

Apply pending SQL migrations and seed metadata/provider accounts idempotently:

```bash
# Run migrations (including 024..028 and 032 for idempotency index & telegram links)
npx tsx scripts/run-migrations.ts

# Seed platform tenant + vault provider accounts + provider metadata catalog
npx tsx -e "import { seedPlatformDefaults } from './src/server/db/seed-platform-defaults'; import { seedProviderMetadata } from './src/server/db/seed-provider-metadata'; (async () => { console.log(await seedPlatformDefaults()); console.log(await seedProviderMetadata()); process.exit(0); })()"
```

---

## 3. VPS `mail.nutri-shift.com` TLS & Live SMTP Check

After deploying the VPS SNI certificate fix (`mail.nutri-shift.com` -> `/www/server/panel/vhost/cert/mail.nutri-shift.com/` + `sync-mail-sni-certs.sh` cron):

1. Verify SNI handshake returns `SAN: DNS:mail.nutri-shift.com`:
   ```bash
   openssl s_client -connect mail.nutri-shift.com:465 -servername mail.nutri-shift.com </dev/null 2>/dev/null \
     | openssl x509 -noout -subject -ext subjectAltName -dates
   ```
   Expected: `subject=CN = mail.nutri-shift.com` and `DNS:mail.nutri-shift.com`.

2. Verify `CustomSmtpAdapter.checkHealth()` against the live seeded SMTP account (`no-reply@nutri-shift.com`):
   - Trigger **اختبار الاتصال (Test Connection)** in `/admin/communications/providers` or execute `CustomSmtpAdapter.checkHealth` via script.
   - Expected: `{ isHealthy: true, message: 'SMTP connection verified' }` with no `ERR_TLS_CERT_ALTNAME_INVALID`.

---

## 4. Fail-Closed Security & Governance Smoke Checks

- **Webhook Verification**: Unsigned `POST /api/webhooks/communications/meta_whatsapp`, `twilio_sms`, `evolution_api`, `telegram_bot`, `chatwoot` requests must return HTTP `401`/`403` (or `503` if verifier secret is unconfigured).
- **Duplicate Inbound Suppression (`EC-003`)**: Replaying the same `provider_message_id` must return `200 { received: true, duplicate: true }` without creating a second `communication_messages` row.
- **Rate Limiter (`EC-002`)**: Exceeding `rate_limit_per_minute` throws error code `RATE_LIMIT_EXCEEDED`; stopping Redis causes dispatch to fail closed (`RATE_LIMITER_UNAVAILABLE`) rather than falling back to process memory.
- **Monthly Quota**: Setting `user_access_to_provider_accounts.monthly_limit = 5` blocks the 6th send in the same `Africa/Cairo` calendar month.

---

## 5. Verification Gate

```bash
pnpm lint && pnpm type-check && pnpm test && pnpm build
```
All four checks must pass with zero warnings/errors.
