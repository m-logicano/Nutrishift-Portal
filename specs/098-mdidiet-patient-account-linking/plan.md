# Implementation Plan: Dynamic Patient Account Linking (Nutrishift-Portal → MdiDiet)

**Branch**: `098-mdidiet-patient-account-linking` | **Date**: 2026-12-01 | **Spec**: [specs/098-mdidiet-patient-account-linking/spec.md](spec.md)

**Input**: Feature specification from `specs/098-mdidiet-patient-account-linking/spec.md`

## Summary

Implement a dynamic, zero-hardcoding, multi-tenant outbound synchronization pipeline from `Nutrishift-Portal` (source of truth) to `MdiDiet` so every `Patient` account created or updated in Portal—including linked family members (`Customer → 1..N Patient`)—automatically provisions and links a dedicated `customers` record in `MdiDiet`. `Nutrishift-Portal` persists per-tenant bindings (`tenant_external_targets`) and per-patient sync state (`patient_external_links`) in MariaDB, dispatches work via `portal_outbox_events` and a BullMQ `external-sync` worker using a `Port` + self-registering `ExternalSyncAdapterRegistry`, and signs payloads with HMAC-SHA256 + timestamp replay protection. `MdiDiet` receives payloads at `POST /api/integrations/nutrishift/customers` (bypassing `next-intl` redirects, enforcing rate limits and HMAC verification), opens a PostgreSQL RLS-scoped `withSystemTenantTransaction(tenantId)`, and upserts `customers` + `external_customer_links` keyed strictly by `(tenant_id, provider, patientId)` so linked family members sharing an email or phone never collide.

## Technical Context

**Language/Version**: TypeScript 5.x (`strict: true`), Next.js 16 (App Router) on `Nutrishift-Portal`; Next.js (App Router) + TypeScript on `MdiDiet`
**Primary Dependencies**: Zod, `mysql2/promise`, BullMQ + `ioredis`, Node `crypto` (Portal); Drizzle ORM, `pg`, `@t3-oss/env-nextjs`, Zod (MdiDiet)
**Storage**: MariaDB/InnoDB (`tenant_external_targets`, `patient_external_links`, `portal_outbox_events`) in `Nutrishift-Portal`; PostgreSQL with `FORCE ROW LEVEL SECURITY` (`external_customer_links`, `customers`, `webhook_events`, `audit_log`) in `MdiDiet`
**Testing**: Vitest (`pnpm test`, `pnpm lint:boundaries`) in `Nutrishift-Portal`; Vitest (`npm test`) in `MdiDiet`
**Target Platform**: Node.js runtime (Next.js Server Actions / API Routes + BullMQ standalone worker process)
**Project Type**: Dual Next.js web application integration (`Nutrishift-Portal` outbound + `MdiDiet` inbound)
**Performance Goals**: Zero synchronous registration latency degradation when `MdiDiet` is slow/offline (fast-path bounded by `timeout_ms` + async BullMQ recovery); idempotent hash short-circuit eliminates duplicate HTTP calls
**Constraints**: Zero hardcoded URLs, secrets, or tenant IDs (Constitution II); MariaDB `DATETIME` formatting (`YYYY-MM-DD HH:mm:ss` Cairo time); PostgreSQL `FORCE ROW LEVEL SECURITY` (`set_config('app.current_tenant_id', ..., true)`); no `any`; functions ≤ 20 lines; HTTP 429 must defer via `Retry-After` without immediate retry loops
**Scale/Scope**: 1 MariaDB migration, 1 Portal integration module (`domain`, `application`, `infrastructure`, `adapters`), 6 patient lifecycle hooks in Portal, 1 PostgreSQL migration + `Schema.ts` extension, 1 system tenancy helper, 1 use case, and 1 API endpoint in `MdiDiet`

## Constitution Check

*GATE: Must pass before Phase 0 research. Re-check after Phase 1 design.*

- **I. Fail Loud (Never Silent Fallbacks)**: PASS — Missing `secret_env_key` targets, invalid target URLs, HTTP 4xx config/validation errors, missing `NUTRISHIFT_SYNC_SECRET`, and unknown `MdiDiet` tenants throw explicit contextual errors and record `last_error` in `patient_external_links` rather than swallowing failures.
- **II. No Hardcoded Values (Centralized Configuration & Copy)**: PASS — `EXTERNAL_SYNC_TARGETS`, timeouts, retry attempts, header names, endpoint paths, and single-word `lastName` normalization live in `src/config/integrations.ts` + `src/config/env.ts`; tenant bindings live in `tenant_external_targets`; AR/EN copy lives in `src/copy/integrations.{ar,en}.ts`; `MdiDiet` secrets/replay window live in `src/libs/Env.ts` and rate limits in `src/config/rate-limit.ts`.
- **III. Plan Before Act**: PASS — Full `spec.md`, `research.md`, `data-model.md`, `contracts/external-patient-sync.contract.ts`, and `quickstart.md` completed prior to task generation or code edits.
- **IV. Non-Destructive External Integration**: PASS — No vendor ERPNext core DocTypes are modified; `MdiDiet` extends cleanly with normalized `external_customer_links` without altering existing auth/Clerk `external_identities`.
- **V. SOLID Architecture & View-Component Separation**: PASS — `ExternalPatientSyncPort` (`domain/`) decouples orchestration (`application/`) from `MdiDietPatientSyncAdapter` via self-registering `ExternalSyncAdapterRegistry` (`infrastructure/`). `withSystemTenantTransaction` isolates RLS setup from `upsertExternalCustomerUseCase`.
- **VI. Strict Type Safety & Boundary Validation**: PASS — Zod validates env vars, DB rows, outbound payloads, adapter HTTP responses, and inbound `MdiDiet` API payloads; zero `any` types.
- **VII. Test-Driven Verification & Quality Gate**: PASS — Co-located Vitest suites planned for domain contracts, adapter HMAC/error taxonomy, orchestrator idempotency, patient hooks, and `MdiDiet` API route/use-case before running full lint, boundary, type-check, test, and build gates in both repos.

*Post-Phase 1 Re-Check*: All Phase 1 artifacts (`data-model.md`, `contracts/external-patient-sync.contract.ts`, `quickstart.md`) uphold Principles I–VII with zero violations or dependency-cruiser boundary conflicts.

## Project Structure

### Documentation (this feature)

```text
specs/098-mdidiet-patient-account-linking/
├── spec.md                                           # Feature requirements & user stories
├── plan.md                                           # This file
├── research.md                                       # Phase 0 architectural & codebase audit decisions
├── data-model.md                                     # Phase 1 MariaDB + PostgreSQL schemas & state transitions
├── quickstart.md                                     # Phase 1 verification & E2E validation guide
└── contracts/
    └── external-patient-sync.contract.ts             # Phase 1 TypeScript/Zod Port & MdiDiet DTO contracts
```

### Source Code

#### 1. `Nutrishift-Portal` (`c:\wamp64\www\Nutrishift-Portal`)

```text
src/
├── config/
│   ├── env.ts                                        # Add EXTERNAL_SYNC_ENABLED, MDIDIET_* env schemas
│   └── integrations.ts                               # EXTERNAL_SYNC_TARGETS, headers, retries, endpoint paths
├── copy/
│   ├── integrations.ar.ts                            # Arabic sync statuses & error messages
│   └── integrations.en.ts                            # English sync statuses & error messages
├── server/
│   └── db/
│       ├── migrations/
│       │   └── 053-create-external-account-links.sql # tenant_external_targets & patient_external_links
│       └── schema.ts                                 # Zod schemas & SQL constants for new tables
├── modules/
│   ├── integrations/
│   │   ├── domain/
│   │   │   ├── external-patient-sync.port.ts         # Port interface, payload schemas & error taxonomy
│   │   │   └── __tests__/
│   │   │       └── external-patient-sync.port.test.ts
│   │   ├── application/
│   │   │   ├── patient-external-sync.service.ts      # enqueuePatientExternalSync & executePatientTargetSync
│   │   │   ├── retry-patient-sync.action.ts          # Staff Server Action for manual retry
│   │   │   └── __tests__/
│   │   │       └── patient-external-sync.service.test.ts
│   │   └── infrastructure/
│   │       ├── tenant-external-target.repo.ts        # MariaDB repository for tenant_external_targets
│   │       ├── patient-external-link.repo.ts         # MariaDB repository for patient_external_links
│   │       ├── external-sync-adapter.registry.ts     # Self-registering Port adapter registry
│   │       └── adapters/
│   │           ├── mdidiet-patient-sync.adapter.ts   # HMAC-SHA256 + Zod MdiDiet client adapter
│   │           └── __tests__/
│   │               └── mdidiet-patient-sync.adapter.test.ts
│   ├── patients/
│   │   └── application/
│   │       ├── register-patient-profile.action.ts    # Enqueue sync after Patient creation
│   │       ├── apply-as-patient.action.ts            # Enqueue sync after Patient creation
│   │       └── portal-profile.service.ts             # Enqueue patient.updated after profile update
│   └── assessments/
│       └── application/
│           └── resolve-conflict.action.ts            # Enqueue sync after conflict Patient creation
├── lib/
│   ├── erpnext/
│   │   └── services.ts                               # syncMemberWithERPNext delegates Patient creation + sync
│   ├── outbox/
│   │   └── outbox-poller.service.ts                  # Route external_sync.* to getExternalSyncQueue()
│   └── queue/
│       ├── client.ts                                 # getExternalSyncQueue()
│       └── workers.ts                                # externalSyncWorker (429 delayed, 5xx backoff, 4xx unrecoverable)
└── app/
    └── api/
        └── webhooks/
            └── erpnext/
                └── route.ts                          # Safety-net outbox trigger for direct ERPNext Patient events

scripts/
└── backfill-mdidiet-patients.ts                      # Idempotent CLI backfill for pre-existing patients
```

#### 2. `MdiDiet` (`c:\wamp64\www\MdiDiet`)

```text
migrations/
└── 0022_add_external_customer_links.sql              # Drizzle migration for external_customer_links (+ RLS via migrate.ts)

src/
├── libs/
│   └── Env.ts                                        # NUTRISHIFT_SYNC_SECRET, NUTRISHIFT_SYNC_REPLAY_WINDOW_SEC
├── config/
│   └── rate-limit.ts                                 # 'integrations:nutrishift-customers' policy
├── middleware.ts                                     # Bypass next-intl for /api/integrations/*
├── models/
│   └── Schema.ts                                     # externalCustomerLinks table + unique index
├── shared/
│   └── tenancy/
│       └── with-tenant-transaction.ts                # Add withSystemTenantTransaction(tenantId, handler)
├── modules/
│   └── customers/
│       └── application/
│           └── use-cases/
│               └── upsert-external-customer.ts       # Idempotent link lookup + customer create/update + auditLog
└── app/
    └── api/
        └── integrations/
            └── nutrishift/
                └── customers/
                    ├── route.ts                      # Rate-limit, timestamp + HMAC verify, webhookEvents dedup, upsert
                    └── route.test.ts                 # Integration/unit tests for auth, family dedup, idempotency
```

**Structure Decision**: Cleanly splits outbound orchestration into a dedicated `src/modules/integrations/` boundary in `Nutrishift-Portal` (avoiding circular dependencies under `.dependency-cruiser.cjs`) and adds an isolated, RLS-compliant S2S ingestion endpoint + normalized `external_customer_links` table in `MdiDiet`.

## Complexity Tracking

> No Constitution violations; table intentionally empty.

| Violation | Why Needed | Simpler Alternative Rejected Because |
|---|---|---|
| — | — | — |
