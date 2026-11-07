# Implementation Plan: 024-enterprise-provider-vault

**Branch**: `024-enterprise-provider-vault` | **Date**: 2026-11-06 | **Spec**: [spec.md](./spec.md)

**Input**: Enterprise Provider Vault, SaaS Tenant Registry (`portal_tenants`), 80/20 Hybrid Gateway Engine, and Dispatcher Unification.

---

## Summary

Deliver a rock-solid, production-grade communications gateway and multi-tenant control plane for Nutrishift Portal. Establishes the authoritative `portal_tenants` table to cleanly decouple Next.js from ERPNext's hosting topology (supporting single-database multi-company and dedicated database-per-tenant). Implements the 80/20 Hybrid Gateway strategy (deep native adapters for WhatsApp/Twilio/Email plus universal `generic_http_sms` for local telcos). Unifies all outbound dispatches through a single vault-aware service, eliminates the legacy split-brain dispatcher, and normalizes message schemas with compound indexes.

---

## Technical Context

**Language/Version**: TypeScript 5.x, Next.js 16 (App Router), React 19

**Primary Dependencies**: `mysql2/promise` (MariaDB), BullMQ 6.x, Zod 4.x, AES-256-GCM via `node:crypto`

**Storage**: MariaDB
- `portal_tenants` (NEW — SaaS control plane & topology bridge)
- `communication_provider_accounts` (EXTENDED with optional `branch_id`, update/delete operations)
- `communication_messages` (NORMALIZED with `body TEXT NULL` and compound index)

**Testing**: Vitest 5.x — existing 46 communications tests preserved with zero regressions; comprehensive new test suites added for tenants, seeder, repo extensions, and generic HTTP adapter.

**Target Platform**: Linux VPS / Local WAMP

**Performance Goals**: Tenant message audit ledger queries execute in <10ms via `idx_tenant_created` (no filesort).

**Scale/Scope**: Designed to support 100+ multi-tenant clinic accounts and >10M outbound communication records with sub-millisecond B-tree lookups.

---

## Constitution Check

*Checked against `constitution.md` v1.0.1.*

| Principle | Status | Notes |
|---|---|---|
| **I. Fail Loud** | ✅ PASS | Seeder throws loud if `COMMUNICATION_VAULT_KEY` missing; vault throws on tampered ciphertext; resolver throws if tenant inactive |
| **II. No Hardcoded Values** | ✅ PASS | Eliminates `'clinic_main'`; establishes `DEFAULT_TENANT_ID` in `src/config/tenants.ts`; all provider field definitions in `PROVIDER_FIELD_SCHEMAS`; env vars drive seeder |
| **III. Plan Before Act** | ✅ PASS | This comprehensive plan |
| **IV. Non-Destructive Integration** | ✅ PASS | Zero mutations to ERPNext core DocTypes; MariaDB `ALTER TABLE` is non-destructive |
| **V. SOLID & View Separation** | ✅ PASS | `ProviderAccountForm` renders dynamically from schemas; `GenericHttpSmsAdapter` adheres to OCP and `IChannelAdapter`; contracts decoupled from `specs/` |
| **VI. Type Safety** | ✅ PASS | `strict: true`, exhaustive type validation with Zod on all database and HTTP boundaries |
| **VII. Test Gate** | ✅ PASS | All existing 46 tests pass; new unit and contract tests written alongside implementation |

---

## Project Structure

### Documentation (this feature)

```text
specs/024-enterprise-provider-vault/
├── plan.md              ← this master plan
├── spec.md              ← feature specification (6 user stories, 10 FRs)
├── research.md          ← 8 architectural decisions with rationale
├── data-model.md        ← entity relationships and database schemas
├── quickstart.md        ← 6 runnable validation scenarios
└── contracts/
    ├── tenant-resolver.contract.ts
    ├── provider-field-schemas.contract.ts
    ├── generic-http-adapter.contract.ts
    ├── provider-account-repo.contract.ts
    ├── seeder.contract.ts
    └── dispatcher-unification.contract.ts
```

### Source Code (affected files)

```text
src/
├── modules/
│   ├── tenants/                              NEW MODULE
│   │   ├── domain/
│   │   │   ├── tenant.types.ts
│   │   │   └── contracts/tenant-resolver.ts
│   │   ├── infrastructure/
│   │   │   └── tenant.repo.ts
│   │   └── application/
│   │       └── tenant-resolver.service.ts
│   │
│   └── communications/
│       ├── domain/
│       │   ├── provider-field-schemas.ts     NEW — 80/20 hybrid schemas
│       │   ├── provider-account.types.ts     MODIFY — add GenericHttpConfigSchema
│       │   └── contracts/                    NEW DIRECTORY (moved from specs/)
│       │       ├── channel-adapter.ts
│       │       ├── communication-service.ts
│       │       ├── provider-vault.ts
│       │       └── chat-service.ts
│       ├── infrastructure/
│       │   ├── adapters/
│       │   │   └── generic-http.adapter.ts   NEW — universal REST SMS gateway
│       │   ├── provider-adapter.registry.ts  MODIFY — register genericHttpSmsAdapter
│       │   └── provider-account.repo.ts      MODIFY — update/delete, branch_id, leak fix
│       └── dispatcher.ts                     DELETE — legacy split-brain file
│
├── server/db/
│   ├── schema.ts                             MODIFY — add PortalTenantEntitySchema & body column
│   ├── seed-platform-defaults.ts             NEW — idempotent platform & tenant seeder
│   └── migrations/
│       ├── 024-create-portal-tenants.sql     NEW — portal_tenants DDL
│       └── 024-add-message-body-and-index.sql NEW — body column, index & backfill
│
├── lib/queue/
│   └── workers.ts                            MODIFY — route via communicationService
│
├── actions/
│   └── communications.ts                     MODIFY — add update/delete actions, resolve real tenant
│
├── components/communications/
│   └── ProviderAccountForm.tsx               MODIFY — dynamic field renderer from schemas
│
└── views/communications/
    └── ProviderAccountsView.tsx              MODIFY — add Edit & Delete card actions, clean tenant prop

test/
├── modules/tenants/
│   └── tenant-resolver.test.ts               NEW — tests Single-DB & Dedicated-DB resolution
├── modules/communications/
│   ├── provider-vault.test.ts                MODIFY — Tier 4 platform global resolution & Tier 1 doctor BYOK precedence
│   ├── provider-account-seeder.test.ts       NEW — seeder idempotency & env bridge
│   ├── provider-account-edit-delete.test.ts  NEW — update credentials & deletion
│   └── generic-http-adapter.test.ts          NEW — template interpolation & response evaluation
```

---

## Phase 0: Research
Completed. See [`research.md`](./research.md).

---

## Phase 1: Design & Contracts
Completed. See [`data-model.md`](./data-model.md) and [`contracts/`](./contracts/).

---

## Implementation Order (Phased Delivery for `/speckit-tasks`)

### Phase 1: Core Foundation & Data Migrations
- **T1**: Create SQL migration scripts (`024-create-portal-tenants.sql`, `024-add-message-body-and-index.sql`).
- **T2**: Update `src/server/db/schema.ts` with `PortalTenantEntitySchema`, `body` column, and compound indexes.
- **T3**: Relocate contracts from `specs/017-.../contracts/` to `src/modules/communications/domain/contracts/`.
- **T4**: Fix heap memory leak guard in `provider-account.repo.ts` and `communication-message.repo.ts`.

### Phase 2: SaaS Tenant Registry & Resolver
- **T5a**: Define tenant domain models and contracts in `src/modules/tenants/domain/tenant.types.ts` and `contracts/tenant-resolver.ts`.
- **T5b**: Implement `TenantRepository` in `src/modules/tenants/infrastructure/tenant.repo.ts`.
- **T6**: Implement `TenantResolverService` in `src/modules/tenants/application/tenant-resolver.service.ts`.
- **T7**: Unit test `tenant-resolver.test.ts` verifying both Single-DB and Dedicated-DB resolution.

### Phase 3: Platform Default Seeder
- **T8**: Implement `src/server/db/seed-platform-defaults.ts` (seeds `'nutrishift'` tenant + Tier 4 platform provider accounts from `.env`).
- **T9**: Add `seed:comms` script to `package.json`.
- **T10**: Unit test `provider-account-seeder.test.ts` verifying idempotency and env skipping.

### Phase 4: 80/20 Hybrid Gateway & Dispatcher Unification
- **T11**: Implement `GenericHttpSmsAdapter` in `src/modules/communications/infrastructure/adapters/generic-http.adapter.ts`.
- **T12**: Register `genericHttpSmsAdapter` in `provider-adapter.registry.ts`.
- **T13**: Unit test `generic-http-adapter.test.ts` verifying tag interpolation (`{{destination}}`, `{{body}}`) and response evaluation.
- **T14**: Update `src/lib/queue/workers.ts` to dispatch via `communicationService.sendMessage()`.
- **T15**: Delete legacy `src/modules/communications/dispatcher.ts`.

### Phase 5: Provider Account Management & Dynamic UI
- **T16**: Add `updateAccount()`, `deleteAccount()`, and `branch_id` support to `provider-account.repo.ts`.
- **T17**: Define `PROVIDER_FIELD_SCHEMAS` in `src/modules/communications/domain/provider-field-schemas.ts`.
- **T18**: Implement `updateProviderAccountAction` and `deleteProviderAccountAction` in `actions/communications.ts`.
- **T19**: Refactor `ProviderAccountForm.tsx` to render dynamically from `PROVIDER_FIELD_SCHEMAS`.
- **T20**: Update `ProviderAccountsView.tsx` and `page.tsx` with Edit/Delete actions and real tenant resolution (no `'clinic_main'`).
- **T21**: Unit test `provider-account-edit-delete.test.ts`.

### Phase 6: Final Verification Gate
- **T22**: Execute complete quality gate `pnpm lint && pnpm type-check && pnpm test && pnpm build` to confirm 100% pass with zero warnings.
