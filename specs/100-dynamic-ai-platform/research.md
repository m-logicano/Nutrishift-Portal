# Phase 0 Research: Dynamic Multi-Tenant AI Platform & Workflow Integration

**Feature**: `100-dynamic-ai-platform` | **Date**: 2026-12-06 | **Spec**: [spec.md](spec.md)

---

## 1. Current State & Codebase Audit Findings

Inspection of `src/modules/ai/`, `src/modules/communications/`, `src/modules/tenants/`, `src/modules/investigations/`, `src/modules/service-reports/`, `src/modules/workflows/`, `src/server/db/`, `.dependency-cruiser.cjs`, and `src/config/` surfaced seven concrete gaps and hazards:

1. **No AI Credential Vault or Dynamic Providers (`src/modules/ai/`)**:
   - `src/modules/ai/gemini.ts` and `src/modules/ai/structured-extractor.ts` read `process.env.GEMINI_API_KEY` directly; `gemini.ts` hardcodes `'gemini-3.8-flash'`.
   - `ai_extraction_profiles` (`src/server/db/migrations/047-create-investigations-tables.sql`) is locked to `provider ENUM('google_gemini')` and stores only model/prompt settings, with zero encrypted API credentials, provider schemas, or tenant/shared account assignments.
   - `structured-extractor.ts` couples `src/modules/ai` to `@/config/diagnostics`.
2. **Incomplete Consumer Profile Resolution**:
   - `investigations` (`extract-investigation.use-case.ts`) calls `aiExtractionProfileRepository.resolveActiveProfile`.
   - `service-reports` (`extract-service-report.service.ts`) omits `profile` and `tenantId`, falling back to `DIAGNOSTICS_CONFIG.ai.extractionModel`.
   - `src/app/api/ai/consult/route.ts` calls `gemini.ts` directly without tenant resolution.
3. **Migration List Hazard in `src/server/db/seed-platform-defaults.ts`**:
   - Two `047-*` files exist in `src/server/db/migrations/`: `047-create-investigations-tables.sql` (pure `CREATE TABLE IF NOT EXISTS`) and `047-sync-assessment-form-schemas.sql` (plus data-mutating form migrations `048`–`052`, e.g., `050` deletes/overwrites `assessment_forms`). Appending a blind range would overwrite live assessment schemas.
   - `parseSqlStatements` splits SQL strictly on `/;\s*(?:\r?\n|$)/`, prohibiting stored-procedure `DELIMITER //` blocks.
4. **Dormant Workflow Worker & Job Name Mismatch**:
   - `startWorkflowWorker()` (`src/modules/workflows/infrastructure/worker.ts`) is never invoked inside `src/lib/queue/workers.ts`.
   - `OutboxPollerService` dispatches `job.name === 'workflow.execute'`, whereas `worker.ts` only checks `'execute-workflow-instance'`.
   - `bootstrapAllWorkflowActions()` only ran in worker startup (`workers.ts`), leaving Next.js SSR pages and API routes without guaranteed workflow registry hydration.
5. **Unsecured Workflow Routes & Untrusted `x-tenant-id` Header**:
   - `TenantResolverService.resolveFromRequest()` (`src/modules/tenants/application/tenant-resolver.service.ts:91`) honors raw `x-tenant-id` request headers.
   - `/api/workflows/route.ts`, `/api/workflows/[workflowId]/route.ts`, `/admin/workflows/page.tsx`, and `/admin/workflows/[workflowId]/page.tsx` lacked `requirePermission(...)` and hardcoded `'tenant-default'` (mismatching `DEFAULT_TENANT_ID=nutrishift`).
6. **Workflow Engine Parameter & Schema Limitations (`workflow-engine.service.ts`)**:
   - `WorkflowEngineService` only performed flat `$key` lookup (missing nested `$a.b` paths), did not run `actionContract.inputSchema.safeParse` to apply Zod defaults/validation before `execute(...)`, and passed an empty/incomplete `stepHistory`.
   - DB-persisted workflows (`ai.extract_structured_json`) store JSON Schemas or field descriptors, not TypeScript `z.ZodType` instances.
7. **Strict Architecture Boundaries (`.dependency-cruiser.cjs` & Rule 15)**:
   - `workflows-domain-isolation`: `^src/modules/workflows` cannot import other modules.
   - `workflow-actions-singleton-isolation`: `*workflow-actions*` may import ONLY `^src/modules/workflows/domain/contracts`.
   - Rule 15 (`architectural-errors-log.md #008`): Server Actions are strictly for mutations; client dynamic reads MUST use HTTP `GET` Route Handlers (`/api/...`) or Server Component props.

---

## 2. Architecture & Design Decisions

### Decision 1: DB Provider Blueprints + Pluggable Protocol Engine Registry
- **Decision**: Separate provider schemas/mappings in MariaDB (`ai_providers`) from four TypeScript protocol execution engines (`google_gemini`, `openai_compatible`, `anthropic_messages`, `custom_http`) registered in `AIProtocolRegistry` implementing `IAIProtocolEngine`. Use native `fetch()` for HTTP protocols and the existing `@google/genai` SDK for `google_gemini`.
- **Rationale**: Keeps the system Open/Closed (Constitution V)—adding OpenAI, OpenRouter, Groq, DeepSeek, Ollama, vLLM, Azure OpenAI, or arbitrary REST AI endpoints requires only inserting/editing a blueprint in `ai_providers` without deploying code or adding third-party SDK bloat (`openai`, `@anthropic-ai/sdk`).
- **Alternatives considered**: Hardcoded per-vendor SDK adapters (`if provider === 'groq'`). Rejected because every new vendor would require code edits, bundle growth, and redeployment.

### Decision 2: Hybrid 5-Tier Account Precedence + Explicit Shared Pool Assignments
- **Decision**: Support 4 ownership scopes on `ai_provider_accounts` (`tenant`, `shared_assigned`, `platform_global`, `user_byok`) paired with `ai_provider_account_assignments` (shared account <-> tenant mapping with `priority`, `allowed_models_json`, `daily_request_limit`, `daily_token_limit`, `monthly_token_limit`) and `ai_user_account_access`, resolved by `AIAccountResolverService` in order:
  1. `user_byok` (requesting user's personal key in tenant)
  2. `tenant` (branch-specific override matching `branchId`)
  3. `tenant` (tenant dedicated default)
  4. `shared_assigned` (authorized tenant assignment ordered by assignment priority)
  5. `platform_global` (universal platform fallback)
- **Rationale**: Covers SaaS clinic autonomy, managed shared API pools with quota guardrails, practitioner BYOK, and platform fallback in one uniform resolver while preventing cross-tenant leakage (`AccountAuthorizationError` when an unauthorized explicit `accountId` is pinned).
- **Alternatives considered**: Flat single-table `tenant_id` nullable column (as in `communication_provider_accounts`). Rejected because a single `tenant_id` column cannot assign one pooled credential to an explicit subset of clinics with per-clinic quotas and model allowlists.

### Decision 3: Reuse AES-256-GCM Vault with Immutable Ownership Scope AAD
- **Decision**: Reuse `encryptCredentials`, `decryptCredentials`, and `rotateCredentials` from `src/lib/crypto/vault.ts` (`COMMUNICATION_VAULT_KEY`) via `AIVaultAdapter` (`IAICredentialVault`), deriving AAD from `ownershipScope`: `ownerTenantId` for `'tenant' | 'user_byok'` and `'system_global'` for `'shared_assigned' | 'platform_global'`. Enforce immutability of `ownership_scope` and `owner_tenant_id` on account updates and merge partial secret rotations via `mergeRotatedCredentials`.
- **Rationale**: Reuses proven cryptographic primitives with zero key sprawl, prevents ciphertext transposition across tenants, and ensures editing non-secret metadata or a single rotated key never wipes other secret fields with `""`.
- **Alternatives considered**: Separate AI encryption env key or re-encrypting silently when ownership fields mutate. Rejected to avoid unnecessary env operational burden and accidental AAD corruption bugs.

### Decision 4: Non-Nullable `scope_tenant_key` for Routing Profiles & Pre-First-Byte 429 Failover
- **Decision**: Represent platform-wide vs. tenant routing profiles using `scope_tenant_key VARCHAR(64) NOT NULL` (`tenant_id` or `AI_CONFIG.platformScopeKey = '__platform__'`) with `UNIQUE KEY uq_ai_routing_profile (scope_tenant_key, profile_key)`. Execute ordered `ai_routing_profile_routes` in `AIGatewayService` with:
  - Provider × model capability intersection (skipping routes lacking `pdf`, `vision`, `structured_json`, or `chat_stream`).
  - Zero retries + immediate `cooldown_until` + `ai.account_rate_limited` event + failover to next route on HTTP `429`.
  - Pre-first-byte stream failover in `streamChat()` before flushing SSE bytes to the client.
  - Bounded transient retries on `5xx`/timeouts without surfacing expected domain errors (`UNREADABLE_DOCUMENT`, `EMPTY_EXTRACTION`) to Sentry.
- **Rationale**: Eliminates MariaDB's nullable-unique duplicate-row pitfall, avoids sending PDFs to vision-only OpenAI-compatible routes, prevents retry amplification on rate-limited keys, and shields patients from mid-turn failure during chat streaming.
- **Alternatives considered**: Nullable `tenant_id` in unique key or retrying `429` with exponential backoff on the same exhausted key. Rejected because MariaDB allows duplicate `(NULL, key)` rows and retrying `429` blocks latency-sensitive clinical workflows.

### Decision 5: Security Hardening Across Tenant Resolution, Mappings, URLs & RBAC
- **Decision**:
  - Introduce `resolveAuthorizedTenantId()` (`src/modules/tenants/application/resolve-authorized-tenant.ts`) rejecting unverified client `x-tenant-id` headers.
  - Validate custom endpoints/URLs with `validateAiEndpointUrl()` rejecting loopback/RFC1918/link-local metadata (`169.254.169.254`) unless `AI_ALLOW_PRIVATE_ENDPOINTS === 'true'`.
  - Block `__proto__`, `constructor`, and `prototype` segments in `mapping-evaluator.ts` and evaluate AST templates recursively (no fragile JSON string concatenation).
  - Split RBAC permissions in `src/config/permissions.ts`: Super Admin (`admin`) gets all 5 `admin:ai:*` permissions including `admin:ai:manage_providers` and `admin:ai:manage_shared_vault`; `clinic_manager` gets tenant-scoped `admin:ai:read`, `admin:ai:manage_accounts`, and `admin:ai:manage_profiles`.
- **Rationale**: Prevents SSRF, prototype pollution, cross-tenant spoofing, and clinic manager privilege escalation into cross-tenant pools.

### Decision 6: Dual Structured Output Spec + Protocol Dialect Normalization
- **Decision**: Support a discriminated `StructuredOutputSpec`: `{ kind: 'zod', schema }` (for code callers like `investigations`, `service-reports`, `generate-ast`) and `{ kind: 'json_schema', jsonSchema, fieldDescriptors? }` (validated by pure `json-schema-validator.ts` for DB-persisted workflow nodes). Apply `normalizeJsonSchemaForProtocol` inside protocol engines (enforcing `additionalProperties: false` & complete `required` on OpenAI strict `json_schema`, falling back to `json_object` when `supportsStrictJsonSchema === false`), plus `streamFormat: 'sse_json' | 'ndjson' | 'none'` for `custom_http` / Ollama.
- **Rationale**: Allows workflow authors to configure dynamic structured extraction schemas from the visual canvas while guaranteeing strict runtime validation and broad compatibility across Gemini, OpenAI, Anthropic, Groq, and local Ollama gateways.

### Decision 7: Boundary-Clean Bidirectional Workflow Center Integration & Remediation
- **Decision**:
  - Place `registerAiWorkflowActions` in `src/modules/ai/application/workflow-actions.ts` importing ONLY `@/modules/workflows/domain/contracts/*`.
  - Wire storage attachment loading and `publishDomainEvent` (`IAIDomainEventPublisher`) exclusively in `src/lib/bootstrap/register-workflow-actions.ts` via idempotent `ensureWorkflowActionsBootstrapped()`.
  - Activate `startWorkflowWorker()` in `src/lib/queue/workers.ts` and accept `'workflow.execute' || 'execute-workflow-instance'` in `worker.ts`.
  - Protect workflow API/admin pages with `requirePermission('admin:settings:general')` and `resolveAuthorizedTenantId()`.
  - Upgrade `WorkflowEngineService` (`$a.b` nested resolution, `inputSchema.safeParse`, `stepHistory`), add `GET /api/workflows/catalog`, `POST /api/workflows/generate-ast`, and `ActionInspectorPanel.tsx`.
  - Serve dynamic client reads in Admin AI UI via HTTP `GET` Route Handlers (`/api/admin/ai/usage`, `/api/admin/ai/accounts/[accountId]/assignments`) per Rule 15.
- **Rationale**: Satisfies `.dependency-cruiser.cjs` isolation guarantees, eliminates Rule 15 RSC ping-pong hazards, and ensures workflow actions & triggers run cleanly in production.

### Decision 8: Clean Breaking Replacement of Legacy AI Schema & Seed Safety
- **Decision**: Drop `ai_extraction_profiles`, delete `src/modules/ai/gemini.ts` and `src/modules/ai/extraction-profile.repo.ts`, update `StructuredExtractor` to delegate via `AIGatewayService` using `AI_CONFIG`, and append ONLY `047-create-investigations-tables.sql` and `054-create-dynamic-ai-platform.sql` to `MIGRATION_FILES` in `seed-platform-defaults.ts`.
- **Rationale**: Zero legacy shims (Constitution Rule / `AGENTS.md §4`), clean removal of hardcoded Gemini coupling, and zero risk to live `assessment_forms` tables.

---

## 3. Clarification Status

All architectural and scope ambiguities were resolved prior to Phase 1:
- **Resolved**: Hybrid 5-tier account resolution (`user_byok` -> `tenant` branch -> `tenant` dedicated -> `shared_assigned` -> `platform_global`).
- **Resolved**: Clean breaking migration (`DROP TABLE IF EXISTS ai_extraction_profiles`, delete `gemini.ts` & `extraction-profile.repo.ts`).
- **Resolved**: Reuse `COMMUNICATION_VAULT_KEY` via `src/lib/crypto/vault.ts` and native `fetch()` for HTTP protocols.
- **Resolved**: Full vertical slice including Workflow Center bidirectional nodes/triggers + worker/auth fixes + nested App Router Admin AI Console.
- **Resolved**: Target MariaDB DDL avoids `DELIMITER` so `parseSqlStatements` executes cleanly.
