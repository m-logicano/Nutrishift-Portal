# Phase 0 Research & Architectural Remediation Decisions: Multi-Tenant Communications Platform

**Feature Branch**: `main` | **Feature Directory**: `specs/052-communications-architecture-roadmap`
**Updated**: 2026-11-11 (Post-Analyze Remediation Plan & VPS Mail TLS Root-Cause Diagnosis)

---

## 1. VPS Mail Server TLS (`mail.nutri-shift.com`) & Structured SMTP Configuration

### Root Cause Diagnosed on VPS (`83.171.249.94`)
- DNS (`MX`, `A`, `SPF`, `DKIM`, `DMARC`) for `nutri-shift.com` and `mail.nutri-shift.com` is valid.
- However, TLS handshakes to `mail.nutri-shift.com:465` fail in strict clients (`nodemailer` / OpenSSL) with `ERR_TLS_CERT_ALTNAME_INVALID`:
  - `/etc/postfix/vmail_ssl.map` (`tls_server_sni_maps = hash:/etc/postfix/vmail_ssl.map`) and `/etc/dovecot/conf.d/10-ssl.conf` (`local_name mail.nutri-shift.com`) both point `mail.nutri-shift.com` to `/www/server/panel/plugin/mail_sys/cert/nutri-shift.com/{privkey,fullchain}.pem`.
  - That certificate only carries `SAN: DNS:nutri-shift.com` (`notBefore: 2026-09-16`, `notAfter: 2026-12-15`).
  - Meanwhile, a valid Let's Encrypt certificate for `DNS:mail.nutri-shift.com` (`notBefore: 2026-10-12`, `notAfter: 2027-01-10`) already exists at `/www/server/panel/vhost/cert/mail.nutri-shift.com/{fullchain,privkey}.pem`, automatically renewed by aaPanel's `/www/server/panel/class/acme_v2.py` (`--renew_v2=1` / `--renew_v3=1` cron jobs).
- Furthermore, inspecting `/www/server/panel/plugin/mail_sys/mail_sys_main.py` (`_set_vmail_certificate`, `set_mail_certificate_multiple`) and `/www/server/panel/class/acme_v2.py` shows that aaPanel's `mail_sys` plugin writes both `domain` and `a_record` in `/etc/postfix/vmail_ssl.map` to `mail_sys/cert/<domain>/` whenever `nutri-shift.com` is renewed, and Postfix `vmail_ssl.map.db` caches PEM bytes at `postmap -F` execution time.

### Decision
1. **Postfix & Dovecot SNI Certificate Mapping**:
   - Keep `nutri-shift.com` mapped to `/www/server/panel/plugin/mail_sys/cert/nutri-shift.com/{privkey,fullchain}.pem`.
   - Remap `mail.nutri-shift.com` in `/etc/postfix/vmail_ssl.map` and `/etc/dovecot/conf.d/10-ssl.conf` to `/www/server/panel/vhost/cert/mail.nutri-shift.com/{privkey,fullchain}.pem`.
   - Rebuild the SNI BerkeleyDB map with `postmap -F hash:/etc/postfix/vmail_ssl.map` and reload `postfix` and `dovecot`.
2. **Automated Renewal & Drift Guard**:
   - Install `/usr/local/sbin/sync-mail-sni-certs.sh` + daily cron after `acme_v2.py` to detect either newer `vhost/cert/mail.nutri-shift.com/fullchain.pem` vs `/etc/postfix/vmail_ssl.map.db` OR any overwrite by `mail_sys`, re-assert the `mail.nutri-shift.com` paths, run `postmap -F`, and reload `postfix` + `dovecot`.
3. **Structured SMTP Vault Configuration & Typo Fix**:
   - Real mailbox in `postfixadmin.db` is `no-reply@nutri-shift.com` (with hyphen), replacing the `noreply@nutri-shift.com` and `no-reply@nutrishift.com` typos.
   - Standardize `.env.example`, `.env.local`, `.env.production`, and `src/config/communication-seed.config.ts` on structured `SMTP_*` variables (`SMTP_HOST`, `SMTP_PORT`, `SMTP_SECURE`, `SMTP_USER`, `SMTP_PASS`, `SMTP_FROM_EMAIL`, `SMTP_FROM_NAME`) instead of legacy `EMAIL_PROVIDER` / `RESEND_API_KEY` / `EMAIL_FROM` fallbacks.

---

## 2. Zero-Fallback & Strict Fail-Loud Policy *(Supersedes FR-010 & Tier-3 Defaults)*

### Problem Identified
The codebase currently violates `AGENTS.md` (`Fail Loud`, `No Hardcoded Values`, `No Backward Compatibility Without Authorization`) across multiple layers:
1. Cross-channel fallback matrix (`ESCALATION_POLICIES`, `resolveEscalationPolicy`, `allowFallback`, `isFallbackAttempt`, `isFallback`) masks failed primary dispatches behind automatic WhatsApp/Telegram -> SMS escalation (`FR-010`).
2. Silent `'nutrishift'` and `'clinic_default'` defaults in queue workers (`src/lib/queue/workers.ts`), inbound attribution (`inbound-tenant-resolver.service.ts`), admin page error handlers (`providers`, `chat`, `campaigns`, `logs`), `CampaignsLedgerView.tsx`, `NotificationBroadcastView.tsx`, `tenant-resolver.service.ts`, `communication-message.repo.ts`, and `src/actions/communications.ts` allow misconfigured callers or unresolved webhooks to silently attribute data to the wrong tenant.
3. Simulated/mock fallbacks (`workflow-actions.ts` returning `simulated_test_delivery`, `cohort-filter.service.ts` returning `PAT-001`..`PAT-004` on ERPNext failure, `orchestrator.service.ts` marking exceptions as `status: 'skipped'`, dead `src/modules/notifications/providers/resend.ts`) suppress production errors.
4. Dual-driver repositories (`inMemoryStore` in `communication/`, `notifications/`, `tenants/`) silently fall back to ephemeral in-process `Map` storage when `getMariaDbPool()` returns `null` in non-test environments.
5. Legacy compatibility shims read `msg.error_message` as message body (`src/actions/communications.ts`) and dual-write `errorMessage` alongside `body` in webhook routes.

### Decision *(Subject to Explicit User Confirmation for Breaking Spec Changes)*
- **Deprecate & Remove `FR-010` Cross-Channel Fallback**: Delete `ESCALATION_POLICIES` / `resolveEscalationPolicy`, strip `allowFallback`, `isFallbackAttempt`, `fallbackFromMessageId`, `fallbackReason`, and `isFallback` from `communication-service.ts`, `communication.service.ts`, and `workers.ts`, and remove `test/modules/communications/fallback-matrix.test.ts`. Failed dispatches fail loudly (` communication_messages.status = 'failed'`, BullMQ retries, DLQ after exhaustion).
- **Mandatory Explicit `tenantId`**:
  - Require `tenantId` in `NotificationPayload` (validated via Zod) and all `sendNotification` / `getNotificationQueue` callers (`payments/route.ts`, `book-appointment.action.ts`, `process-no-shows.job.ts`, `reschedule-appointment.action.ts`, `document-status.service.ts`, `upload-document.service.ts`, `manual-payment.ts`).
  - Remove `'nutrishift'` fallbacks in admin SSR pages (propagate explicit configuration errors to error boundary), UI view defaults (require prop), `tenant-resolver.service.ts`, and `inbound-tenant-resolver.service.ts` (unresolved inbound webhooks throw `InboundTenantResolutionError` -> HTTP `422`).
  - Purge `'clinic_default'` and `error_message` body compat shims from `communication-message.repo.ts`, `actions/communications.ts`, and all webhook handlers.
- **Repository Persistence Guard (`assertMariaDbOrTest`)**: Introduce a shared helper in `src/server/db/pool.ts` so `inMemoryStore` branches only execute when `process.env.NODE_ENV === 'test' && process.env.VITEST === 'true'`; any runtime call with a null pool throws loudly.
- **Purge Mock & Simulated Handlers**: Remove `simulated_test_delivery`, mock patient cohort fallback, `status: 'skipped'` exception swallowing, and delete `src/modules/notifications/providers/resend.ts`.

---

## 3. Webhook Security (`fail-closed`), Vault Secret Resolution & Inbound Idempotency (`EC-003`)

### Problem Identified
- `[provider]/route.ts`, `evolution_api/route.ts`, and `telegram_bot/route.ts` wrap verification in `if (signature && secret)` or `if (process.env.*)` -> missing headers or missing env secrets allow forged POST payloads (fail-open).
- `chatwoot/route.ts` has no authentication or signature check.
- `META_WEBHOOK_VERIFY_TOKEN` uses `'nutrishift_webhook_verify'` fallback.
- Inbound webhook routes do not check `provider_message_id` for duplicates (`EC-003`), risking duplicate `communication_messages` rows and duplicate SSE broadcasts on provider retries.

### Decision
1. **Fail-Closed Verification**:
   - Every POST webhook route MUST authenticate the request before parsing mutations.
   - `WebhookSignatureVerifier` / route auth guards look up verifying secrets from the matched `communication_provider_accounts` vault record (`appSecret`, `authToken`, `webhookSecret`, `secretToken`, `apiKey`) first, with explicit platform env secret (`META_APP_SECRET`, `EVOLUTION_WEBHOOK_SECRET`, `TELEGRAM_BOT_SECRET_TOKEN`, `CHATWOOT_WEBHOOK_SECRET`) only as documented per-endpoint verifier when configured (never optional!).
   - Missing header -> HTTP `401`/`403`; unconfigured verifier secret -> HTTP `503` fail-closed.
   - `GET` Meta hub verification requires `process.env.META_WEBHOOK_VERIFY_TOKEN` with zero default literal.
2. **Inbound Deduplication (`EC-003`)**:
   - Add `findByProviderMessageId(providerType, providerMessageId)` backed by compound index `idx_comm_provider_msg_id (provider_type, provider_message_id)` (migration `032`).
   - All inbound webhook handlers check for an existing record before `communicationMessageRepo.create(...)`; duplicates return `{ received: true, duplicate: true }` with HTTP `200` and skip database/SSE writes.

---

## 4. Redis Fail-Closed Rate Limiting (`EC-002`)

### Decision
- Delete `inMemoryCounters` fallback in `src/modules/communications/application/rate-limiter.service.ts`.
- Ensure singleton construction in `rate-limiter.service.ts` fails closed when `REDIS_URL` is missing or Redis commands error: emit `Sentry.captureException`, throw typed `CommunicationRateLimitUnavailableError` (`RATE_LIMITER_UNAVAILABLE`) so BullMQ retries cleanly via exponential backoff, and standardize exceeded error code on `RATE_LIMIT_EXCEEDED`.

---

## 5. `Africa/Cairo` Usage Anchoring, Monthly Quotas & Complete Tier Access Checks (`C2`, `C6`, `G2`, `EC-001`)

### Decision
- **Timezone (`Africa/Cairo`)**: Replace `toISOString().split('T')[0]` and `getUTCHours()` in `usage-tracking.repo.ts` and `user-access.service.ts` with `getClinicToday(timestamp)` and Cairo hour/year/month extraction built on `src/lib/timezone.ts`.
- **Monthly Limit Enforcement**: Implement `getUserMonthlyTotal(userId, providerAccountId, year, month)` on `UsageTrackingRepository`, `UsageTrackingService`, and `IUsageTrackingService`, and enforce `access.monthly_limit` in `UserAccessService.canUserSend(...)`.
- **Shared Account Access Enforcement**: Remove the `access.reason?.includes('No active access grant')` bypass in `provider-vault.service.ts`. Evaluate `userAccessService.canUserSend(tenantId, account.id, userId)` consistently whenever `userId` dispatches on shared accounts (Tiers 2–4: branch override, tenant default, system default); Tier-1 `user_byok` owner (`account.user_id === userId`) retains implicit access unless explicitly revoked/limited.

---

## 6. UI/Schema Alignment, Telegram Enrollment (`EC-004`) & Adapter Catalog Hygiene

### Decision
- **Form/Schema Parity**:
  - Align `PROVIDER_FIELD_SCHEMAS.smtp` with nested `SmtpConfigSchema` paths (`auth.user`, `auth.pass`) and explicit `secure` boolean toggle (`port: 465` / `secure: true` support).
  - Add boolean toggle rendering + dot-path nested state read/write support in `ProviderAccountForm.tsx`.
  - Add optional webhook verification fields (`appSecret`, `webhookSecret`, `secretToken`) to Meta WhatsApp, Evolution API, Telegram Bot, and Chatwoot schemas so per-tenant secrets can be managed in the Vault UI.
  - Add `'telegram'` to `CommunicationChannelSchema` in `src/actions/communications.ts`.
  - Remove hardcoded domain placeholders (`billing@nutrishift.com`, `portal.nutrishift.com`) in favor of neutral examples or `ORGANIZATION_CONFIG`.
- **Telegram `/start` Deep-Link Enrollment (`EC-004`)**:
  - Store ephemeral 24h (`86400s`) enrollment tokens in Redis (`comm:tg:enroll:{token}` -> `{ tenantId, patientId, userId }`) issued by a new enrollment helper, and persist verified `(tenant_id, patient_id, chat_id, username)` mappings in MariaDB table `communication_telegram_links` (migration `032`) on `/start <token>`. Invalid, expired, or reused tokens return clear rejection without modifying DB state.
- **Unimplemented Provider Types (`sendgrid`, `unifonic`, `infobip`, `fcm`)**:
  - Remove them from `seed-provider-metadata.ts` active catalog (and `PROVIDER_TYPES` / `PROVIDER_FIELD_SCHEMAS`, or mark inactive until dedicated adapters exist — pending user confirmation) so `CommunicationService` never silently dispatches to unimplemented HTTP stubs (`genericHttpAdapter`). Include `smtp` in `seed-provider-metadata.ts` and remove `'smtp://localhost:587'` hardcodes.
