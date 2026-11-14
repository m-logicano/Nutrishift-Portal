# Implementation & Remediation Plan: Multi-Tenant Communications Platform

**Branch**: `main` | **Date**: 2026-11-11 | **Spec**: [spec.md](./spec.md)
**Input**: `/speckit-plan` remediation pass addressing `/speckit-analyze` findings (`C1`–`C6`, `G1`–`G4`, `I1`–`I2`, `A1`–`A2`, `D1`), VPS `mail.nutri-shift.com` TLS diagnosis, and `AGENTS.md` strict compliance (zero fallbacks, zero backward-compatibility shims, zero hardcoded values).

> [!IMPORTANT]
> **Pending Confirmation Before `/speckit-implement` (Breaking & Spec-Level Changes)**:
> 1. Amending [spec.md](./spec.md) to **remove `FR-010` (cross-channel fallback escalation)** and delete `ESCALATION_POLICIES` / `allowFallback` / `fallback-matrix.test.ts`.
> 2. Enforcing **explicit `tenantId`** across notifications, webhooks, and admin pages (purging `'clinic_default'` and silent `'nutrishift'` fallbacks; unresolved webhooks fail with `422` instead of landing in a default clinic).
> 3. Pruning **unimplemented provider adapters** (`sendgrid`, `unifonic`, `infobip`, `fcm`) from `PROVIDER_TYPES` / `seed-provider-metadata.ts` so nothing hits stub `genericHttpAdapter`, and adding mandatory secret authentication on **Chatwoot** webhooks.
> 4. Applying the **Postfix/Dovecot SNI cert + renewal hook** on VPS `83.171.249.94` and structured `SMTP_*` env config for `mail.nutri-shift.com:465` (`no-reply@nutri-shift.com`).

---

## Summary

Harden and complete the Multi-Tenant Communications Platform across infrastructure, domain contracts, security, admin UI, and environment/database seeding:
1. **VPS Mail Infrastructure (`83.171.249.94`)**: Fix `mail.nutri-shift.com` Postfix/Dovecot SNI TLS mismatch by routing `mail.nutri-shift.com` to `/www/server/panel/vhost/cert/mail.nutri-shift.com/{privkey,fullchain}.pem`, rebuilding `postmap -F`, and installing an automated cron renewal sync hook. Replace the `noreply@nutri-shift.com` typo and Resend env fallbacks with structured `SMTP_*` Vault seeding (`no-reply@nutri-shift.com`, port `465`, `secure: true`).
2. **Purge Fallbacks, Compatibility Shims & Hardcoded Values**: Remove `FR-010` cross-channel escalation policies, `'clinic_default'` / `'nutrishift'` silent defaults, `error_message` body compat, `simulated_test_delivery`, mock patient fallbacks, dead `notifications/providers/resend.ts`, non-test `inMemoryStore` repository fallbacks, and hardcoded email/URL literals.
3. **Security, Quotas & Spec Alignment**: Switch webhooks and Redis rate limiting strictly to fail-closed behavior; enforce `Africa/Cairo` timezone usage buckets, `monthly_limit`, and shared-account access checks (`Tiers 2–4`); add `EC-003` inbound `provider_message_id` deduplication; implement `EC-004` Redis 24h + MariaDB `communication_telegram_links` `/start` enrollment; align `PROVIDER_FIELD_SCHEMAS` + `ProviderAccountForm` + `'telegram'` enum in server actions.

---

## Technical Context

- **Language/Version**: TypeScript 5.x (`strict: true`, no `any`), Next.js 16+ App Router, React 19
- **Primary Dependencies**: `mysql2`, `ioredis`, `bullmq`, `nodemailer`, `zod`, `@sentry/nextjs`
- **Storage**: MariaDB (`src/server/db/schema.ts`, migrations `024..032`) + Redis (BullMQ, rate-limit windows, Telegram enrollment tokens)
- **Testing**: Vitest (`vitest.config.ts`) — isolated unit tests with `NODE_ENV === 'test' && VITEST === 'true'`
- **Target Platform**: Linux VPS (`83.171.249.94`) aaPanel Postfix/Dovecot + Node.js Next.js Server & BullMQ Workers
- **Constraints**:
  - `.specify/feature.json` belongs to `specs/054-service-reports-inbody` — preserve untouched.
  - `c:\wamp64\www\mdiprove-local` is strictly read-only.
  - Functions <= 20 lines, nesting <= 3, `Africa/Cairo` `DATETIME` (`YYYY-MM-DD HH:mm:ss`).

---

## Constitution Check

| Gate | Status | Remediation Action |
|---|---|---|
| **Fail Loud (Zero Silent Fallbacks)** | **FAIL -> PASS after Phase B/C** | Purge `ESCALATION_POLICIES` (`FR-010`), `'clinic_default'`, `'nutrishift'`, Redis `inMemoryCounters`, non-test `inMemoryStore`, `simulated_test_delivery`, mock ERPNext fallback, and fail-open webhook checks. |
| **No Hardcoded Values** | **FAIL -> PASS after Phase B/D** | Purge inline emails (`noreply@`, `billing@`, `info@`, `notifications@`), `'Nutrishift LLC'`, `'smtp://localhost:587'`, hardcoded verify tokens, and obsolete `RESEND_*` fallbacks. |
| **No Unauthorized Backward Compat** | **FAIL -> PASS after Phase B** | Remove `'clinic_default'` filter/checks, `error_message` chat body reader/writer compat, and delete unused `notifications/providers/resend.ts`. |
| **Timezone & Data Integrity (`Africa/Cairo`)** | **FAIL -> PASS after Phase C** | Anchor `usage_date`, `usage_hour`, monthly rollups, and daily limits to `src/lib/timezone.ts` (`Africa/Cairo`). |
| **Strict Schema & Security Parity** | **FAIL -> PASS after Phase C** | Align `PROVIDER_FIELD_SCHEMAS` with `SmtpConfigSchema`, add fail-closed webhook auth on all 5 webhook handlers, and enforce `monthly_limit` + Tiers 2–4 access grants. |
| **Pre-Completion Gate** | Enforced | `pnpm lint && pnpm type-check && pnpm test && pnpm build` |

---

## Project Structure & Target Inventory

### Documentation (`specs/052-communications-architecture-roadmap/`)
```text
specs/052-communications-architecture-roadmap/
├── spec.md              # (Pending approval: remove FR-010 fallback escalation; align EC-002)
├── plan.md              # This remediation architecture & phased plan
├── research.md          # Phase 0 decisions: VPS Mail TLS, Fail-Loud, Security, Quotas
├── data-model.md        # MariaDB tables + migration 032 + Redis keys + AES vault payloads
├── quickstart.md        # Env config, TLS checks, smoke verification, quality gate
└── contracts/           # Authoritative TS interface specs
    ├── communication-service.contract.ts
    ├── rate-limiter.contract.ts
    ├── usage-tracker.contract.ts
    ├── user-access.contract.ts
    └── webhook-verifier.contract.ts
```

### Runtime & Infrastructure Code Map
- **VPS (`83.171.249.94`)**: `/etc/postfix/vmail_ssl.map`, `/etc/dovecot/conf.d/10-ssl.conf`, `/usr/local/sbin/sync-mail-sni-certs.sh`, root crontab.
- **Database & Seeders**:
  - `src/server/db/pool.ts` (`assertMariaDbOrTest`), `src/server/db/schema.ts`, `src/server/db/migrations/032-comm-idempotency-and-telegram-links.sql`
  - `src/server/db/seed-platform-defaults.ts`, `src/server/db/seed-provider-metadata.ts`
- **Config & Env**:
  - `.env.example`, `.env.local`, `.env.production`
  - `src/config/communications.ts`, `src/config/communication-seed.config.ts`, `src/config/organization.ts`
- **Domain & Contracts**:
  - `src/modules/communications/domain/contracts/{communication-service,usage-tracker,user-access,webhook-verifier}.ts`
  - `src/modules/communications/domain/provider-account.types.ts`, `src/modules/communications/domain/provider-field-schemas.ts`
- **Application Services & Repositories**:
  - `src/modules/communications/application/{communication.service,provider-vault.service,rate-limiter.service,usage-tracking.service,user-access.service,inbound-tenant-resolver.service,workflow-actions}.ts`
  - `src/modules/communications/application/telegram-enrollment.service.ts` *(new `EC-004` service)*
  - `src/modules/communications/infrastructure/{communication-message.repo,provider-account.repo,provider-metadata.repo,campaign.repo,usage-tracking.repo,user-access.repo,telegram-link.repo}.ts`
  - `src/modules/communications/infrastructure/webhook-verifiers/{meta-whatsapp,twilio,telegram-bot,evolution-api,chatwoot}.verifier.ts`
- **Notifications & External Callers**:
  - Delete `src/modules/notifications/providers/resend.ts`
  - Update `src/modules/notifications/{types.ts,application/cohort-filter.service.ts,application/orchestrator.service.ts,infrastructure/*.ts}`
  - Update `src/modules/tenants/application/tenant-resolver.service.ts`, `src/modules/tenants/infrastructure/tenant.repo.ts`
  - Update `src/lib/queue/workers.ts`, `src/modules/subscriptions/manual-payment.ts`, `src/app/api/webhooks/payments/route.ts`, `src/modules/appointments/application/{book-appointment.action.ts,process-no-shows.job.ts,reschedule-appointment.action.ts}`, `src/modules/storage/application/{document-status.service.ts,upload-document.service.ts}`
- **API Webhooks, Actions & UI**:
  - `src/app/api/webhooks/communications/{[provider],evolution_api,telegram_bot,chatwoot}/route.ts`
  - `src/actions/communications.ts`
  - `src/app/admin/communications/{providers,chat,campaigns,logs}/page.tsx`
  - `src/views/communications/CampaignsLedgerView.tsx`, `src/views/notifications/NotificationBroadcastView.tsx`, `src/components/communications/ProviderAccountForm.tsx`
- **Tests**:
  - Delete `test/modules/communications/fallback-matrix.test.ts`
  - Update `test/communications-dispatcher.test.ts`, `test/modules/communications/{communication-service,campaign-runner,provider-account-seeder,provider-vault,rate-limiter,usage-tracking,user-access,inbound-webhook-security,evolution-webhook,telegram-webhook,webhook-signature-verifier}.test.ts`

---

## Phased Remediation Execution Plan

### Phase A: VPS `mail.nutri-shift.com` TLS & Renewal Fix
1. Update `/etc/postfix/vmail_ssl.map` and `/etc/dovecot/conf.d/10-ssl.conf` on `83.171.249.94` so `mail.nutri-shift.com` points to `/www/server/panel/vhost/cert/mail.nutri-shift.com/{privkey,fullchain}.pem`.
2. Execute `postmap -F hash:/etc/postfix/vmail_ssl.map`, `systemctl reload postfix`, `systemctl reload dovecot`.
3. Install `/usr/local/sbin/sync-mail-sni-certs.sh` + daily root cron so cert renewals and aaPanel updates never revert SNI mapping or leave stale `.db` bytes.
4. Verify via `openssl s_client -connect mail.nutri-shift.com:465 -servername mail.nutri-shift.com`.

### Phase B: Purge Fallbacks, Backward-Compat Shims & Hardcoded Values
1. **Spec & Cross-Channel Escalation**: Update `spec.md` (`FR-010` removal), `src/config/communications.ts`, `communication-service.ts`, `communication.service.ts`, `workers.ts`, and delete `fallback-matrix.test.ts`.
2. **Database Persistence Guard**: Add `assertMariaDbOrTest()` in `src/server/db/pool.ts` and gate every `inMemoryStore` in `communications/`, `notifications/`, and `tenants/` repos so missing MariaDB outside Vitest fails loudly.
3. **Explicit Tenant Boundary**: Require `tenantId` in `NotificationPayload` and all enqueue callers; remove `'nutrishift'` silent defaults from `workers.ts`, `inbound-tenant-resolver.service.ts`, admin pages (`providers`, `chat`, `campaigns`, `logs`), `CampaignsLedgerView.tsx`, `NotificationBroadcastView.tsx`, and `tenant-resolver.service.ts` (require `DEFAULT_TENANT_ID` where platform resolution is valid, never hardcoded string literals).
4. **Legacy Shims & Mocks**: Remove `'clinic_default'` and `error_message` chat-body compat in `communication-message.repo.ts`, `actions/communications.ts`, and webhooks; remove `simulated_test_delivery`, ERPNext mock patients, `status: 'skipped'` catch, hardcoded `ADMIN_EMAIL` fallback in `manual-payment.ts`, and delete `src/modules/notifications/providers/resend.ts`.

### Phase C: Security, Schema Parity, Governance & `EC-002..EC-004`
1. **Vault-Backed Fail-Closed Webhooks**: Implement per-account/env secret lookup in `WebhookSignatureVerifier` + all 4 webhook route handlers (including new Chatwoot HMAC/token verification); remove `META_WEBHOOK_VERIFY_TOKEN` default literal.
2. **Inbound Idempotency (`EC-003`) & Telegram Enrollment (`EC-004`)**: Add migration `032` (`idx_comm_provider_msg_id` + `communication_telegram_links`), deduplicate inbound webhook writes/SSE, and implement Redis 24h `/start <token>` consumption + MariaDB persistence in `telegram-enrollment.service.ts`.
3. **Fail-Closed Redis Rate Limiter (`EC-002`)**: Remove `inMemoryCounters` in `rate-limiter.service.ts`; fail loudly with `RATE_LIMITER_UNAVAILABLE` on Redis failure and standardize `RATE_LIMIT_EXCEEDED`.
4. **Cairo Timezone & Monthly Quotas**: Migrate `usage-tracking.repo.ts` and `user-access.service.ts` to `src/lib/timezone.ts` (`Africa/Cairo`), add `getUserMonthlyTotal`, enforce `monthly_limit`, and enforce Tiers 2–4 shared-account access checks in `provider-vault.service.ts` without `No active access grant` bypasses.
5. **Schema/UI Alignment & Catalog Hygiene**: Fix nested `auth.user` / `auth.pass` + `secure` toggle in `PROVIDER_FIELD_SCHEMAS.smtp` & `ProviderAccountForm.tsx`, add `'telegram'` to `CommunicationChannelSchema` in `actions/communications.ts`, remove `'nutrishift.com'` placeholders, add `smtp` to `seed-provider-metadata.ts` (without `'smtp://localhost:587'`), and prune unimplemented provider stubs (`sendgrid`, `unifonic`, `infobip`, `fcm`).

### Phase D: Structured SMTP Env/Seeder, Test Suite & Verification Gate
1. Update `.env.example`, `.env.local`, `.env.production`, `communication-seed.config.ts`, `seed-platform-defaults.ts` (fail loud on SQL migration errors, no `'Nutrishift LLC'` / `'no-reply@nutrishift.com'` hardcodes) to seed `CustomSmtpAdapter` (`mail.nutri-shift.com:465`, `no-reply@nutri-shift.com`).
2. Update all unit/integration tests to cover fail-closed webhooks, Redis fail-closed rate limiting, monthly quotas, Cairo timezone bucketing, Telegram `/start` token consumption, inbound deduplication, and SMTP config parity.
3. Run live DB seed + SMTP health check against `mail.nutri-shift.com:465`.
4. Run full verification gate: `pnpm lint && pnpm type-check && pnpm test && pnpm build`.
