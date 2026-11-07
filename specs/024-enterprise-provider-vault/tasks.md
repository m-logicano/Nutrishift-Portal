# Tasks: 024-enterprise-provider-vault

**Input**: Design documents from `/specs/024-enterprise-provider-vault/`  
**Prerequisites**: `plan.md`, `spec.md`, `research.md`, `data-model.md`, `contracts/`  
**Target Verification**: `pnpm lint && pnpm type-check && pnpm test && pnpm build`  

---

## Format: `- [ ] [TaskID] [P?] [Story?] Description with exact file path`

- **[P]**: Can run in parallel (different files, no shared mutable state)
- **[Story]**: User story identifier (`[US1]`, `[US2]`, `[US3]`, `[US4]`, `[US5]`, `[US6]`)
- Every task includes an explicit, unambiguous file path

---

## Phase 1: Setup (Shared Infrastructure & Migrations)

**Purpose**: Database schema DDL migrations, contract relocation out of `specs/`, and package script setup.

- [X] T001 [P] Create MariaDB DDL migration script for tenant registry in `src/server/db/migrations/024-create-portal-tenants.sql` creating table `portal_tenants` (`id VARCHAR(64) PRIMARY KEY`, `name VARCHAR(128) NOT NULL`, `slug VARCHAR(64) UNIQUE NOT NULL`, `backend_strategy ENUM('single_db_company', 'database_per_tenant') DEFAULT 'single_db_company'`, `erpnext_company_name VARCHAR(140)`, `erpnext_site_url VARCHAR(255)`, `erpnext_api_key_encrypted TEXT`, `erpnext_api_secret_encrypted TEXT`)
- [X] T002 [P] Create MariaDB DDL migration script for message normalization in `src/server/db/migrations/024-add-message-body-and-index.sql` adding `body TEXT NULL` and `branch_id VARCHAR(64) NULL` to `communication_messages`, compound index `idx_tenant_created (tenant_id, created_at)`, and idempotent backfill query (`UPDATE communication_messages SET body = error_message, error_message = NULL WHERE source_module = 'chat' AND error_code IS NULL`)
- [X] T003 [P] Relocate specification contracts out of `specs/` into production domain directory by creating `src/modules/communications/domain/contracts/channel-adapter.ts`, `src/modules/communications/domain/contracts/communication-service.ts`, `src/modules/communications/domain/contracts/provider-vault.ts`, and `src/modules/communications/domain/contracts/chat-service.ts`
- [X] T004 Add `"seed:comms": "tsx src/server/db/seed-platform-defaults.ts"` npm script into `package.json`

---

## Phase 2: Foundational (Entity Schemas & Memory Leak Fix)

**Purpose**: Core Zod entity schemas, contract alignments, and memory-leak write guards required before user stories begin.

**⚠️ CRITICAL**: Must complete before user story implementation begins.

- [X] T005 [P] Add `PortalTenantEntitySchema` and extend `CommunicationMessageEntitySchema` with `body: z.string().nullable().optional()` and `branch_id: z.string().max(64).nullable().optional()` in `src/server/db/schema.ts`
- [X] T006 [P] Add `branchId?: string | null` to `ProviderAccountResolutionContext` in `src/modules/communications/domain/contracts/provider-vault.ts` and `branchId?: string` to `SendMessageRequest` in `src/modules/communications/domain/contracts/communication-service.ts`
- [X] T007 [P] Fix production heap memory leak by guarding `inMemoryStore.set()` with `if (!pool)` in `src/modules/communications/infrastructure/provider-account.repo.ts` and `src/modules/communications/infrastructure/communication-message.repo.ts`
- [X] T008 Update all existing production imports in `src/modules/communications/application/provider-vault.service.ts` and `src/modules/communications/application/communication.service.ts` to reference the relocated contracts under `src/modules/communications/domain/contracts/` instead of `specs/`

**Checkpoint**: Foundation complete. Core entity schemas verified and memory leaks eliminated.

---

## Phase 3: User Story 1 - Centralized SaaS Tenant Registry & Topology Decoupling (Priority: P1) 🎯 MVP

**Goal**: Establish authoritative `portal_tenants` catalog and `TenantResolverService`, decoupling Next.js from ERPNext hosting topology and replacing all hardcoded `'clinic_main'` strings.

**Independent Test**:
Call `tenantResolverService.resolveContext('nutrishift')` on single-DB company setup → returns `companyName: "Nutrishift LLC"`. Configure a dedicated-DB tenant → returns custom site URL and decrypted API keys.

### Tests for User Story 1
- [X] T009 [P] [US1] Unit and contract tests for `TenantRepository` and `TenantResolverService` covering `single_db_company` resolution, `database_per_tenant` key decryption, and fail-loud inactive tenant exceptions in `test/modules/tenants/tenant-resolver.test.ts`

### Implementation for User Story 1
- [X] T009b [P] [US1] Define tenant domain interfaces and contracts (`PortalTenantDTO`, `TenantContext`, `ITenantRepository`, `ITenantResolverService`) in `src/modules/tenants/domain/tenant.types.ts` and `src/modules/tenants/domain/contracts/tenant-resolver.ts`
- [X] T010 [P] [US1] Implement `TenantRepository` with dual-driver support (MariaDB SQL queries and test fallback) in `src/modules/tenants/infrastructure/tenant.repo.ts`
- [X] T011 [US1] Implement `TenantResolverService` in `src/modules/tenants/application/tenant-resolver.service.ts` supporting `resolveContext(tenantId)` and `resolveFromRequest(headers)` with AES-256-GCM credential decryption using tenant ID as AAD
- [X] T012 [US1] Replace hardcoded `const tenantId = 'clinic_main'` in `src/app/admin/communications/providers/page.tsx` and `src/app/admin/communications/logs/page.tsx` with dynamic resolution from active user session tenant ID via `TenantResolverService`

**Checkpoint**: User Story 1 is functional. Multi-tenant routing is centralized and topology-agnostic.

---

## Phase 4: User Story 2 - Platform Default Seeders & Environment Bridge (Priority: P1)

**Goal**: Automatically seed default tenant `'nutrishift'` and Tier 4 platform fallback communication accounts from `.env` into MariaDB under `tenant_id = null`.

**Independent Test**:
Set `COMMUNICATION_VAULT_KEY` and `META_WHATSAPP_ACCESS_TOKEN` → run `pnpm seed:comms` → verify MariaDB contains root tenant and platform accounts → resolve account via `providerVaultService.resolveAccount()` without manual UI setup.

### Tests for User Story 2
- [X] T013 [P] [US2] Unit test verifying `seedPlatformDefaults()` idempotency, environment variable skip logic, and AES-256-GCM encryption in `test/modules/communications/provider-account-seeder.test.ts`
- [X] T014 [P] [US2] Unit test in `test/modules/communications/provider-vault.test.ts` verifying 4-tier routing: fallback resolution to Tier 4 Platform Global account when tenant has no custom keys, and precedence of Tier 1 Doctor BYOK over clinic defaults

### Implementation for User Story 2
- [X] T015 [US2] Implement standalone seeder script `src/server/db/seed-platform-defaults.ts` that executes DDL migrations, upserts default tenant `'nutrishift'`, and bridges `process.env.META_WHATSAPP_*`, `process.env.TWILIO_*`, and `process.env.RESEND_*` into encrypted `communication_provider_accounts` under `tenant_id = null`
- [X] T016 [US2] Update `src/modules/communications/application/provider-vault.service.ts` to support 4-tier precedence resolution: Tier 1 (Doctor BYOK: `tenantId` + `userId`), Tier 2 (Branch Override: `tenantId` + `branchId`), Tier 3 (Tenant Default: `tenantId`), Tier 4 (Platform Global: `null`)

**Checkpoint**: User Stories 1 & 2 complete. Fresh installations initialize with working platform accounts.

---

## Phase 5: User Story 3 - 80/20 Hybrid Gateway Engine & Universal HTTP Adapter (Priority: P1)

**Goal**: Deliver the universal `generic_http_sms` adapter allowing any local or regional SMS gateway (SMSMisr, Vodafone Egypt, STC) to be connected from the UI via template interpolation, alongside native typed providers.

**Independent Test**:
Configure a `generic_http_sms` account with custom endpoint URL, JSON headers, and body template `{"sender":"{{senderIdentity}}","mobile":"{{destination}}","text":"{{body}}"}` → dispatch SMS → verify adapter interpolates tags, executes HTTP POST, and evaluates success criteria.

### Tests for User Story 3
- [X] T017 [P] [US3] Unit and contract tests for `GenericHttpSmsAdapter` verifying template variable interpolation (`{{destination}}`, `{{body}}`, `{{senderIdentity}}`), method routing (`POST_JSON`, `POST_FORM`, `GET`), 10-second timeout enforcement, and response JSON path extraction in `test/modules/communications/generic-http-adapter.test.ts`

### Implementation for User Story 3
- [X] T018 [P] [US3] Define `GenericHttpConfigSchema` in `src/modules/communications/domain/provider-account.types.ts` with validation for `endpointUrl`, `httpMethod: z.enum(['POST_JSON', 'POST_FORM', 'GET'])`, `headersJson`, `bodyTemplate`, `successPattern`, and `messageIdPath`
- [X] T019 [P] [US3] Implement `GenericHttpSmsAdapter` with `AbortSignal.timeout(10000)` and tag interpolation in `src/modules/communications/infrastructure/adapters/generic-http.adapter.ts`
- [X] T020 [US3] Register `genericHttpSmsAdapter` in `src/modules/communications/infrastructure/provider-adapter.registry.ts` and add `'generic_http_sms'` to `PROVIDER_TYPES` in `src/config/communications.ts`
- [X] T021 [US3] Define complete 80/20 hybrid schemas in `src/modules/communications/domain/provider-field-schemas.ts` using `satisfies ProviderFieldSchemas` for all native providers plus `generic_http_sms`

**Checkpoint**: User Stories 1, 2, and 3 complete. Universal SMS integration operates without code changes.

---

## Phase 6: User Story 5 - Dispatcher Unification & Worker Consolidation (Priority: P1)

**Goal**: Eliminate the split-brain legacy dispatcher (`dispatcher.ts`) and route all background BullMQ notification workers through `communicationService.sendMessage()`.

**Independent Test**:
Queue an `appointment_reminder` notification in BullMQ → verify `workers.ts` calls `communicationService.sendMessage()` → verify delivery resolves credentials from MariaDB vault → verify legacy `dispatcher.ts` is deleted.

### Tests for User Story 5
- [X] T022 [P] [US5] Integration test verifying BullMQ worker processing of `NotificationPayload` through `communicationService.sendMessage()` in `test/modules/communications/communication-service.test.ts`

### Implementation for User Story 5
- [X] T023 [US5] Implement payload adapter mapper `notificationPayloadToSendRequest(payload, subject, body)` with tenant resolution via `DEFAULT_TENANT_ID` from `@/config/tenants` (no hardcoded `'clinic_main'`) and update `notificationWorker` in `src/lib/queue/workers.ts` to call `communicationService.sendMessage()`
- [X] T024 [US5] Delete legacy split-brain dispatcher `src/modules/communications/dispatcher.ts` and update `test/communications-dispatcher.test.ts` to test `communicationService` directly

**Checkpoint**: Outbound dispatching is consolidated. Zero references to `dispatcher.ts` remain.

---

## Phase 7: User Story 4 - Provider Account Management, Key Updates, & Doctor BYOK (Priority: P2)

**Goal**: Provide full CRUD lifecycle for provider accounts (credential rotation, account deletion, and doctor BYOK personal keys) with dynamic form rendering.

**Independent Test**:
Open provider account modal → verify fields render dynamically from `PROVIDER_FIELD_SCHEMAS` → submit new credentials → click "Edit" on account card → update secret key → verify encrypted ciphertext updates under tenant AAD.

### Tests for User Story 4
- [X] T025 [P] [US4] Unit tests for `updateAccount()`, `deleteAccount()`, and `branch_id` filtering in `test/modules/communications/provider-account-edit-delete.test.ts`

### Implementation for User Story 4
- [X] T026 [P] [US4] Add `updateAccount(input)` and `deleteAccount(id)` methods to `ProviderAccountRepository` in `src/modules/communications/infrastructure/provider-account.repo.ts` with tenant AAD re-encryption
- [X] T027 [US4] Implement `updateProviderAccountAction` and `deleteProviderAccountAction` server actions in `src/actions/communications.ts`
- [X] T028 [US4] Refactor `ProviderAccountForm.tsx` in `src/components/communications/ProviderAccountForm.tsx` to dynamically render input controls from `PROVIDER_FIELD_SCHEMAS` instead of hardcoded conditional JSX
- [X] T029 [US4] Update `ProviderAccountsView.tsx` in `src/views/communications/ProviderAccountsView.tsx` with "تعديل المفاتيح" (Edit Credentials) and "حذف الحساب" (Delete Account) actions, plus doctor BYOK view filtering

**Checkpoint**: User Story 4 complete. Full credential lifecycle and dynamic form rendering verified.

---

## Phase 8: User Story 6 - Message Schema Normalization & High-Volume Audit Trail (Priority: P2)

**Goal**: Normalize `communication_messages` with a dedicated `body` column, optimize tenant audit queries with `idx_tenant_created`, and eliminate chat message text loss.

**Independent Test**:
Send chat message → inspect MariaDB row → verify message text is in `body` and `error_message` is null. Run `EXPLAIN` query on tenant audit ledger → verify `key: idx_tenant_created` with no filesort.

### Tests for User Story 6
- [X] T030 [P] [US6] Unit test verifying `communicationMessageRepo.create()` writes to `body` column and leaves `error_message` null on success in `test/modules/communications/communication-service.test.ts`

### Implementation for User Story 6
- [X] T031 [US6] Update `communicationMessageRepo.create()` in `src/modules/communications/infrastructure/communication-message.repo.ts` to write message content into `body` column, and update `findByTenant(tenantId)` to use indexed query
- [X] T032 [US6] Refactor `getConversationsAction` and `getConversationThreadAction` in `src/actions/communications.ts` to read message content from `rec.body` instead of overloading `rec.error_message`

**Checkpoint**: User Story 6 complete. Database normalization verified.

---

## Phase 9: Polish & Final Quality Gate

**Purpose**: Repository cleanup, strict type check, linting, and full end-to-end test validation.

- [X] T033 [P] Remove any lingering references or comments referencing `'clinic_main'` across all files in `src/`
- [X] T034 Execute runnable scenarios in `specs/024-enterprise-provider-vault/quickstart.md` validating migrations, seeder, dynamic form, and BullMQ worker
- [X] T035 Execute full verification gate command `pnpm lint && pnpm type-check && pnpm test && pnpm build` and verify 100% pass with zero errors and zero warnings

---

## Dependencies & Execution Order

```mermaid
graph TD
    Phase1[Phase 1: Setup & Migrations] --> Phase2[Phase 2: Foundational Schemas]
    Phase2 --> Phase3[Phase 3: US1 - SaaS Tenant Registry]
    Phase3 --> Phase4[Phase 4: US2 - Platform Default Seeders]
    Phase4 --> Phase5[Phase 5: US3 - 80/20 Hybrid Gateway]
    Phase5 --> Phase6[Phase 6: US5 - Dispatcher Unification]
    Phase6 --> Phase7[Phase 7: US4 - Dynamic Form & BYOK CRUD]
    Phase7 --> Phase8[Phase 8: US6 - Schema Normalization]
    Phase8 --> Phase9[Phase 9: Polish & Verification Gate]
```

### Story Dependency Rules:
1. **US1 (Tenant Registry)** is the foundation for all multi-tenant routing.
2. **US2 (Platform Seeders)** depends on US1 (`portal_tenants`) and seeds default accounts.
3. **US3 (Hybrid Gateway)** depends on US2 and provides the universal adapter.
4. **US5 (Dispatcher Unification)** depends on US3 so all adapters exist before deleting `dispatcher.ts`.
5. **US4 (UI & Form)** depends on US3 (field schemas) and US1 (real tenant ID).
6. **US6 (Schema Normalization)** can be finalized after dispatcher unification.

---

## Parallel Execution Opportunities

```bash
# Phase 1 Parallel Setup:
Task T001: "024-create-portal-tenants.sql"
Task T002: "024-add-message-body-and-index.sql"
Task T003: "Relocate specs contracts to domain"

# Phase 2 Parallel Foundation:
Task T005: "PortalTenantEntitySchema in schema.ts"
Task T006: "branchId in domain contracts"
Task T007: "Memory leak guards in repositories"

# User Story Parallel Tests:
Task T009: "tenant-resolver.test.ts"
Task T013: "provider-account-seeder.test.ts"
Task T017: "generic-http-adapter.test.ts"
Task T025: "provider-account-edit-delete.test.ts"
```

---

## Implementation Strategy & MVP Checkpoint

1. **MVP Scope (Phases 1, 2, and 3)**:
   - Deploy `portal_tenants` table.
   - Run `seed:comms` to seed `'nutrishift'` and platform fallback credentials.
   - **Immediate Value**: Outbound messaging on fresh installations works immediately out-of-the-box.
2. **Incremental Delivery (Phases 4, 5, 6)**:
   - Implement `generic_http_sms` adapter.
   - Delete `dispatcher.ts` and route `workers.ts` through `communicationService`.
   - **Immediate Value**: Regional SMS gateways work from the UI; split-brain workers eliminated.
3. **Final Polish (Phases 7, 8, 9)**:
   - Dynamic form rendering, account edit/delete, message body normalization, and full gate pass.
