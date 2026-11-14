# Tasks: Multi-Tenant Communications Architecture Hardening & Remediation

**Input**: Design documents from `/specs/052-communications-architecture-roadmap/`  
**Prerequisites**: `plan.md` (updated 2026-11-11 Remediation Plan), `spec.md`, `research.md`, `data-model.md`, `contracts/`, `quickstart.md`  
**Note**: Supersedes prior baseline `T001`–`T043`; this list is the complete, actionable remediation backlog from `/speckit-plan`. Do **not** execute `T001`/`T002` or modify runtime `src/`, `.env*`, or VPS `83.171.249.94` until the user explicitly confirms the 4 breaking/operational decisions in the plan.

## Format: `- [ ] [ID] [P?] [Story?] Description with file path`
- **[P]**: Can run in parallel (different files, no dependencies on incomplete tasks)
- **[Story]**: User story from `spec.md` (`[US1]`–`[US5]`; omitted in Setup, Foundational, and Polish phases)

---

## Phase 1: Setup (Spec Alignment, VPS Mail TLS & Migration Infrastructure)

**Purpose**: Align feature spec (upon approval), fix `mail.nutri-shift.com` TLS on VPS `83.171.249.94`, prepare migration `032`, and standardize `.env*` files.

- [X] T001 Amend `specs/052-communications-architecture-roadmap/spec.md` (after explicit user approval) to remove `FR-010` cross-channel fallback escalation, update `US2` independent test to fail loud without fallback escalation, align `EC-002` strictly to fail-closed Redis behavior, and align `US5` active provider count (`9` implemented providers)
- [X] T002 Remap `mail.nutri-shift.com` SNI entries in `/etc/postfix/vmail_ssl.map` and `local_name mail.nutri-shift.com` in `/etc/dovecot/conf.d/10-ssl.conf` on VPS `83.171.249.94` to `/www/server/panel/vhost/cert/mail.nutri-shift.com/{privkey,fullchain}.pem`, run `postmap -F hash:/etc/postfix/vmail_ssl.map && systemctl reload postfix dovecot`, install `/usr/local/sbin/sync-mail-sni-certs.sh` in root crontab, and verify SAN `DNS:mail.nutri-shift.com` via `openssl s_client -connect mail.nutri-shift.com:465 -servername mail.nutri-shift.com`
- [X] T003 Create SQL migration `src/server/db/migrations/032-comm-idempotency-and-telegram-links.sql` adding `INDEX idx_comm_provider_msg_id (provider_type, provider_message_id)` on `communication_messages` and creating table `communication_telegram_links` (`id VARCHAR(36) PRIMARY KEY`, `tenant_id VARCHAR(64) NOT NULL`, `patient_id VARCHAR(64) NOT NULL`, `chat_id VARCHAR(64) NOT NULL`, `telegram_username VARCHAR(128) NULL`, `provider_account_id VARCHAR(36) NULL`, `linked_at DATETIME NOT NULL`, `UNIQUE KEY uq_tg_tenant_patient (tenant_id, patient_id)`, `INDEX idx_tg_chat (chat_id, tenant_id)`)
- [X] T004 [P] Add `CommunicationTelegramLinkEntitySchema` and `COMMUNICATION_TELEGRAM_LINKS_TABLE_SQL` (anchored to `Africa/Cairo` `DATETIME` via `formatMariaDbDateTime`) in `src/server/db/schema.ts` and register migration `032-comm-idempotency-and-telegram-links.sql` in `src/server/db/seed-platform-defaults.ts`
- [X] T005 [P] Update `.env.example`, `.env.local`, and `.env.production` to replace `EMAIL_PROVIDER`, empty `RESEND_API_KEY` defaults, and `noreply@nutri-shift.com` typo with structured SMTP variables (`SMTP_HOST=mail.nutri-shift.com`, `SMTP_PORT=465`, `SMTP_SECURE=true`, `SMTP_USER=no-reply@nutri-shift.com`, `SMTP_PASS`, `SMTP_FROM_EMAIL=no-reply@nutri-shift.com`, `SMTP_FROM_NAME`), `ADMIN_EMAIL`, `DEFAULT_TENANT_ID`, `COMMUNICATION_VAULT_KEY` (exact 64 hex chars), and webhook secrets (`META_APP_SECRET`, `META_WEBHOOK_VERIFY_TOKEN`, `EVOLUTION_WEBHOOK_SECRET`, `TELEGRAM_BOT_SECRET_TOKEN`, `CHATWOOT_WEBHOOK_SECRET`)

**Checkpoint**: VPS TLS, migration schema, and environment templates ready.

---

## Phase 2: Foundational (Zero-Fallback Core, DB Fail-Loud Guard & Explicit Tenant Boundary)

**Purpose**: Blocking cleanup removing silent DB/Redis/mock fallbacks, legacy compatibility shims, cross-channel escalation policies, and implicit `'nutrishift'` / `'clinic_default'` defaults.

**⚠️ CRITICAL**: Complete before implementing or validating user stories.

- [X] T006 Add `assertMariaDbOrTest(pool, repositoryName)` helper in `src/server/db/pool.ts` throwing `[Database Error] MariaDB pool unavailable outside test runner` when `pool` is `null` and runtime is not `process.env.NODE_ENV === 'test' && process.env.VITEST === 'true'`
- [X] T007 [P] Enforce `assertMariaDbOrTest()` on every `inMemoryStore` path across `src/modules/communications/infrastructure/provider-account.repo.ts`, `src/modules/communications/infrastructure/communication-message.repo.ts`, `src/modules/communications/infrastructure/campaign.repo.ts`, `src/modules/communications/infrastructure/usage-tracking.repo.ts`, `src/modules/communications/infrastructure/user-access.repo.ts`, and `src/modules/communications/infrastructure/provider-metadata.repo.ts`, and remove `|| tenantId === 'clinic_default'` in `src/modules/communications/infrastructure/communication-message.repo.ts`
- [X] T008 [P] Enforce `assertMariaDbOrTest()` on every `inMemoryStore` path across `src/modules/notifications/infrastructure/in-app-notification.repo.ts`, `src/modules/notifications/infrastructure/notification-broadcast.repo.ts`, `src/modules/notifications/infrastructure/user-preference.repo.ts`, and `src/modules/tenants/infrastructure/tenant.repo.ts`
- [X] T009 Remove `ESCALATION_POLICIES`, `EscalationPolicy`, and `resolveEscalationPolicy` from `src/config/communications.ts`, and remove `allowFallback`, `isFallbackAttempt`, `fallbackFromMessageId`, `fallbackReason`, and `isFallback` from `src/modules/communications/domain/contracts/communication-service.ts`
- [X] T010 Refactor `CommunicationService.sendMessage()` in `src/modules/communications/application/communication.service.ts` to remove cross-channel fallback escalation loops so primary dispatch errors fail loudly (`status: 'failed'`, audited in `communication_messages`, thrown to caller/BullMQ) *(depends on T009)*
- [X] T011 [P] Delete dead `src/modules/notifications/providers/resend.ts`, remove `simulated_test_delivery` catch block in `src/modules/communications/application/workflow-actions.ts`, remove silent mock `PAT-001`..`PAT-004` patient fallback in `src/modules/notifications/application/cohort-filter.service.ts`, and replace caught `status: 'skipped'` exception swallowing with loud failure propagation in `src/modules/notifications/application/orchestrator.service.ts`
- [X] T012 [P] Require non-empty `tenantId` (`z.string().min(1)`) on `NotificationPayload` in `src/modules/notifications/types.ts`, remove `?? 'nutrishift'` and `allowFallback: true` in `src/lib/queue/workers.ts`, remove hardcoded `DEFAULT_TENANT_ID || 'nutrishift'` and `ERPNEXT_URL` fallbacks in `src/modules/tenants/application/tenant-resolver.service.ts`, and remove hardcoded `'billing@nutri-shift.com'` fallback + pass explicit `tenantId` in `src/modules/subscriptions/manual-payment.ts`
- [X] T013 Pass explicit resolved `tenantId` at every notification dispatch caller: `src/app/api/webhooks/payments/route.ts`, `src/modules/appointments/application/book-appointment.action.ts`, `src/modules/appointments/application/process-no-shows.job.ts`, `src/modules/appointments/application/reschedule-appointment.action.ts`, `src/modules/storage/application/document-status.service.ts`, and `src/modules/storage/application/upload-document.service.ts` *(depends on T012)*
- [X] T014 [P] Remove `'nutrishift'` catch fallbacks in SSR pages (`src/app/admin/communications/providers/page.tsx`, `src/app/admin/communications/chat/page.tsx`, `src/app/admin/communications/campaigns/page.tsx`, `src/app/admin/communications/logs/page.tsx`) and remove `tenantId = 'nutrishift'` default props in `src/views/communications/CampaignsLedgerView.tsx` and `src/views/notifications/NotificationBroadcastView.tsx`
- [X] T015 [P] Add `'telegram'` to `CommunicationChannelSchema` and remove `tenantId !== 'clinic_default'` and `msg.error_message` chat-body compatibility fallbacks in `src/actions/communications.ts`

**Checkpoint**: Zero-fallback foundation & explicit tenant boundaries ready — user stories can now proceed.

---

## Phase 3: User Story 1 — Cryptographically Verified Inbound Webhooks & Routing (Priority: P1) 🎯 MVP

**Goal**: Enforce fail-closed cryptographic signature verification (`401`/`403`/`503`) backed by Vault/configured secrets, reject unattributable inbound traffic (`422`), and enforce `EC-003` idempotency.

**Independent Test**: Send unsigned/forged webhook POST -> rejected with `401`/`403`; unset verifier secret -> `503`; unresolved tenant -> `422`; replay identical `provider_message_id` -> `200 { received: true, duplicate: true }` with only 1 persisted message row.

### Implementation & Hardening for User Story 1

- [X] T016 [P] [US1] Add optional webhook verification fields (`appSecret`, `verifyToken` on `MetaWhatsAppConfigSchema`; `webhookSecret` on `EvolutionApiConfigSchema` and `ChatwootConfigSchema`; `secretToken` on `TelegramBotConfigSchema`) in `src/modules/communications/domain/provider-account.types.ts` and `src/modules/communications/domain/provider-field-schemas.ts`
- [X] T017 [P] [US1] Implement `findByProviderMessageId(providerType, providerMessageId)` in `src/modules/communications/infrastructure/communication-message.repo.ts` backed by `idx_comm_provider_msg_id` *(depends on T003, T007)*
- [X] T018 [P] [US1] Implement fail-closed `ChatwootWebhookVerifier` (constant-time HMAC/token verification) in `src/modules/communications/infrastructure/webhook-verifiers/chatwoot.verifier.ts` and update `src/modules/communications/domain/contracts/webhook-verifier.ts` to cover `meta_whatsapp`, `twilio_sms`, `twilio_whatsapp`, `telegram_bot`, `evolution_api`, and `chatwoot`
- [X] T019 [US1] Refactor `InboundTenantResolverService` in `src/modules/communications/application/inbound-tenant-resolver.service.ts` to remove `'nutrishift'` and `isFallback: true` defaults and throw typed `InboundTenantResolutionError` (`TENANT_UNRESOLVED`) when no active account or outbound message identifies an explicit tenant
- [X] T020 [US1] Refactor `src/app/api/webhooks/communications/[provider]/route.ts` to enforce fail-closed verification (Vault account secret first, explicit env fallback only when configured, `503` if unconfigured, `401`/`403` on missing/bad signature), require non-default `META_WEBHOOK_VERIFY_TOKEN` on `GET`, enforce `EC-003` `provider_message_id` idempotency, remove `errorMessage` body dual-write, and return `422` on `InboundTenantResolutionError` *(depends on T016, T017, T019)*
- [X] T021 [P] [US1] Update `test/modules/communications/inbound-webhook-security.test.ts` and `test/modules/communications/webhook-signature-verifier.test.ts` to assert fail-closed `401`/`403`/`503`, `422` unresolved-tenant rejection, `EC-003` duplicate suppression, and removal of `'clinic_default'` assertions *(depends on T020)*

**Checkpoint**: User Story 1 (MVP) fail-closed inbound routing is complete and independently verifiable.

---

## Phase 4: User Story 2 — Fail-Closed Rate Limit Protection & Cairo Usage Telemetry (Priority: P1)

**Goal**: Eliminate Redis in-memory fallback (`EC-002` fail-closed), anchor all hourly/daily/monthly metrics in `communication_account_usage_stats` to `Africa/Cairo`, and support `getUserMonthlyTotal`.

**Independent Test**: Simulate Redis failure -> throws `CommunicationRateLimitUnavailableError` (`RATE_LIMITER_UNAVAILABLE`); exceed `rate_limit_per_minute` -> throws `CommunicationRateLimitError` (`RATE_LIMIT_EXCEEDED`); record messages at `2026-11-11T22:30:00Z` -> stored under Cairo date `2026-11-12` and hour `0`.

### Implementation & Tests for User Story 2

- [X] T022 [P] [US2] Add `getUserMonthlyTotal(userId, providerAccountId, year, month)` to `IUsageTrackingService` in `src/modules/communications/domain/contracts/usage-tracker.ts` and standardize `CommunicationRateLimitUnavailableError` (`RATE_LIMITER_UNAVAILABLE`) + `CommunicationRateLimitError` (`RATE_LIMIT_EXCEEDED`) in `src/modules/communications/domain/contracts/rate-limiter.ts`
- [X] T023 [US2] Remove `inMemoryCounters` map and fail-open fallback in `src/modules/communications/application/rate-limiter.service.ts` so missing `REDIS_URL` or Redis errors report via Sentry and throw `CommunicationRateLimitUnavailableError` *(depends on T022)*
- [X] T024 [US2] Refactor `src/modules/communications/infrastructure/usage-tracking.repo.ts` to anchor `usage_date` (`CHAR(10)` `YYYY-MM-DD`) and `usage_hour` (`TINYINT` `0–23`) to `Africa/Cairo` using `src/lib/timezone.ts` helpers, and implement `getUserMonthlyTotal(userId, providerAccountId, year, month)` *(depends on T007, T022)*
- [X] T025 [US2] Expose `getUserMonthlyTotal` in `src/modules/communications/application/usage-tracking.service.ts` and ensure `CommunicationService.sendMessage()` propagates `RATE_LIMIT_EXCEEDED` / `RATE_LIMITER_UNAVAILABLE` loudly in `src/modules/communications/application/communication.service.ts` *(depends on T010, T023, T024)*
- [X] T026 [P] [US2] Update `test/modules/communications/rate-limiter.test.ts` and `test/modules/communications/usage-tracking.test.ts` to verify Redis fail-closed behavior (`RATE_LIMITER_UNAVAILABLE`), `Africa/Cairo` hour/date bucketing, and `getUserMonthlyTotal` *(depends on T025)*

**Checkpoint**: User Stories 1 and 2 work independently with zero silent fallbacks.

---

## Phase 5: User Story 3 — Hardened Evolution API, Telegram `/start` Enrollment & Chatwoot Webhooks (Priority: P2)

**Goal**: Enforce fail-closed auth, explicit tenant resolution (`422` if unresolved), and `EC-003` deduplication on Evolution API, Telegram Bot, and Chatwoot webhooks; implement Redis 24h (`86400s`) `/start <token>` consumption (`EC-004`) linked to MariaDB `communication_telegram_links`.

**Independent Test**: Requests missing valid secret headers return `401`/`403`/`503`; `/start <valid_token>` links `chat_id` in `communication_telegram_links` and consumes Redis key `comm:tg:enroll:{token}`; expired/reused tokens are rejected without DB mutation; duplicate `provider_message_id` returns `200 { duplicate: true }`.

### Implementation & Tests for User Story 3

- [X] T027 [P] [US3] Implement `TelegramLinkRepository` (`upsertLink`, `findByPatient`, `findTenantByChatId`) in `src/modules/communications/infrastructure/telegram-link.repo.ts` guarded by `assertMariaDbOrTest` *(depends on T003, T004, T006)*
- [X] T028 [US3] Implement `TelegramEnrollmentService` in `src/modules/communications/application/telegram-enrollment.service.ts` generating and atomically consuming (`GETDEL` / fail-closed) 24h (`TTL 86400s`) Redis enrollment tokens `comm:tg:enroll:{token}` -> `{ tenantId, patientId, userId?, providerAccountId? }` and persisting verified links via `TelegramLinkRepository` *(depends on T027)*
- [X] T029 [US3] Refactor `src/app/api/webhooks/communications/telegram_bot/route.ts` to enforce fail-closed verification (Vault `secretToken` or `TELEGRAM_BOT_SECRET_TOKEN`), consume `/start <token>` via `TelegramEnrollmentService`, deduplicate inbound messages (`EC-003`), require resolved `tenantId` via `InboundTenantResolverService` / `TelegramLinkRepository` (rejecting unresolved with `422`), and remove `errorMessage` compat *(depends on T017, T019, T028)*
- [X] T030 [P] [US3] Refactor `src/app/api/webhooks/communications/evolution_api/route.ts` to enforce fail-closed verification (Vault `apiKey`/`webhookSecret` or `EVOLUTION_WEBHOOK_SECRET`), deduplicate inbound messages (`EC-003`), require resolved `tenantId` (`422` if unresolved), and remove `errorMessage` compat *(depends on T017, T019)*
- [X] T031 [P] [US3] Refactor `src/app/api/webhooks/communications/chatwoot/route.ts` to enforce fail-closed authentication via `ChatwootWebhookVerifier` (Vault `webhookSecret` or `CHATWOOT_WEBHOOK_SECRET`), deduplicate inbound messages (`EC-003`), require resolved `tenantId` (`422` if unresolved), and remove `errorMessage` compat *(depends on T017, T018, T019)*
- [X] T032 [P] [US3] Update `test/modules/communications/evolution-webhook.test.ts` and `test/modules/communications/telegram-webhook.test.ts` (plus add Chatwoot webhook auth & `EC-003`/`EC-004` cases) with seeded provider accounts and mocked/in-test Redis enrollment tokens *(depends on T029, T030, T031)*

**Checkpoint**: User Stories 1, 2, and 3 work independently and pass fail-closed webhook tests.

---

## Phase 6: User Story 4 — Doctor & Staff Access Governance and Monthly Quotas (Priority: P2)

**Goal**: Enforce `user_access_to_provider_accounts` fail-closed across all shared accounts (Tiers 2–4) and validate both `daily_limit` and `monthly_limit` in `Africa/Cairo`.

**Independent Test**: Dispatching as a doctor without an active grant on a Tier-2/3/4 shared account rejects/skips cleanly (`No active access grant` never grants access); exceeding `monthly_limit` blocks dispatch with `MONTHLY_USER_LIMIT_EXCEEDED`.

### Implementation & Tests for User Story 4

- [X] T033 [P] [US4] Update `AccessGrantCheckResult` in `src/modules/communications/domain/contracts/user-access.ts` to include `remainingMonthlyLimit?: number`
- [X] T034 [US4] Update `UserAccessService.canUserSend()` in `src/modules/communications/application/user-access.service.ts` to extract `Africa/Cairo` date, year, and month (`1–12`) via `src/lib/timezone.ts`, check `usageTrackingService.getUserMonthlyTotal()`, and enforce `access.monthly_limit` (`MONTHLY_USER_LIMIT_EXCEEDED`) *(depends on T025, T033)*
- [X] T035 [US4] Refactor `ProviderVaultService.resolveAccount()` in `src/modules/communications/application/provider-vault.service.ts` to remove `access.reason?.includes('No active access grant')` bypass and evaluate `userAccessService.canUserSend(tenantId, account.id, userId)` across all shared candidate accounts (Tiers 2–4: `branch_override`, `tenant_shared`, `system_default`) whenever `userId` is present *(depends on T034)*
- [X] T036 [P] [US4] Update `test/modules/communications/user-access.test.ts` and `test/modules/communications/provider-vault.test.ts` to assert fail-closed Tiers 2–4 access governance and Cairo-anchored `monthly_limit` enforcement *(depends on T035)*

**Checkpoint**: All shared-account quotas and RBAC grants enforce fail-closed governance across Tiers 2–4.

---

## Phase 7: User Story 5 — Provider Catalog Hygiene, Form Alignment & Structured SMTP Seeders (Priority: P3)

**Goal**: Synchronize `PROVIDER_FIELD_SCHEMAS` and `ProviderAccountForm` with nested `SmtpConfigSchema`, prune unimplemented stubs (`sendgrid`, `unifonic`, `infobip`, `fcm`), seed all 9 active providers (including `smtp`), and configure `CustomSmtpAdapter` seeding via `SMTP_*` env vars without hardcoded domains/emails.

**Independent Test**: Submitting `/admin/communications/providers` SMTP form passes `SmtpConfigSchema` with `{ host, port: 465, secure: true, auth: { user, pass }, fromEmail, fromName }`; `seedProviderMetadata()` seeds 9 active providers with `smtp`; `seedPlatformDefaults()` seeds `mail.nutri-shift.com:465` (`no-reply@nutri-shift.com`).

### Implementation & Tests for User Story 5

- [X] T037 [P] [US5] Prune unimplemented stub provider types (`sendgrid`, `unifonic`, `infobip`, `fcm`) from `PROVIDER_TYPES`, schemas, and validators *(pending user confirmation)* in `src/modules/communications/domain/provider-account.types.ts`
- [X] T038 [US5] Align `PROVIDER_FIELD_SCHEMAS` in `src/modules/communications/domain/provider-field-schemas.ts` with `SmtpConfigSchema` (`host`, `port` number, `secure` boolean, `auth.user`, `auth.pass`, `fromEmail`, `fromName`), remove pruned stub schemas, replace `'nutrishift.com'` placeholder strings, and expose webhook secret fields *(depends on T016, T037)*
- [X] T039 [US5] Update `src/components/communications/ProviderAccountForm.tsx` to handle dot-path nested field state (`auth.user`, `auth.pass`), `boolean` toggle controls (`secure`), and `edit` prefill extraction accurately *(depends on T038)*
- [X] T040 [P] [US5] Update `src/server/db/seed-provider-metadata.ts` to register the 9 implemented providers (including `smtp`, excluding unimplemented stubs and `'smtp://localhost:587'` literals), and update `src/server/db/seed-platform-defaults.ts` to fail loud on SQL migration errors (no `console.warn` suppression) and read tenant/company strings from config/env instead of `'Nutrishift LLC'` fallback literals *(depends on T037)*
- [X] T041 [P] [US5] Refactor `src/config/communication-seed.config.ts` and `src/config/organization.ts` to build platform Vault accounts cleanly from `SMTP_*` (`host`, `port`, `secure`, `auth`, `fromEmail`, `fromName`) and explicit env-configured providers (removing `'no-reply@nutrishift.com'`, `'Nutrishift'`, `'nutrishift-main'`, `'+15005550006'`, and `'@NutrishiftBot'` fallback literals), and update `test/modules/communications/provider-metadata.test.ts` + `test/modules/communications/provider-account-seeder.test.ts` *(depends on T040)*

**Checkpoint**: Provider catalog, Admin Vault UI, and structured SMTP seeder are aligned end-to-end.

---

## Phase 8: Polish, Test Migration, Live SMTP Smoke Check & Verification Gate

**Purpose**: Remove deprecated fallback tests, verify live SMTP against `mail.nutri-shift.com:465`, and pass the full verification gate.

- [X] T042 Delete `test/modules/communications/fallback-matrix.test.ts` and update `test/communications-dispatcher.test.ts`, `test/modules/communications/communication-service.test.ts`, `test/modules/communications/campaign-runner.test.ts`, and `test/modules/communications/provider-account-edit-delete.test.ts` to remove `allowFallback` / `'nutrishift'` default assumptions and use explicit `tenantId` + `nutri-shift.com` fixtures
- [ ] T043 Apply migration `032`, run `seedPlatformDefaults()` + `seedProviderMetadata()` using `SMTP_*` credentials (`mail.nutri-shift.com:465`, `secure: true`, `no-reply@nutri-shift.com` — password provided by user), and verify live `CustomSmtpAdapter.checkHealth()` + dispatch check per `specs/052-communications-architecture-roadmap/quickstart.md`
- [ ] T044 Run verification gate (`pnpm lint && pnpm type-check && pnpm test && pnpm build`) and verify zero errors/warnings across communications scope and repo gates

---

## Dependencies & Execution Order

### Phase Dependencies
- **Setup (Phase 1)**: Can start immediately after user confirms the 4 breaking/VPS decisions. `T002` (VPS TLS) and `T003`–`T005` can run in parallel.
- **Foundational (Phase 2)**: `T006`–`T015` MUST complete before user story verification because every story relies on fail-loud DB persistence and zero-fallback dispatch/tenant resolution.
- **User Stories (Phases 3–7)**:
  - **US1 (Phase 3)** and **US2 (Phase 4)** can proceed in parallel after Phase 2 (`T017` shared helper for `EC-003`; `T025` usage service).
  - **US3 (Phase 5)** depends on `T017` (idempotency), `T018` (Chatwoot verifier), and `T019` (strict inbound tenant resolver) from US1.
  - **US4 (Phase 6)** depends on `T025` (`getUserMonthlyTotal` from US2).
  - **US5 (Phase 7)** depends on `T016` (extended Vault schemas from US1) for webhook secret UI fields.
- **Polish (Phase 8)**: Depends on all phases completing (`T043` additionally requires live `SMTP_PASS` from the user).

### User Story Dependencies
- **US1 (P1 🎯 MVP)**: Independent after Phase 2.
- **US2 (P1)**: Independent after Phase 2.
- **US3 (P2)**: Builds on US1 (`T017`, `T018`, `T019`).
- **US4 (P2)**: Builds on US2 (`T025`).
- **US5 (P3)**: Aligns UI/catalog with `T016`.

### Parallel Opportunities
- **Phase 1**: `T002`, `T003` alongside `T004`, `T005`
- **Phase 2**: `T007`, `T008`, `T011`, `T012`, `T014`, `T015` (after `T006` helper)
- **US1 (Phase 3)**: `T016`, `T017`, `T018` in parallel before `T020`
- **US2 (Phase 4)**: `T022` parallel setup; `T023` & `T024` parallel after `T022`
- **US3 (Phase 5)**: `T027`, `T030`, `T031` in parallel once US1 dependencies (`T017`, `T018`, `T019`) land
- **US4 (Phase 6)**: `T033` parallel contract update
- **US5 (Phase 7)**: `T037` parallel before `T038`/`T040`; `T040`/`T041` seeder + test updates

---

## Parallel Example: User Story 1 & Foundational Cleanup

```bash
# Phase 2 parallel repository/cleanup tasks (after T006 & T009):
Task: "Enforce assertMariaDbOrTest across communications repos in src/modules/communications/infrastructure/*.repo.ts" (T007)
Task: "Enforce assertMariaDbOrTest across notifications/tenants repos in src/modules/notifications/infrastructure/*.ts" (T008)
Task: "Delete mock resend helper and simulated/skipped fallbacks" (T011)
Task: "Require explicit tenantId in NotificationPayload & workers/resolver" (T012)

# Phase 3 (US1) parallel prerequisite tasks:
Task: "Extend webhook secret schemas in provider-account.types.ts & provider-field-schemas.ts" (T016)
Task: "Implement findByProviderMessageId in communication-message.repo.ts" (T017)
Task: "Implement ChatwootWebhookVerifier in webhook-verifiers/chatwoot.verifier.ts" (T018)
```

---

## Implementation Strategy

### MVP First (Phases 1 + 2 + US1 + US2)
1. Confirm the 4 breaking/VPS decisions and apply VPS `mail.nutri-shift.com` SNI fix (`T002`).
2. Complete Phase 2 zero-fallback core cleanup (`T006`–`T015`).
3. Deliver US1 (`T016`–`T021`) + US2 (`T022`–`T026`) and validate fail-closed webhook/rate-limit security.

### Incremental Delivery
1. Add US3 (`T027`–`T032`) -> Evolution API, Telegram `/start` 24h enrollment, Chatwoot fail-closed auth.
2. Add US4 (`T033`–`T036`) -> Cairo-anchored monthly quotas & full Tier 2–4 access enforcement.
3. Add US5 (`T037`–`T041`) + Polish (`T042`–`T044`) -> Aligned Admin SMTP form, clean 9-provider catalog, live `mail.nutri-shift.com:465` check, full CI gate.
