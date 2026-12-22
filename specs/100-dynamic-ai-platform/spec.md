# Feature Specification: Dynamic Multi-Tenant AI Platform & Workflow Integration

**Feature Branch**: `100-dynamic-ai-platform`
**Created**: 2026-12-06
**Status**: Reviewed Plan Ready
**Input**: User requests:
1. "AI module only stores model configuration in DB, not API credentials: i need system to be dynamic scalable schema and config driven allow dynamic adding provider with their data schema and mapping and provider accounts and accounts assigned per tenant or shared"
2. "it should be also integrated with workflows be able to be used by them"
3. "review previous plan and check for mistakes or improvements"

---

## User Scenarios & Testing *(mandatory)*

### User Story 1 - Dynamic AI Provider Blueprints & Schema Registration (Priority: P1)

Super Administrators can define, inspect, update, test, and toggle AI provider blueprints directly from the Admin AI Console (`/admin/ai/providers`) without code changes or deployments. Each blueprint declaratively specifies its execution protocol family (`google_gemini`, `openai_compatible`, `anthropic_messages`, `custom_http`), required credential field schema (text, password, URL, select, boolean, number, JSON), model parameter schema, available model catalog with per-model capabilities, auth injection strategy, request/response/error/streaming dot-path mappings, and optional model-discovery mapping.

**Why this priority**: Without dynamic database-driven provider schemas and request/response mappings, adding any new provider (OpenAI, OpenRouter, Anthropic, Groq, Ollama, Azure OpenAI, or custom clinic gateways) still requires modifying application source code.

**Independent Test**: Create a custom `openai_compatible` or `custom_http` provider blueprint via `/admin/ai/providers` with custom credential fields (`apiKey`, `baseUrl`, custom header), save it, run a dry-run mapping/health test, and confirm the UI immediately renders those fields dynamically on `/admin/ai/accounts`.

**Acceptance Scenarios**:

1. **Given** an authorized Super Admin opens `/admin/ai/providers`, **When** they create a new provider blueprint with `credentialSchema`, `modelConfigSchema`, `mappingConfig` (`bearer_header` or `header_key`, request/response dot-paths, and `healthCheck`), and model capability tags (`text_completion`, `chat_stream`, `structured_json`, `vision`, `pdf`), **Then** the system validates the schemas (rejecting prototype-pollution keys and SSRF private/unsafe URLs unless explicitly permitted in env config) and persists the blueprint.
2. **Given** an existing provider blueprint is inactive or updated, **When** a Super Admin clicks **Test Mapping** or **Sync Models**, **Then** the system executes the configured probe/discovery mapping and displays live status and discovered models without persisting unverified secrets.
3. **Given** built-in seeded providers (`google_gemini`, `openai`, `openrouter`, `anthropic`, `azure_openai`, `custom_openai_compat`), **When** an operator tries to delete a built-in provider key, **Then** the system blocks deletion loudly while permitting credential field/mapping inspection or deactivation.

---

### User Story 2 - Multi-Tenant Encrypted Account Vault & Shared Pool Assignments (Priority: P1)

Administrators can create and manage AI provider credentials in an encrypted vault (`/admin/ai/accounts`), dynamically rendered from the selected provider's credential schema. Accounts support four ownership scopes: `tenant` (dedicated clinic or branch override), `shared_assigned` (platform pool explicitly assigned to authorized clinics with per-tenant priority, model allowlists, and token/request quotas), `platform_global` (universal platform fallback), and `user_byok` (practitioner/user personal key), plus optional per-user access grants (`ai_user_account_access`).

**Why this priority**: Moving credentials out of `process.env` into tenant-isolated, encrypted DB accounts—with explicit shared-pool assignment controls—solves credential management, multi-tenant billing/quota governance, and least-privilege access simultaneously.

**Independent Test**: Create a `tenant` account for Clinic A and a `shared_assigned` account assigned only to Clinic A (with daily token quota and allowed models), verify Clinic A can execute against it while Clinic B receives zero access (or `AccountAuthorizationError` when explicitly targeted), and confirm rotating a single secret field preserves untouched secret fields.

**Acceptance Scenarios**:

1. **Given** an admin selects a provider on `/admin/ai/accounts`, **When** they submit account credentials generated from the provider's dynamic Zod validator, **Then** credentials are encrypted using AES-256-GCM with tenant-bound AAD (`owner_tenant_id ?? 'system_global'`), redacted hints (e.g., `AIza••••9x2Q`) are persisted, and raw secrets never leave the server in API responses or logs.
2. **Given** a Super Admin holds `admin:ai:manage_shared_vault` and opens **Tenant Assignments** on a `shared_assigned` account, **When** they assign the account to Tenant A with `priority = 10`, `allowedModels`, `dailyTokenLimit`, and `monthlyTokenLimit`, **Then** Tenant A resolves that account inside tier 4 (`shared_assigned`), while unassigned Tenant B cannot see or invoke it.
3. **Given** a Clinic Manager holds only tenant-scoped `admin:ai:manage_accounts` (not `admin:ai:manage_shared_vault` or `admin:ai:manage_providers`), **When** they attempt to create/edit a `platform_global` or `shared_assigned` account, alter `ownership_scope`/`owner_tenant_id`, or modify another tenant's account, **Then** the action fails loud with a permission error.
4. **Given** an admin edits an existing multi-secret account and leaves a secret input blank while updating another secret or metadata field, **When** the update commits, **Then** only non-empty submitted secrets overwrite existing decrypted values (`mergeRotatedCredentials`) and untouched secrets remain intact.

---

### User Story 3 - Capability-Based Routing Profiles, Fallback Failover & Rate-Limit Cooldown (Priority: P1)

Platform consumers (`clinical_consult_chat`, `clinical_investigations_default`, `service_reports_inbody_ocr`, and workflow profiles) resolve AI execution through capability-scoped `ai_routing_profiles` (`/admin/ai/profiles`) rather than hardcoded model names. Each profile owns ordered primary and fallback routes (`ai_routing_profile_routes`), intersects provider + model capabilities against request requirements (such as `pdf` vs. `vision`-only or `structured_json`), handles HTTP 429 cooldown failover immediately without retry storms, and records hourly token/cost telemetry (`ai_usage_stats`).

**Why this priority**: Clinical extraction (especially multi-page PDFs) and live patient chat must gracefully fail over across accounts/providers on rate limits (`429`) or transient outages (`5xx`), and never route PDF files into image-only `openai_compatible` endpoints.

**Independent Test**: Configure a profile with Route 1 (primary key/provider) and Route 2 (fallback key/provider), simulate HTTP `429` on Route 1 during both structured extraction and pre-first-byte chat streaming, and verify Route 1 enters `cooldown_until`, fails over immediately to Route 2 on attempt 1, emits `ai.account_rate_limited`, and logs usage against Route 2.

**Acceptance Scenarios**:

1. **Given** a routing profile has Route 1 (`openai_compatible` vision-only model) and Route 2 (`google_gemini` PDF-capable model), **When** an extraction request carries `application/pdf`, **Then** `AIAccountResolverService` skips Route 1 via capability intersection and executes on Route 2.
2. **Given** Route 1 returns HTTP `429` before any bytes are streamed or during structured extraction, **When** `AIGatewayService` handles the error, **Then** it marks Route 1 in `cooldown_until` (`rateLimitCooldownSeconds`), emits `ai.account_rate_limited`, does NOT retry the exhausted key, and immediately fails over to Route 2.
3. **Given** both tenant override (`scope_tenant_key = tenantId`) and platform default (`scope_tenant_key = '__platform__'`) routing profiles exist, **When** a consumer executes for `tenantId`, **Then** the tenant-scoped profile takes precedence and falls back to `'__platform__'`.

---

### User Story 4 - Unified Consumption Across Clinical Extractors & Patient Chat (Priority: P2)

All existing AI callers—`src/app/api/ai/consult/route.ts` (`/ai-consult` SSE stream), `src/modules/investigations` (`extractInvestigationResult`), and `src/modules/service-reports` (`uploadReportDocumentAndExtract`)—route exclusively through `AIGatewayService` (`ClinicalConsultationService` and refactored `StructuredExtractor`). Legacy `ai_extraction_profiles`, `src/modules/ai/gemini.ts`, and `src/modules/ai/extraction-profile.repo.ts` are cleanly removed, and `/api/ai/consult` enforces authorized tenant resolution rather than trusting raw `x-tenant-id` headers.

**Why this priority**: Eliminates every direct `process.env.GEMINI_API_KEY` read and hardcoded `gemini-3.8-flash` reference across the codebase so dynamic account assignment and fallback apply universally.

**Independent Test**: Run investigation document extraction, service report InBody extraction, and `/api/ai/consult` streaming with `GEMINI_API_KEY` unset in `process.env` and credentials stored only in `ai_provider_accounts`, verifying all three succeed and preserve SSE/extraction error taxonomy.

**Acceptance Scenarios**:

1. **Given** `process.env.GEMINI_API_KEY` is unset and a valid account exists in `ai_provider_accounts`, **When** a patient chats on `/ai-consult`, **Then** `/api/ai/consult` resolves the authorized tenant safely (never trusting spoofed `x-tenant-id`), checks Redis rate quota, and streams SSE frames (`data: {"text":"..."}\n\n` ending with `data: [DONE]\n\n`).
2. **Given** a clinician uploads an investigation file or InBody report under a tenant context, **When** extraction runs, **Then** it routes through the active DB routing profile (`clinical_investigations_default` or `service_reports_inbody_ocr`) preserving the `domain` vs. `infrastructure` vs. `unexpected` Sentry boundary.

---

### User Story 5 - Bidirectional Workflow Center Integration & Worker Activation (Priority: P2)

The Workflow Center (`src/modules/workflows`) exposes AI as first-class automation primitives while preserving strict module boundaries (`workflows-domain-isolation` and `workflow-actions-singleton-isolation`):
- **Action Nodes**: `ai.generate_text`, `ai.extract_structured_json`, and `ai.classify_and_route`, configurable in the visual workflow canvas inspector (`ActionInspectorPanel`) with dynamic routing profiles, prompt templates, nested `$path` variable bindings, and schema-validated outputs merged into downstream workflow context.
- **Domain Event Triggers**: `ai.account_rate_limited`, `ai.account_health_degraded`, `ai.quota_threshold_reached`, and `ai.execution_failed` allow clinics/ops teams to trigger notifications or remediation workflows automatically.
- **AI AST Authoring**: `JsonAstModal` ("Import (AI)") calls `POST /api/workflows/generate-ast` using `workflow_ast_generator` to synthesize validated workflow DAGs using live registered action/trigger catalogs.
- **Worker & Auth Remediation**: Activate `startWorkflowWorker()` in `src/lib/queue/workers.ts`, align `OutboxPollerService` job names (`'workflow.execute'` & `'execute-workflow-instance'`), bootstrap actions on Next.js routes (`ensureWorkflowActionsBootstrapped()`), and secure `/api/workflows/*` & `/admin/workflows/*` with `requirePermission` + `resolveAuthorizedTenantId()`.

**Why this priority**: Workflow automation is a core multiplier requested by the user, and audit proved the workflow worker, auth guard, nested `$path` resolution, and inspector UI needed concrete fixes for AI automation to function end-to-end.

**Independent Test**: Execute a multi-step DAG (`ai.classify_and_route` -> `condition` on `$aiCategory` -> `ai.generate_text` -> `communications.send_whatsapp`) in automated workflow integration tests, verify nested `$a.b` variable substitution, Zod input validation, worker job dispatch, and `ai.*` trigger emission.

**Acceptance Scenarios**:

1. **Given** an authenticated workflow author opens `/admin/workflows/[workflowId]` and clicks an `Action` node, **When** they choose `ai.generate_text`, `ai.extract_structured_json`, or `ai.classify_and_route`, **Then** `ActionInspectorPanel` renders dynamically from `workflowRegistry` descriptors and active `ai_routing_profiles`, allowing `$variable` / `{{template}}` bindings and `profileKey` selection.
2. **Given** a workflow executes `ai.extract_structured_json` with DB-stored `jsonSchema` or `outputFields`, **When** the AI gateway returns structured JSON, **Then** `validateAgainstJsonSchema` validates the response at runtime and writes `{ [outputKey]: extractedObject }` into workflow `context` for nested `$output.field` branching.
3. **Given** an AI account hits HTTP `429` or crosses a quota alert threshold (`80%`/`100%`), **When** `AIGatewayService` transitions cooldown or usage thresholds, **Then** it emits `ai.account_rate_limited` or `ai.quota_threshold_reached` via `IAIDomainEventPublisher` without breaking workflow domain isolation.

---

### User Story 6 - Bilingual Usage & Quota Observability Dashboard (Priority: P3)

Clinic and Super Administrators can inspect hourly/daily/monthly token consumption, request counts, average latency, failure counts, and estimated USD spend per provider, account, model, and profile under `/admin/ai/usage` (`GET /api/admin/ai/usage`), plus quick status linkage from Admin Settings (`IntegrationsHealthCard`).

**Why this priority**: Enables cost attribution across tenants, shared pools, and workflows once execution and quotas are operational.

**Independent Test**: Trigger AI executions across two profiles and query `/admin/ai/usage` (`GET /api/admin/ai/usage`), verifying request counts, prompt/completion tokens, and estimated USD cost reflect the recorded executions with strict tenant isolation.

---

### Edge Cases

- **MariaDB `NULL` Uniqueness on Platform Profiles**: MariaDB allows duplicate `(NULL, profile_key)` rows in nullable unique constraints; `ai_routing_profiles` MUST enforce uniqueness via a non-null `scope_tenant_key` (`tenant_id` or `'__platform__'`).
- **Pre-First-Byte vs. Mid-Stream Streaming Failures**: If Route 1 returns `429`/`503` before any chunk is emitted, `streamChat()` MUST fail over transparently to Route 2; once bytes are emitted to the client stream, errors MUST emit a structured SSE error frame cleanly without crashing the HTTP response.
- **Partial Secret Rotation**: Submitting blank (`""`) password fields during account update MUST preserve existing decrypted secrets unless explicitly replaced, and `ownership_scope` / `owner_tenant_id` MUST remain immutable (since AES-256-GCM AAD binds `owner_tenant_id ?? 'system_global'`).
- **Prototype Pollution & Unsafe JSON Mapping Paths**: `getByDotPath`, `setByDotPath`, and `compileTemplateObject` MUST reject `__proto__`, `constructor`, and `prototype` segments and preserve typed values when resolving exact `"{{var}}"` nodes.
- **SSRF Protection on Dynamic Endpoints**: Custom `base_url` / health endpoints targeting loopback (`127.0.0.1`, `::1`), RFC1918 private ranges, or cloud metadata (`169.254.169.254`) MUST be blocked unless `AI_ALLOW_PRIVATE_ENDPOINTS === 'true'`.
- **Non-Strict JSON Schema Dialects**: `openai_compatible` engines using `strict: true` `json_schema` require `additionalProperties: false` and all properties listed in `required`; providers without strict support (`supportsStrictJsonSchema: false`, e.g., Ollama/Groq) MUST degrade cleanly to `json_object` + client validation.
- **Migration Safety on Live DB**: `seed-platform-defaults.ts` MUST NOT execute existing schema-overwriting migrations (`047-sync-assessment-form-schemas.sql`..`052`) when appending `047-create-investigations-tables.sql` and `054-create-dynamic-ai-platform.sql`.

---

## Requirements *(mandatory)*

### Functional Requirements

- **FR-001**: System MUST store AI provider blueprints (`ai_providers`) with JSON schemas for credentials (`credential_schema_json`), model configuration (`model_config_schema_json`), declarative protocol/auth/request/response/error/discovery mappings (`mapping_config_json`), model catalogs (`available_models_json`), and provider capabilities (`capabilities_json`).
- **FR-002**: System MUST support pluggable protocol execution engines registered via `AIProtocolRegistry` implementing `IAIProtocolEngine` (`google_gemini`, `openai_compatible`, `anthropic_messages`, `custom_http`) using native `fetch()` for HTTP protocols and already-installed `@google/genai` for Gemini.
- **FR-003**: System MUST compile dynamic Zod validation schemas at runtime from `credential_schema_json` and `model_config_schema_json` (`compileDynamicFieldSchema`) for both Admin forms and backend account mutations.
- **FR-004**: System MUST store provider account credentials (`ai_provider_accounts`) encrypted via `src/lib/crypto/vault.ts` (AES-256-GCM with tenant-isolated AAD), store only masked previews in `credential_hints_json`, preserve untouched secrets during partial secret updates, and enforce `ownership_scope`/`owner_tenant_id` immutability on updates.
- **FR-005**: System MUST support 4 account ownership scopes (`tenant`, `shared_assigned`, `platform_global`, `user_byok`), explicit tenant assignments (`ai_provider_account_assignments`) with priority, `allowed_models_json`, and daily/monthly limits, plus granular user grants (`ai_user_account_access`).
- **FR-006**: `AIAccountResolverService` MUST resolve candidate accounts using strict 5-tier precedence (`user_byok` -> `tenant` branch -> `tenant` dedicated -> `shared_assigned` -> `platform_global`), validate explicit pinned accounts (`AccountAuthorizationError`), intersect provider and model capabilities (e.g., skipping non-PDF models on `application/pdf` inputs), and filter out accounts exceeding daily/monthly quotas or inside `cooldown_until`.
- **FR-007**: `AIGatewayService` MUST execute `executeStructured` (supporting both TypeScript Zod schemas and DB JSON Schemas via `validateAgainstJsonSchema`), `executeText`, `streamChat` (with pre-first-byte failover), `testAccountConnection`, and `testProviderMapping`.
- **FR-008**: On HTTP `429` or provider quota exhaustion, `AIGatewayService` MUST fail fast on the active route (zero retries), set `cooldown_until`, emit `ai.account_rate_limited`, and fail over to the next route in `ai_routing_profile_routes`.
- **FR-009**: System MUST aggregate hourly usage metrics (`ai_usage_stats`: requests, errors, prompt/completion/total tokens, latency, estimated USD cost) keyed by tenant, account, provider, model, profile, and optional user, emitting `ai.quota_threshold_reached` when configured quota percentages (`80%`, `100%`) are crossed.
- **FR-010**: System MUST cleanly drop `ai_extraction_profiles`, delete `src/modules/ai/gemini.ts` and `src/modules/ai/extraction-profile.repo.ts`, remove `process.env.GEMINI_API_KEY` usage from `src/modules/ai`, and migrate `/api/ai/consult`, `src/modules/investigations`, and `src/modules/service-reports` to `AIGatewayService`.
- **FR-011**: System MUST protect AI endpoints against cross-tenant header spoofing (`resolveAuthorizedTenantId`), SSRF URLs (`validateAiEndpointUrl`), prototype pollution in mappings, and cross-tenant privilege escalation by separating `admin:ai:manage_providers` and `admin:ai:manage_shared_vault` (Super Admin only) from `admin:ai:manage_accounts` (clinic-scoped).
- **FR-012**: System MUST provide nested App Router Admin AI routes (`/admin/ai/providers`, `/admin/ai/accounts`, `/admin/ai/profiles`, `/admin/ai/usage`), `react-hook-form` + `zodResolver` modals styled in Nutrishift light clinical theme (`#1C3B2B`, `#C59B48`, `#FFFFFF`, `#F9F8F6`), full AR/EN copy in `src/copy/ai.{ar,en}.ts`, and HTTP `GET` Route Handlers (`/api/admin/ai/usage`, `/api/admin/ai/accounts/[accountId]/assignments`) for client dynamic reads.
- **FR-013**: System MUST register Workflow Center actions (`ai.generate_text`, `ai.extract_structured_json`, `ai.classify_and_route`) and triggers (`ai.account_rate_limited`, `ai.account_health_degraded`, `ai.quota_threshold_reached`, `ai.execution_failed`) via composition root `src/lib/bootstrap/register-workflow-actions.ts` without violating `.dependency-cruiser.cjs` isolation rules.
- **FR-014**: System MUST activate `startWorkflowWorker()` in `src/lib/queue/workers.ts`, accept both `'workflow.execute'` and `'execute-workflow-instance'` job names in `src/modules/workflows/infrastructure/worker.ts`, call `ensureWorkflowActionsBootstrapped()` in workflow/API entrypoints, and guard `/api/workflows/*` & `/admin/workflows/*` with `requirePermission('admin:settings:general')` and `resolveAuthorizedTenantId()`.
- **FR-015**: `WorkflowEngineService` MUST resolve nested `$a.b` variables recursively, validate action parameters against `actionContract.inputSchema.safeParse` before execution, and populate `stepHistory`; `WorkflowCanvasEditorView` and `JsonAstModal` MUST support `ActionInspectorPanel` + `POST /api/workflows/generate-ast`.

### Key Entities

- **`AIProvider` (`ai_providers`)**: Provider blueprint holding protocol family, credential/model schemas, protocol request/response/error/discovery mappings, model catalog, capabilities, and active flag.
- **`AIProviderAccount` (`ai_provider_accounts`)**: Encrypted credential container with ownership scope (`tenant`, `shared_assigned`, `platform_global`, `user_byok`), optional owner tenant/branch/user, masked hints, health status, `cooldown_until`, and account-wide limits.
- **`AIProviderAccountAssignment` (`ai_provider_account_assignments`)**: Join entity granting a `shared_assigned` account to a target `tenant_id` with per-tenant priority, allowed model list, and daily/monthly caps.
- **`AIUserAccountAccess` (`ai_user_account_access`)**: Granular user access grant and per-user daily/monthly token limits for an account.
- **`AIRoutingProfile` (`ai_routing_profiles`) & `AIRoutingProfileRoute` (`ai_routing_profile_routes`)**: Capability-scoped routing profile (`scope_tenant_key`, system prompt, model overrides) linked to ordered primary/fallback provider/model/optional-account routes.
- **`AIUsageStats` (`ai_usage_stats`)**: Hourly usage aggregation table tracking requests, failures, token counts, latency, and estimated USD cost across tenant/account/model/profile dimensions.

---

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: Adding a new OpenAI-compatible or custom HTTP AI provider with custom credential fields, auth headers, and JSON response dot-paths works completely through `/admin/ai/providers` and `/admin/ai/accounts` with zero source-code edits or deployments.
- **SC-002**: Zero occurrences of direct `process.env.GEMINI_API_KEY` calls or hardcoded `'gemini-3.8-flash'` remain in runtime consumers (`src/modules/ai/`, `src/modules/investigations/`, `src/modules/service-reports/`, `src/app/api/ai/consult/`).
- **SC-003**: Simulating HTTP `429` on primary Route 1 transitions `cooldown_until` and completes execution via Route 2 on the very next hop with zero redundant retries on Route 1, verified for both structured extraction and pre-first-byte SSE chat streaming.
- **SC-004**: Cross-tenant security tests confirm unauthorized tenants or unprivileged `clinic_manager` roles cannot view, assign, mutate, or execute unshared accounts or spoof `x-tenant-id` headers (100% rejection via `AccountAuthorizationError` or 403/401).
- **SC-005**: Workflow Center end-to-end integration executes `ai.classify_and_route` -> `condition` (`$aiCategory`) -> `ai.generate_text` -> `communications.send_whatsapp` reliably, including JSON Schema runtime validation and `ai.*` trigger emission.
- **SC-006**: All quality gates pass with zero errors/warnings: `pnpm lint && pnpm type-check && pnpm lint:boundaries && pnpm test && pnpm build`.

---

## Assumptions

- `COMMUNICATION_VAULT_KEY` (and optional `COMMUNICATION_VAULT_KEY_PREVIOUS`) is already configured in environment variables and compatible with `src/lib/crypto/vault.ts`.
- Pre-existing unrelated local working-tree modifications in auth/staff management files (`src/config/permissions.ts`, `src/lib/auth/*`, `src/components/admin/*`, `src/lib/i18n/dictionaries.ts`) will be preserved intact and extended cleanly.
- No new npm packages are added for OpenAI or Anthropic SDKs; native `fetch()` handles all HTTP protocol engines (`openai_compatible`, `anthropic_messages`, `custom_http`).
