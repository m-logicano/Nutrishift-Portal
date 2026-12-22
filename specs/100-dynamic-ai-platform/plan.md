# Implementation Plan: Dynamic Multi-Tenant AI Platform & Workflow Integration

**Branch**: `100-dynamic-ai-platform` | **Date**: 2026-12-06 | **Spec**: [specs/100-dynamic-ai-platform/spec.md](spec.md)

**Input**: Feature specification from `/specs/100-dynamic-ai-platform/spec.md`

---

## Summary

Replace the hardcoded, Gemini-only, env-key AI implementation (`src/modules/ai/gemini.ts`, `ai_extraction_profiles`, direct `process.env.GEMINI_API_KEY` calls, and missing credential/tenant management) with a schema- and config-driven **Dynamic Multi-Tenant AI Platform**:

1. **Database-Driven Provider Blueprints (`ai_providers`) & Pluggable Protocol Engines (`AIProtocolRegistry`)**: Dynamically store credential field schemas, model config schemas, request/response/error/discovery mappings, and model capability catalogs executed across `google_gemini` (`@google/genai`), `openai_compatible`, `anthropic_messages`, and `custom_http` (native `fetch()`).
2. **Encrypted Multi-Tenant Account Vault & Shared Pool Assignments (`ai_provider_accounts`, `ai_provider_account_assignments`, `ai_user_account_access`)**: Encrypt credentials via `src/lib/crypto/vault.ts` (AES-256-GCM with immutable `ownership_scope` AAD), enforce partial secret rotation (`mergeRotatedCredentials`), and resolve accounts in 5 tiers (`user_byok` -> `tenant` branch -> `tenant` dedicated -> `shared_assigned` -> `platform_global`).
3. **Capability-Based Fallback Routing, 429 Cooldown & Unified Consumer Gateway (`AIGatewayService`, `ai_routing_profiles`, `ai_usage_stats`)**: Intersect provider × model capabilities (e.g., skipping image-only routes when `application/pdf` is present), fail fast with immediate `cooldown_until` failover on HTTP `429` (including pre-first-byte SSE failover), normalize JSON Schemas across protocols, track hourly token/cost metrics, and migrate `/api/ai/consult`, `investigations`, and `service-reports`.
4. **Security Hardening & Nested Bilingual Admin Console**: Enforce `resolveAuthorizedTenantId()` (no untrusted raw `x-tenant-id` header spoofing), SSRF URL guards (`validateAiEndpointUrl`), prototype-pollution-safe mapping compilation, split RBAC permissions (`admin:ai:manage_providers` / `admin:ai:manage_shared_vault` vs. tenant-scoped `admin:ai:manage_accounts`), Server Actions for mutations + HTTP `GET` Route Handlers per Rule 15, and nested routes under `/admin/ai/*` styled with Nutrishift's light clinical theme (`#1C3B2B` / `#C59B48`).
5. **Bidirectional Workflow Center Integration & Worker Activation**: Add AI workflow actions (`ai.generate_text`, `ai.extract_structured_json`, `ai.classify_and_route`) and `ai.*` triggers while honoring `.dependency-cruiser.cjs` isolation, activate `startWorkflowWorker()` in `src/lib/queue/workers.ts`, align `workflow.execute` / `execute-workflow-instance` job names, guard `/api/workflows/*` & `/admin/workflows/*`, upgrade `WorkflowEngineService` (`$a.b` nested lookup + `inputSchema.safeParse` + `stepHistory`), and add `ActionInspectorPanel` + `POST /api/workflows/generate-ast`.

---

## Technical Context

**Language/Version**: TypeScript 5.x (`strict: true`), Next.js `16.4.6` (App Router), React 19
**Primary Dependencies**: Zod `^4.6.7`, `@google/genai ^2.31.0`, `react-hook-form ^7.91.0`, `@hookform/resolvers ^6.0.1`, `mysql2`, `ioredis`, `bullmq`, `@sentry/nextjs`, native `fetch()`, `src/lib/crypto/vault.ts`
**Storage**: MariaDB (InnoDB `utf8mb4_unicode_ci` via `src/server/db/pool.ts`: `ai_providers`, `ai_provider_accounts`, `ai_provider_account_assignments`, `ai_user_account_access`, `ai_routing_profiles`, `ai_routing_profile_routes`, `ai_usage_stats`), Redis (AI consult quotas & BullMQ workflow queues)
**Testing**: Vitest (`environment: 'node'`, `pnpm test`), `dependency-cruiser` (`pnpm lint:boundaries`)
**Target Platform**: Node.js runtime (Next.js App Router RSC + Route Handlers + Server Actions + BullMQ workers)
**Project Type**: Next.js full-stack modular monolith web application
**Performance Goals**: Zero-retry sub-second failover on HTTP `429`; pre-first-byte failover in `/api/ai/consult` SSE; atomic hourly SQL counter upserts (`ai_usage_stats`); bounded transient retry budget (`defaultMaxTransientRetries = 2`)
**Constraints**: Zero new OpenAI/Anthropic SDK dependencies; no `any`; functions <= 20 lines; max nesting depth 3; MariaDB `YYYY-MM-DD HH:mm:ss` datetimes only; no `DELIMITER` in migrations; AR + EN copy parity; strict `.dependency-cruiser.cjs` isolation (`workflows-domain-isolation`, `workflow-actions-singleton-isolation`); Rule 15 (no Server Actions in `useEffect` reads); preserve unrelated in-progress auth/staff local edits
**Scale/Scope**: Full vertical slice across DB migration `054`, `src/config/ai.ts`, `src/copy/ai*.ts`, `src/modules/ai/*`, `src/modules/tenants`, `src/modules/investigations`, `src/modules/service-reports`, `src/modules/workflows`, `src/app/api/ai/consult`, `src/app/api/admin/ai/*`, `src/app/api/workflows/*`, `src/actions/ai.ts`, and `/admin/ai/*` nested views/modals

---

## Constitution Check

*GATE: Must pass before Phase 0 research. Re-check after Phase 1 design.*

- **I. Fail Loud (Never Silent Fallbacks)**: **PASS** — `AIGatewayService`, `AIAccountResolverService`, `dynamic-schema-compiler.ts`, and `mapping-evaluator.ts` validate schemas, credentials, URLs, and protocol responses at every boundary and throw typed domain/infra errors (`ProviderConfigError`, `AccountAuthorizationError`, `AccountQuotaExceededError`, `ProtocolExecutionError`). Expected clinical/unreadable failures never trigger Sentry; infra/429 failures fail fast and surface explicitly.
- **II. No Hardcoded Values (Centralized Configuration & Copy)**: **PASS** — All built-in provider definitions, protocol families, capability keys, execution timeouts/cooldowns, route constants, and system prompts move into `src/config/ai.ts`. `src/config/diagnostics.ts` and `src/config/investigations.ts` reference `AI_CONFIG.profileKeys.*` rather than `'gemini-3.8-flash'`. All UI strings, errors, and permission labels reside in `src/copy/ai.{ar,en}.ts`, `src/copy/settings.ts`, and `src/lib/i18n/dictionaries.ts`.
- **III. Plan Before Act**: **PASS** — Documented across [spec.md](spec.md), [research.md](research.md), [data-model.md](data-model.md), [contracts/](contracts/), and [quickstart.md](quickstart.md) prior to code edits, incorporating all 7 codebase-audit corrections.
- **IV. Non-Destructive External Integration**: **PASS** — Leaves ERPNext core schema untouched; AI vault tables reside in native Portal MariaDB (`054-create-dynamic-ai-platform.sql`), explicitly avoiding destructive `047-sync-assessment-form-schemas.sql`..`052` in `seed-platform-defaults.ts`, and replaces Portal-owned `ai_extraction_profiles` cleanly per explicit approval.
- **V. SOLID Architecture & View-Component Separation**: **PASS** — Port interfaces reside in `src/modules/ai/domain/contracts/`, protocol adapters implement `IAIProtocolEngine` via `AIProtocolRegistry` (OCP + DIP), full-screen views live under `src/views/admin/ai/` paired with Next.js App Router nested sub-routes (`/admin/ai/{providers,accounts,profiles,usage}`), and reusable dialogs reside in `src/components/ai/`.
- **VI. Strict Type Safety & Boundary Validation**: **PASS** — Strict TypeScript with zero `any`; runtime dynamic Zod compilation (`compileDynamicFieldSchema`) for dynamic provider schemas, `json-schema-validator.ts` (`validateAgainstJsonSchema`) for DB-stored workflow schemas, and `zodResolver` + `formatZodError` across all forms and Server Actions.
- **VII. Test-Driven Verification & Quality Gate**: **PASS** — Full unit + integration test plan covering domain schema/mapping engines, mocked HTTP/Gemini protocols, 5-tier resolution & tenant isolation, 429/pre-stream failover gateway, updated extractor/consult routes, and workflow DAG execution alongside `pnpm lint && pnpm type-check && pnpm lint:boundaries && pnpm test && pnpm build`.

*Post-Phase 1 Re-Check*: Verified across `data-model.md` (MariaDB non-nullable `scope_tenant_key`, `scope_profile_key`, `scope_user_key`, immutable AAD ownership scopes) and `contracts/*.contract.ts` (strict DIP boundaries and `.dependency-cruiser.cjs` compliance with zero circular or cross-module leaks).

---

## Project Structure

### Documentation (this feature)

```text
specs/100-dynamic-ai-platform/
├── spec.md                                     # Prioritized scenarios, requirements & edge cases
├── plan.md                                     # This implementation plan
├── research.md                                 # Codebase audit findings & architectural decisions
├── data-model.md                               # MariaDB DDL, Zod entities & 5-tier resolution transitions
├── quickstart.md                               # Validation scenarios & full verification commands
└── contracts/
    ├── ai-provider-blueprint.contract.ts       # Provider blueprint schema, protocol engine & repo ports
    ├── ai-account-vault.contract.ts            # Encrypted vault, 5-tier accounts & tenant assignments
    ├── ai-gateway-routing.contract.ts          # Routing profiles, execution gateway, usage & StructuredOutputSpec
    └── ai-workflow-integration.contract.ts     # Bidirectional workflow actions, triggers & catalog contracts
```

### Source Code (repository root)

```text
.env.example                                                                 # Document AI_ALLOW_PRIVATE_ENDPOINTS & optional seeder keys
src/
├── config/
│   ├── ai.ts                                                                # [NEW] Protocols, capabilities, execution limits, routes, built-in blueprints
│   ├── diagnostics.ts                                                       # Reference AI_CONFIG.profileKeys.serviceReportsInbodyOcr
│   ├── investigations.ts                                                    # Reference AI_CONFIG.profileKeys.investigationsDefault
│   ├── env.ts                                                               # Add AI_ALLOW_PRIVATE_ENDPOINTS + optional provider keys
│   └── permissions.ts                                                       # Add admin:ai:* split permissions for admin & clinic_manager
├── copy/
│   ├── ai.ar.ts                                                             # [NEW] Arabic UI labels, protocol/scope copy, errors
│   ├── ai.en.ts                                                             # [NEW] English UI labels, protocol/scope copy, errors
│   ├── ai.ts                                                                # [NEW] getAiCopy(locale)
│   ├── index.ts                                                             # Export AI copy
│   └── settings.ts                                                          # Add PERMISSION_COPY entries for admin:ai:*
├── lib/
│   ├── i18n/dictionaries.ts                                                 # Sidebar/nav translations for /admin/ai/* across all 3 dictionaries
│   ├── queue/workers.ts                                                     # Start startWorkflowWorker() in startWorkers()
│   └── bootstrap/register-workflow-actions.ts                               # Add ensureWorkflowActionsBootstrapped(), AI actions & domain event publisher
├── server/db/
│   ├── migrations/054-create-dynamic-ai-platform.sql                        # [NEW] 7 normalized tables + DROP TABLE IF EXISTS ai_extraction_profiles
│   ├── schema.ts                                                            # Replace AIExtractionProfileEntitySchema with 7 dynamic AI entity schemas
│   ├── seed-ai-defaults.ts                                                  # [NEW] Idempotent provider blueprints, env platform accounts & default profiles
│   └── seed-platform-defaults.ts                                            # Append 047-create-investigations-tables.sql & 054 only + invoke seedAiDefaults
├── modules/
│   ├── tenants/application/
│   │   └── resolve-authorized-tenant.ts                                     # [NEW] Session/host/default tenant resolution ignoring untrusted x-tenant-id
│   ├── ai/
│   │   ├── gemini.ts                                                        # [DELETE] Replaced by ClinicalConsultationService + google_gemini engine
│   │   ├── extraction-profile.repo.ts                                       # [DELETE] Replaced by AIRoutingProfileRepository
│   │   ├── structured-extractor.types.ts                                    # Widen ResolvedAIProfile from 'google_gemini' to dynamic profile metadata
│   │   ├── structured-extractor.ts                                          # Delegate to AIGatewayService; remove GEMINI_API_KEY & diagnostics coupling
│   │   ├── structured-extractor.test.ts                                     # Update tests for AIGatewayService delegation
│   │   ├── domain/
│   │   │   ├── ai-provider.types.ts                                         # [NEW] Blueprint, field descriptor, auth/request/response mapping Zod schemas
│   │   │   ├── ai-account.types.ts                                          # [NEW] Masked Account DTOs, assignments & user access types
│   │   │   ├── ai-profile.types.ts                                          # [NEW] Routing profile & fallback route types
│   │   │   ├── ai-execution.types.ts                                        # [NEW] Execution request/result, stream delta, StructuredOutputSpec
│   │   │   ├── ai.errors.ts                                                 # [NEW] ProviderConfigError, AccountAuthorizationError, Quota/Protocol errors
│   │   │   ├── dynamic-schema-compiler.ts                                   # [NEW] Runtime Zod compilation, credential hints, mergeRotatedCredentials
│   │   │   ├── json-schema-validator.ts                                     # [NEW] Workflow JSON Schema subset validator & descriptor compiler
│   │   │   ├── mapping-evaluator.ts                                         # [NEW] Safe dot-path, prototype guard, AST templates, dialect normalizer, SSRF guard
│   │   │   ├── contracts/                                                   # [NEW] Protocol, Vault, DomainEvent, Provider/Account/Profile/Usage repo ports
│   │   │   └── __tests__/                                                   # [NEW] dynamic-schema-compiler, mapping-evaluator & json-schema-validator tests
│   │   ├── infrastructure/
│   │   │   ├── vault/ai-vault.adapter.ts                                    # [NEW] Wraps src/lib/crypto/vault.ts with scope-based AAD
│   │   │   ├── protocols/
│   │   │   │   ├── ai-protocol.registry.ts                                  # [NEW] Self-contained protocol registry
│   │   │   │   ├── google-gemini.protocol.ts                                # [NEW] @google/genai protocol implementation
│   │   │   │   ├── openai-compatible.protocol.ts                            # [NEW] Native fetch + SSE + strict json_schema / json_object fallback
│   │   │   │   ├── anthropic-messages.protocol.ts                           # [NEW] Native fetch + Messages API + tool-use structured extraction
│   │   │   │   └── custom-http.protocol.ts                                  # [NEW] Declarative mapping + SSE/NDJSON/REST execution
│   │   │   ├── repos/
│   │   │   │   ├── ai-provider.repo.ts                                      # [NEW] MariaDB + bounded Vitest store
│   │   │   │   ├── ai-account.repo.ts                                       # [NEW] MariaDB + multi-tier candidate query
│   │   │   │   ├── ai-assignment.repo.ts                                    # [NEW] Shared tenant assignments & user access repo
│   │   │   │   ├── ai-routing-profile.repo.ts                               # [NEW] Profile + ordered routes repo
│   │   │   │   └── ai-usage.repo.ts                                         # [NEW] Atomic hourly upserts + quota window aggregates
│   │   │   └── __tests__/protocol-engines.test.ts                           # [NEW] Mocked SDK & fetch tests across all 4 protocol engines
│   │   └── application/
│   │       ├── ai-account-resolver.service.ts                               # [NEW] 5-tier resolution, capability intersection, pinning & quota enforcement
│   │       ├── ai-gateway.service.ts                                        # [NEW] Failover gateway, 429 cooldown, pre-stream failover, Sentry & usage
│   │       ├── ai-provider-admin.service.ts                                 # [NEW] Blueprint CRUD, secret rotation, tenant assignments, health/discovery
│   │       ├── clinical-consultation.service.ts                             # [NEW] Replaces gemini.ts for clinical chat streaming
│   │       ├── workflow-actions.ts                                          # [NEW] ai.generate_text, ai.extract_structured_json, ai.classify_and_route + triggers
│   │       └── __tests__/                                                   # [NEW] ai-account-resolver.test.ts & ai-gateway.test.ts
│   ├── investigations/
│   │   ├── application/extract-investigation.use-case.ts                    # Migrate from aiExtractionProfileRepository to AIRoutingProfileRepository
│   │   ├── application/workflow-actions.ts                                  # Update Gemini-specific label to provider-agnostic AI wording
│   │   ├── infrastructure/seeders/seed-investigations-from-hms.ts           # Delegate seeding to seed-ai-defaults.ts
│   │   └── application/__tests__/ingest-and-extract.test.ts                 # Align profile mocks/assertions with AIRoutingProfile
│   ├── service-reports/
│   │   ├── application/extract-service-report.service.ts                    # Accept tenantId + profileKey and route via AIGatewayService
│   │   └── application/__tests__/capture-service-report.test.ts             # Align with tenantId + profileKey resolution
│   └── workflows/
│       ├── application/workflow-engine.service.ts                           # Support nested $a.b vars, inputSchema.safeParse defaults & stepHistory
│       └── infrastructure/worker.ts                                         # Handle 'workflow.execute' || 'execute-workflow-instance'
├── actions/
│   ├── ai.ts                                                                # [NEW] RBAC-guarded Server Actions (mutations only) + audit logs
│   └── service-reports.ts                                                   # Pass authorized tenantId + profileKey to uploadReportDocumentAndExtract
├── app/
│   ├── api/
│   │   ├── ai/consult/
│   │   │   ├── route.ts                                                     # Resolve authorized tenantId + stream via clinicalConsultationService
│   │   │   └── __tests__/route.test.ts                                      # [NEW] Auth tenant resolution, Redis quota & streaming tests
│   │   ├── admin/ai/
│   │   │   ├── usage/route.ts                                               # [NEW] HTTP GET telemetry handler (Rule 15)
│   │   │   └── accounts/[accountId]/assignments/route.ts                    # [NEW] HTTP GET assignments handler (Rule 15)
│   │   └── workflows/
│   │       ├── route.ts                                                     # Guard with requirePermission + resolveAuthorizedTenantId + bootstrap
│   │       ├── [workflowId]/route.ts                                        # Guard with requirePermission + resolveAuthorizedTenantId
│   │       ├── catalog/route.ts                                             # [NEW] HTTP GET registered actions/triggers/AI profiles
│   │       └── generate-ast/route.ts                                        # [NEW] POST AI workflow DAG synthesis via workflow_ast_generator
│   └── admin/
│       ├── ai/
│       │   ├── layout.tsx                                                   # [NEW] Server layout with requirePermission('admin:ai:read') & sub-nav
│       │   ├── page.tsx                                                     # [NEW] Redirect to /admin/ai/accounts
│       │   ├── providers/page.tsx                                           # [NEW] RSC Providers & Blueprints
│       │   ├── accounts/page.tsx                                            # [NEW] RSC Encrypted Vault & Tenant Assignments
│       │   ├── profiles/page.tsx                                            # [NEW] RSC Capability Routing Profiles
│       │   └── usage/page.tsx                                               # [NEW] RSC Usage & Cost Telemetry
│       └── workflows/
│           ├── page.tsx                                                     # Guard with requirePermission + resolveAuthorizedTenantId
│           └── [workflowId]/page.tsx                                        # Pass serialized action catalog + active AI routing profiles
├── views/
│   ├── admin/ai/                                                            # [NEW] AIProvidersCatalogView, AIAccountsVaultView, AIRoutingProfilesView, AIUsageTelemetryView
│   └── workflows/WorkflowCanvasEditorView.tsx                               # Wire ActionInspectorPanel & AI workflow catalog
└── components/
    ├── ai/                                                                  # [NEW] AIProviderBlueprintDialog, AIAccountFormDialog, AIAccountAssignmentsDialog, AIRoutingProfileDialog
    ├── workflows/
    │   ├── ActionInspectorPanel.tsx                                         # [NEW] Dynamic inspector for AI & non-AI workflow action nodes
    │   └── JsonAstModal.tsx                                                 # Wire "Import (AI)" -> POST /api/workflows/generate-ast
    └── admin/
        ├── AdminSidebar.tsx, MobileNavDrawer.tsx                            # Add AI Platform nav entry
        └── settings/IntegrationsHealthCard.tsx                              # Add AI Platform Gateway status card -> /admin/ai/accounts
test/modules/workflows/ai-workflow-actions.test.ts                           # [NEW] End-to-end DAG execution, triggers, JSON schema validation & worker test
```

**Structure Decision**: Modular monolith feature slice centered in `src/modules/ai/` following Ports & Adapters (`domain/contracts/`, `domain/`, `infrastructure/`, `application/`), nested App Router routes under `src/app/admin/ai/*` + `src/views/admin/ai/*`, reusable forms/modals in `src/components/ai/` & `src/components/workflows/`, HTTP `GET` read handlers complying with Rule 15, and strict boundary isolation wired solely in `src/lib/bootstrap/register-workflow-actions.ts`.

---

## Complexity Tracking

| Violation / Pattern | Why Needed | Simpler Alternative Rejected Because |
|---|---|---|
| Protocol Registry + 4 Engine Adapters (`AIProtocolRegistry`, `IAIProtocolEngine`) | User requires dynamically adding arbitrary providers (`custom_http`, OpenAI-compatible, Anthropic, Gemini) via DB schema & mapping configs without deploying code | Hardcoded `switch(provider)` statements with vendor SDK imports violate OCP/DIP and cannot support user-defined REST blueprints |
| Join Tables (`ai_provider_account_assignments`, `ai_user_account_access`) instead of single `tenant_id` column | User requires shared pool accounts explicitly assigned per tenant with independent priority, allowed-model lists, and daily/monthly token limits | A single nullable `tenant_id` column can only model 1 tenant or global-to-all, never selective cross-tenant pools |
| Runtime `json-schema-validator.ts` alongside `DynamicSchemaCompiler` | DB-persisted workflow action nodes (`ai.extract_structured_json`) store JSON Schemas / field descriptors that cannot serialize TypeScript `z.ZodType` functions | Restricting extraction strictly to code-defined Zod objects would prevent workflow builders from authoring custom structured outputs in the canvas |
