# Research: Dynamic Patient Account Linking (Nutrishift-Portal → MdiDiet)

**Feature**: `098-mdidiet-patient-account-linking` | **Date**: 2026-12-01

## 1. Existing "Linked Accounts" Audit in `Nutrishift-Portal`

- **Decision**: Reuse `Nutrishift-Portal`'s existing `Customer → 1..N Patient` family account model, existing `portal_outbox_events` / BullMQ worker architecture, and existing `tenant_guard` patterns, adding a dedicated external integration boundary (`src/modules/integrations/`).
- **Findings**:
  - `Nutrishift-Portal` already has **internal linked accounts**: a `Customer` (billing/login account) links to multiple `Patient` profiles via `Patient.customer`, `custom_family_role` (`Primary Account Holder | Spouse | Child | Parent | Other`), and `custom_primary_patient` (`src/modules/patients/domain/patient.types.ts`, `AddFamilyMemberDialog.tsx`, `FamilyAccountSelector.tsx`).
  - `Nutrishift-Portal` already has `portal_outbox_events` (`036-create-outbox-and-webhook-dedup-tables.sql`), `OutboxRepository` (`src/lib/outbox/outbox.repo.ts`), `OutboxPollerService` (`src/lib/outbox/outbox-poller.service.ts`), and BullMQ workers (`src/lib/queue/workers.ts`), plus an inbound `POST /api/webhooks/diet-plans` receiver (`DIET_APP_WEBHOOK_SECRET`).
  - `Nutrishift-Portal` uses **MariaDB/MySQL** (`mysql2/promise` in `src/server/db/pool.ts`), NOT PostgreSQL. All DDL must use MariaDB InnoDB syntax (`VARCHAR(36)`, `DATETIME`, `ENUM`, `utf8mb4_unicode_ci`).
  - No outbound `MdiDiet` account-linking adapter or link tracking table exists today.
- **Alternatives Considered**: Calling `MdiDiet` directly inline from UI actions without an outbox/link table was rejected because network outages would either drop patient links silently or block clinical patient registration.

## 2. Entity Mapping (`Nutrishift-Portal` `Patient` → `MdiDiet` `customers`)

- **Decision**: Map each `Nutrishift-Portal` `Patient` (including linked family members) 1-to-1 to an `MdiDiet` `customers` record, keyed externally by `(tenant_id, 'nutrishift_portal', patientId)` inside a new `external_customer_links` table in `MdiDiet`.
- **Rationale**:
  - In `MdiDiet` (`src/models/Schema.ts`), `customers` is the clinical/diet entity referenced by `patientAssessments`, `patientHistory`, `nutritionalRequirements`, `dayMealPlans`, `customerDietCycles`, `visits`, and `invoices`.
  - `MdiDiet`'s existing `externalIdentities` table has a non-null foreign key to `users.id` (Clerk staff/tenant logins), not `customers.id`.
  - `Nutrishift-Portal` family members (`Spouse`, `Child`, `Parent`) frequently share the primary `Customer`'s `email` and `mobile` (`src/actions/admin.ts`, `apply-as-patient.action.ts`). Matching by `email` or `phone` in `MdiDiet` would overwrite parent/child records with one another. Keying strictly on `patientId` prevents family collisions while preserving `customerId`, `familyRole`, and `primaryPatientId` metadata.
- **Alternatives Considered**: Mapping Portal `Customer` only to `MdiDiet` `customers` was rejected because `MdiDiet` stores clinical nutrition assessments per person, whereas Portal `Customer` is only a shared household billing/auth wrapper.

## 3. All Patient Creation & Update Entry Points

- **Decision**: Integrate `enqueuePatientExternalSync` cleanly across all 4 patient creation paths, profile updates, and ERPNext webhooks:
  1. `registerPatientProfileAction` (`src/modules/patients/application/register-patient-profile.action.ts`)
  2. `applyAsPatientAction` (`src/modules/patients/application/apply-as-patient.action.ts`)
  3. `resolveAssessmentConflictAction` (`src/modules/assessments/application/resolve-conflict.action.ts`)
  4. `syncMemberWithERPNext` (`src/lib/erpnext/services.ts` — invoked by `createWalkInPatientAction` and `public-booking.ts`)
  5. `updatePortalProfile` (`src/modules/patients/application/portal-profile.service.ts`) — emits `patient.updated`
  6. `POST /api/webhooks/erpnext` (`src/app/api/webhooks/erpnext/route.ts`) — safety net for direct ERPNext `Patient` creation/edits
- **Rationale**: Code search for `createPatient` and `syncMemberWithERPNext` proved that hooking only `registerPatientProfileAction` would miss walk-ins, self-service portal activations, public bookings, and conflict resolutions. Additionally, refactoring `syncMemberWithERPNext` to delegate Patient `POST` calls to `ERPNextPatientGateway` eliminates duplicated raw ERPNext patient creation code.
- **Alternatives Considered**: Relying solely on ERPNext webhooks was rejected because webhooks can be delayed or unconfigured in local dev environments, whereas combining application-level enqueueing with webhook safety-net + idempotency gives immediate UX feedback and full coverage.

## 4. Dynamic Multi-Tenant Configuration & Port/Registry Pattern

- **Decision**: Implement `ExternalPatientSyncPort` + self-registering `ExternalSyncAdapterRegistry` (`src/modules/integrations/`) and resolve per-tenant target endpoints dynamically from `tenant_external_targets` in MariaDB with `secret_env_key` indirection.
- **Rationale**:
  - Satisfies Constitution Principle II (no hardcoded URLs, timeouts, secrets, or tenant IDs) and Principle V (`Open/Closed` + `Dependency Inversion`), matching `ProviderAdapterRegistry` in `src/modules/communications/infrastructure/provider-adapter.registry.ts`.
  - `.dependency-cruiser.cjs` isolates `workflows`, `communications`, and `notifications`; placing integration orchestration in `src/modules/integrations/` keeps domain boundaries clean without circular imports.
  - Keeping secrets in `.env` referenced by `secret_env_key` avoids plaintext secrets in SQL while enabling multiple tenants to point to distinct `MdiDiet` tenant IDs (`target_tenant_id`) or base URLs dynamically.
- **Alternatives Considered**: Hardcoding a single `MDIDIET_API_BASE_URL` and `MDIDIET_DEFAULT_TENANT_ID` directly inside the adapter was rejected because it prevents multi-tenant SaaS scaling and violates Principle II.

## 5. `MdiDiet` Security, PostgreSQL `FORCE RLS` & Middleware Bypass

- **Decision**:
  1. Add `withSystemTenantTransaction(tenantId, handler)` to `MdiDiet` (`src/shared/tenancy/with-tenant-transaction.ts`) that verifies the tenant exists in `tenants`, opens a DB transaction, and calls `set_config('app.current_tenant_id', tenantId, true)`.
  2. Add `external_customer_links` in `MdiDiet/src/models/Schema.ts` (including `tenantId`) so `npm run db:migrate` (`src/infrastructure/db/migrate.ts`) automatically enables `FORCE ROW LEVEL SECURITY`.
  3. Bypass `intlMiddleware` for `/api/integrations` in `MdiDiet/src/middleware.ts` to prevent `Accept-Language`-triggered 307 redirects on S2S `POST` calls.
  4. Enforce `enforceApiRateLimit` (`src/config/rate-limit.ts`), replay-window validation (`X-Nutrishift-Timestamp`), constant-time HMAC-SHA256 verification (`Env.NUTRISHIFT_SYNC_SECRET` via `@t3-oss/env-nextjs`), and `webhook_events` deduplication.
- **Rationale**: Inspection of `MdiDiet/src/infrastructure/db/migrate.ts` confirmed every table with `tenant_id` has `FORCE ROW LEVEL SECURITY` (`tenant_id = current_setting('app.current_tenant_id', true)`), and `MdiDiet/src/middleware.ts` routes unmatched requests through `next-intl`. Failing to address either would cause runtime DB policy rejections or HTTP redirects in production.

## 6. Field Mapping & Error Taxonomy

- **Decision**:
  - Map `Nutrishift-Portal` `sex: 'Male' | 'Female' | 'Other'` → `MdiDiet` `'male' | 'female' | 'other'`; `governorate` → `state`; `mobile` → `phone`; `dob` (`YYYY-MM-DD`) → ISO date parsed to `Date`; single-word `fullName` → configurable neutral `lastName` fallback constant (`EXTERNAL_SYNC_CONFIG.mdidiet.singleNameLastNamePlaceholder`) so `MdiDiet`'s `lastName.min(1)` constraint succeeds deterministically.
  - Classify failures into `TransientSyncError` (5xx/timeout → exponential backoff), `RateLimitSyncError` (429 → deferred `Retry-After` delay, never immediate retry), and `PermanentSyncError` (4xx/config → BullMQ `UnrecoverableError` + persisted `failed` status).
