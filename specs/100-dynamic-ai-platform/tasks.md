---

description: "Actionable, dependency-ordered tasks for Dynamic Multi-Tenant AI Platform & Workflow Integration"
---

# Tasks: Dynamic Multi-Tenant AI Platform & Workflow Integration

**Input**: Design documents from `/specs/100-dynamic-ai-platform/`
**Prerequisites**: `plan.md` (required), `spec.md` (required), `research.md`, `data-model.md`, `contracts/*.contract.ts`, `quickstart.md`

**Tests**: Co-located Vitest unit & integration suites (`environment: 'node'`) and `.dependency-cruiser.cjs` boundary checks are included per Constitution Principle VII (`pnpm test`, `pnpm lint:boundaries`).

**Organization**: Tasks are organized sequentially by setup, blocking foundation, prioritized User Stories (`US1`–`US6` from `spec.md`), and cross-cutting polish/verification so each increment can be built and validated independently.

## Format: `[ID] [P?] [Story?] Description with file path`

- **[P]**: Can run in parallel (different files, no dependencies on incomplete tasks)
- **[Story]**: User story label (`US1`–`US6`) on user story phases only

---

## Phase 1: Setup (Shared Configuration, Environment & Bilingual Copy)

**Purpose**: Establish centralized AI constants, env schema, RBAC permissions, and AR/EN copy dictionaries before writing database schemas, domain logic, or UI.

- [X] T001 Create `src/config/ai.ts` defining `AI_PROTOCOL_FAMILIES` (`'google_gemini' | 'openai_compatible' | 'anthropic_messages' | 'custom_http'`), `AI_CAPABILITIES` (`'text_completion' | 'chat_stream' | 'structured_json' | 'vision' | 'pdf'`), `AI_PROFILE_CAPABILITIES` (`'chat_stream' | 'structured_extraction' | 'multimodal_extraction' | 'text_completion'`), `AI_ACCOUNT_OWNERSHIP_SCOPES` (`'tenant' | 'shared_assigned' | 'platform_global' | 'user_byok'`), `AI_HEALTH_STATUSES` (`'healthy' | 'degraded' | 'failing' | 'unconfigured'`), `AI_FIELD_TYPES` (`'text' | 'password' | 'url' | 'number' | 'select' | 'boolean' | 'textarea' | 'json'`), `AI_STREAM_FORMATS` (`'sse_json' | 'ndjson' | 'none'`), and `AI_CONFIG` (`platformScopeKey: '__platform__'`, `usageNullProfileKey: '__none__'`, `usageNullUserKey: '__all__'`, `execution` timeouts/retries/fail-fast codes/`rateLimitCooldownSeconds: 60`/`quotaAlertThresholdsPct: [80, 100]`, `security` limits `maxSchemaFields: 25` & `maxStaticHeaders: 15`, `defaultSystemPrompts`, `routes`, `api`, and `builtInProviders` for `google_gemini`, `openai`, `openrouter`, `anthropic`, `azure_openai`, `custom_openai_compat`)
- [X] T002 [P] Update `src/config/diagnostics.ts` and `src/config/investigations.ts` (depends on T001) to reference `AI_CONFIG.profileKeys.serviceReportsInbodyOcr` and `AI_CONFIG.profileKeys.investigationsDefault`, removing inline `'gemini-3.8-flash'`, `defaultProvider: 'google_gemini'`, and `defaultFallbackModelName: 'gemini-2.5-flash'`
- [X] T003 [P] Add `AI_ALLOW_PRIVATE_ENDPOINTS: z.enum(['true', 'false']).default('false')` and optional platform seeder API key schemas to `src/config/env.ts` and document them in `.env.example`
- [X] T004 [P] Create bilingual AI copy modules `src/copy/ai.ar.ts`, `src/copy/ai.en.ts`, and `src/copy/ai.ts` (`getAiCopy(locale)`) covering protocols, ownership scopes, health statuses, form fields, validation errors, SSRF/quota alerts, and workflow inspector strings, and re-export from `src/copy/index.ts`
- [X] T005 [P] Add split RBAC permissions (`admin:ai:read`, `admin:ai:manage_providers`, `admin:ai:manage_accounts`, `admin:ai:manage_shared_vault`, `admin:ai:manage_profiles`) to `src/config/permissions.ts` (all 5 to `admin`; tenant-scoped `admin:ai:read`, `admin:ai:manage_accounts`, `admin:ai:manage_profiles` to `clinic_manager`) and add localized descriptions in `src/copy/settings.ts` while preserving unrelated in-progress edits

**Checkpoint**: Configuration, permissions, and AR/EN copy are centralized with zero inline magic strings.

---

## Phase 2: Foundational (Migration `054`, Domain Core, Encrypted Vault & Tenant Auth)

**Purpose**: Core SQL tables, Zod boundary schemas, domain utilities (`DynamicSchemaCompiler`, `MappingEvaluator`, `JsonSchemaValidator`), vault adapter, repository/engine ports, and anti-spoofing tenant resolver required by ALL user stories.

**⚠️ CRITICAL**: Complete this phase before starting any user story phase (`US1`–`US6`).

- [X] T006 Create `src/server/db/migrations/054-create-dynamic-ai-platform.sql` with single-line-terminated InnoDB (`utf8mb4_unicode_ci`, zero `DELIMITER //`) DDL creating: `ai_providers` (`id VARCHAR(64) PK`, `provider_key VARCHAR(64) UNIQUE NOT NULL`, `display_name VARCHAR(120) NOT NULL`, `display_name_ar VARCHAR(120) NOT NULL`, `protocol_family ENUM`, `description VARCHAR(500) NULL`, `credential_schema_json`, `model_config_schema_json`, `mapping_config_json`, `available_models_json`, `capabilities_json`), `ai_provider_accounts` (`account_name VARCHAR(140) NOT NULL`, `ownership_scope ENUM`, nullable `owner_tenant_id`/`branch_id`/`owner_user_id` `VARCHAR(64)`, `credentials_encrypted TEXT NOT NULL`, `credential_hints_json JSON NOT NULL`, `default_model VARCHAR(140) NULL`, `last_health_error VARCHAR(500) NULL`, `FK provider_id -> ai_providers(id) ON DELETE RESTRICT`), `ai_provider_account_assignments` (`UNIQUE uq_ai_account_tenant (account_id, tenant_id)`, FKs `ON DELETE CASCADE`), `ai_user_account_access` (`UNIQUE uq_ai_account_user (account_id, tenant_id, user_id)`, FK `ON DELETE CASCADE`), `ai_routing_profiles` (`scope_tenant_key VARCHAR(64) NOT NULL`, `profile_key VARCHAR(80) NOT NULL`, `UNIQUE uq_ai_routing_profile (scope_tenant_key, profile_key)`), `ai_routing_profile_routes` (`UNIQUE uq_ai_profile_route_order (profile_id, route_order)`, FKs), and `ai_usage_stats` (`scope_profile_key VARCHAR(80) NOT NULL DEFAULT '__none__'`, `scope_user_key VARCHAR(64) NOT NULL DEFAULT '__all__'`, `UNIQUE uq_ai_usage_bucket`), ending with `DROP TABLE IF EXISTS ai_extraction_profiles;`
- [X] T007 [P] Update `src/server/db/schema.ts` to remove `AIExtractionProfileEntitySchema` / `AIExtractionProfileEntity` and add strict Zod entity schemas and inferred types matching `data-model.md` (`AIProviderEntitySchema`, `AIProviderAccountEntitySchema`, `AIProviderAccountAssignmentEntitySchema`, `AIUserAccountAccessEntitySchema`, `AIRoutingProfileEntitySchema`, `AIRoutingProfileRouteEntitySchema`, `AIUsageStatsEntitySchema`)
- [X] T008 [P] Create domain schemas and error hierarchy in `src/modules/ai/domain/ai-provider.types.ts` (constraining `providerKey` `^[a-z0-9_]{2,64}$`, `AIProviderFieldDescriptorSchema`, discriminated `AIProviderAuthMappingSchema`), `src/modules/ai/domain/ai-account.types.ts` (`AIAccountDTO` omitting `credentials_encrypted`, ownership-scope refinements), `src/modules/ai/domain/ai-profile.types.ts`, `src/modules/ai/domain/ai-execution.types.ts` (`StructuredOutputSpec`), and `src/modules/ai/domain/ai.errors.ts` (`ProviderConfigError`, `AccountAuthorizationError`, `AccountQuotaExceededError`, `ProtocolExecutionError`), plus widen `ResolvedAIProfile` in `src/modules/ai/structured-extractor.types.ts` to `readonly providerKey: string`
- [X] T009 [P] Define pure domain ports matching `specs/100-dynamic-ai-platform/contracts/*.contract.ts` in `src/modules/ai/domain/contracts/ai-protocol-engine.port.ts`, `ai-vault.port.ts`, `ai-domain-events.port.ts`, `ai-provider.repo.port.ts`, `ai-account.repo.port.ts`, `ai-routing-profile.repo.port.ts`, and `ai-usage.repo.port.ts`
- [X] T010 [P] Create `src/modules/ai/domain/dynamic-schema-compiler.ts` implementing `compileDynamicFieldSchema(fields, { mode: 'create' | 'update' })` (max `AI_CONFIG.security.maxSchemaFields = 25` fields, dot-path validation, numeric/regex/enum constraints), `buildCredentialHints(fields, plaintext)`, and `mergeRotatedCredentials(fields, existingPlaintext, patch)` preserving untouched secrets when blank inputs are submitted
- [X] T011 [P] Create `src/modules/ai/domain/mapping-evaluator.ts` and `src/modules/ai/domain/json-schema-validator.ts` implementing `getByDotPath` & `setByDotPath` (rejecting `__proto__`, `constructor`, `prototype`), recursive `compileTemplateObject` (exact `"{{var}}"` typed resolution + inline string interpolation), `normalizeJsonSchemaForProtocol` (`additionalProperties: false` & complete `required`), `validateAiEndpointUrl` (blocking loopback/RFC1918/link-local `169.254.169.254` unless `AI_ALLOW_PRIVATE_ENDPOINTS === 'true'`), `validateAgainstJsonSchema`, and `buildJsonSchemaFromDescriptors`
- [X] T012 [P] Create `src/modules/ai/infrastructure/vault/ai-vault.adapter.ts` implementing `IAICredentialVault` via `encryptCredentials`, `decryptCredentials`, and `rotateCredentials` (`src/lib/crypto/vault.ts`) with deterministic scope AAD (`ownerTenantId` for `'tenant' | 'user_byok'`, `'system_global'` for `'shared_assigned' | 'platform_global'`)
- [X] T013 [P] Create `src/modules/tenants/application/resolve-authorized-tenant.ts` exposing `resolveAuthorizedTenantId()` using authenticated session/validated host/server default (`getRequiredDefaultTenantId()`), rejecting unverified client `x-tenant-id` header spoofing
- [X] T014 [P] Create domain unit test suites `src/modules/ai/domain/__tests__/dynamic-schema-compiler.test.ts`, `mapping-evaluator.test.ts`, and `json-schema-validator.test.ts` verifying dynamic Zod compilation, secret masking/partial rotation, prototype pollution guards, SSRF blocking, protocol JSON Schema normalization, and DB JSON Schema validation

**Checkpoint**: Database schema, domain contracts, pure compilers/guards, vault encryption, and authorized tenant resolution are complete and tested.

---

## Phase 3: User Story 1 - Dynamic AI Provider Blueprints & Schema Registration (Priority: P1) 🎯 MVP

**Goal**: Allow Super Admins to register, customize, test, discover models for, and toggle AI provider blueprints declaratively in MariaDB via `/admin/ai/providers`, backed by pluggable `AIProtocolRegistry` engines (`google_gemini`, `openai_compatible`, `anthropic_messages`, `custom_http`).

**Independent Test**: Run `protocol-engines.test.ts` for all 4 engines, seed the 6 built-in providers cleanly without altering `assessment_forms`, and create/test a custom HTTP/OpenAI-compatible provider blueprint under `/admin/ai/providers` verifying SSRF validation and built-in deletion protection.

### Tests for User Story 1

- [X] T015 [P] [US1] Create `src/modules/ai/infrastructure/__tests__/protocol-engines.test.ts` mocking `@google/genai` and `fetchFn` to verify text completion, structured JSON (`responseJsonSchema`, OpenAI strict `json_schema` vs `json_object`, Anthropic tool-use), multimodal image/PDF parts, `sse_json`/`ndjson` streaming, `modelsDiscovery`, and HTTP `4xx`/`429`/`5xx` error mapping across all 4 protocol families

### Implementation for User Story 1

- [X] T016 [P] [US1] Create `src/modules/ai/infrastructure/repos/ai-provider.repo.ts` implementing `IAIProviderRepository` with dual MariaDB + bounded Vitest in-memory storage, blocking deletion of rows where `is_built_in = true`
- [X] T017 [P] [US1] Create protocol engine adapters `src/modules/ai/infrastructure/protocols/google-gemini.protocol.ts` (`@google/genai`), `openai-compatible.protocol.ts` (native `fetch()` + SSE + strict `json_schema` / `json_object` fallback), `anthropic-messages.protocol.ts` (native `fetch()` + `/v1/messages` + tool-use structured output + SSE), `custom-http.protocol.ts` (declarative mappings via `mapping-evaluator.ts` supporting `streamFormat: 'sse_json' | 'ndjson' | 'none'`), and self-registering `ai-protocol.registry.ts`
- [X] T018 [US1] Create provider blueprint operations in `src/modules/ai/application/ai-provider-admin.service.ts` (depends on T010, T011, T016, T017) implementing `listProviders`, `saveProviderBlueprint` (validating credential/model schemas, prototype-safe mappings, `validateAiEndpointUrl`), `toggleProviderStatus`, `deleteCustomProvider`, `testProviderMapping`, and `syncProviderModels`
- [X] T019 [US1] Create `src/server/db/seed-ai-defaults.ts` (depends on T006, T016, T018) idempotently seeding the 6 built-in provider blueprints from `AI_CONFIG.builtInProviders`, and update `src/server/db/seed-platform-defaults.ts` to append ONLY `047-create-investigations-tables.sql` and `054-create-dynamic-ai-platform.sql` to `MIGRATION_FILES` (excluding `047-sync-assessment-form-schemas.sql`..`052`) and invoke `seedAiDefaults(tenant.id)`
- [X] T020 [US1] Create Super Admin provider Server Actions (`saveAIProviderBlueprintAction`, `toggleAIProviderStatusAction`, `testAIProviderMappingAction`, `syncAIProviderModelsAction`) in `src/actions/ai.ts` (depends on T018) guarded by `requirePermission('admin:ai:manage_providers')`, `zodResolver`/`formatZodError`, `logAudit`, and `revalidatePath(AI_CONFIG.routes.providers)`
- [X] T021 [P] [US1] Create `src/components/ai/AIProviderBlueprintDialog.tsx` (`react-hook-form` + `zodResolver`, light clinical modal theme `#1C3B2B`/`#C59B48`/`#FFFFFF`, AR/EN copy) for authoring dynamic `credentialSchema`/`modelConfigSchema` fields, `mappingConfig` (`auth`, `endpointPaths`, `requestMapping`, `responseMapping`, `healthCheck`, `modelsDiscovery`), `capabilities`, and dry-run mapping verification
- [X] T022 [US1] Create `src/app/admin/ai/layout.tsx` (enforcing `requirePermission('admin:ai:read')` with RTL/LTR sub-nav), `src/app/admin/ai/page.tsx` (redirecting to `AI_CONFIG.routes.accounts`), `src/views/admin/ai/AIProvidersCatalogView.tsx`, and `src/app/admin/ai/providers/page.tsx` (depends on T020, T021)

**Checkpoint**: User Story 1 (MVP) is complete and independently testable — admins can define, validate, seed, and test dynamic AI provider schemas and protocol mappings.

---

## Phase 4: User Story 2 - Multi-Tenant Encrypted Account Vault & Shared Pool Assignments (Priority: P1)

**Goal**: Store encrypted multi-tenant AI credentials in `ai_provider_accounts`, support dynamic credential forms rendered from `provider.credentialSchema`, enforce 5-tier candidate resolution and `shared_assigned` per-tenant quotas/model allowlists, preserve AAD immutability & untouched secrets on rotation, and separate Super Admin vault mutations from `clinic_manager` permissions.

**Independent Test**: Run `ai-account-resolver.test.ts` verifying 5-tier precedence, strict cross-tenant `AccountAuthorizationError`, capability intersection (`pdf` vs `vision`), and quota enforcement; create a `tenant` account and a `shared_assigned` account assigned only to Tenant A under `/admin/ai/accounts`, test connection (`healthy`), and rotate one secret field cleanly.

### Tests for User Story 2

- [X] T023 [P] [US2] Create `src/modules/ai/application/__tests__/ai-account-resolver.test.ts` testing 5-tier resolution (`user_byok` -> `tenant` branch -> `tenant` dedicated -> `shared_assigned` -> `platform_global`), `AccountAuthorizationError` when an unauthorized tenant pins an unshared `accountId`, capability intersection skipping vision-only routes for `pdf`, `allowed_models_json` filtering, daily/monthly account+assignment+user quotas, and `cooldown_until` exclusion

### Implementation for User Story 2

- [X] T024 [P] [US2] Create `src/modules/ai/infrastructure/repos/ai-account.repo.ts` (`IAIAccountRepository` with `formatMariaDbDatetime` and multi-tier candidate SQL queries) and `src/modules/ai/infrastructure/repos/ai-assignment.repo.ts` (`IAIAccountAssignmentRepository`, `IAIUserAccessRepository`)
- [X] T025 [US2] Create `src/modules/ai/application/ai-account-resolver.service.ts` (`AIAccountResolverService`, depends on T008, T024) implementing capability intersection (`provider.capabilities` ∩ model capabilities), pinned `explicitAccountId` authorization verification, 5-tier ordering, effective quota limit resolution, and cooldown skipping
- [X] T026 [US2] Extend `src/modules/ai/application/ai-provider-admin.service.ts` (depends on T012, T018, T024) with dynamic-schema account creation, immutable `ownership_scope` / `owner_tenant_id` enforcement on updates, `mergeRotatedCredentials` partial secret preservation, masked `credential_hints_json` generation, `deleteAccount`, `testAccountConnection` (updating `health_status` / `last_health_error` and emitting `ai.account_health_degraded` on failure), and shared tenant assignment CRUD (`assignAccountToTenant`, `revokeTenantAssignment`, `listAccountAssignments`)
- [X] T027 [US2] Extend `src/server/db/seed-ai-defaults.ts` (depends on T026) to idempotently create `platform_global` accounts from configured env vars (`GEMINI_API_KEY`, `OPENAI_API_KEY`, `OPENROUTER_API_KEY`, `ANTHROPIC_API_KEY`), skipping missing env keys cleanly without hardcoding secrets
- [X] T028 [US2] Add account & assignment Server Actions (`saveAIAccountAction`, `updateAIAccountAction`, `deleteAIAccountAction`, `testAIAccountHealthAction`, `upsertAIAccountTenantAssignmentAction`, `deleteAIAccountTenantAssignmentAction`) in `src/actions/ai.ts` enforcing `admin:ai:manage_shared_vault` for `shared_assigned`/`platform_global`/assignments and tenant ownership checks for `clinic_manager` (`admin:ai:manage_accounts`), plus create `GET /api/admin/ai/accounts/[accountId]/assignments` in `src/app/api/admin/ai/accounts/[accountId]/assignments/route.ts` per Rule 15
- [X] T029 [P] [US2] Create `src/components/ai/AIAccountFormDialog.tsx` (dynamically compiling inputs & Zod validator from the selected provider's `credentialSchema`, scope selector gated by user permissions, rate/token limits, secret-preserving edit mode) and `src/components/ai/AIAccountAssignmentsDialog.tsx` (shared pool ↔ `portal_tenants` priority, `allowedModels`, daily/monthly caps fetched via `GET /api/admin/ai/accounts/[accountId]/assignments`; both `react-hook-form` + `zodResolver` in `#1C3B2B`/`#C59B48` theme)
- [X] T030 [US2] Create `src/views/admin/ai/AIAccountsVaultView.tsx` and `src/app/admin/ai/accounts/page.tsx` (depends on T028, T029) loading tenant-visible accounts, active providers, and `tenantRepository.listActive()`

**Checkpoint**: User Stories 1 and 2 operate end-to-end — encrypted accounts can be created for any provider, assigned to tenants with quotas, tested, and rotated safely.

---

## Phase 5: User Story 3 - Capability-Based Routing Profiles, Fallback Failover & Rate-Limit Cooldown (Priority: P1)

**Goal**: Configure capability-scoped `ai_routing_profiles` with ordered fallback chains (`ai_routing_profile_routes`), execute structured extraction, text completion, and pre-first-byte failover SSE streaming via `AIGatewayService` with fast HTTP `429` cooldown transitions and atomic hourly `ai_usage_stats` tracking.

**Independent Test**: Run `ai-gateway.test.ts` verifying Route 1 -> Route 2 failover on HTTP `429` without retrying the exhausted account, `cooldown_until` assignment, pre-first-byte `streamChat` failover, bounded `503` retries, and `ai_usage_stats` upsert accuracy; configure a fallback profile in `/admin/ai/profiles`.

### Tests for User Story 3

- [X] T031 [P] [US3] Create `src/modules/ai/application/__tests__/ai-gateway.test.ts` verifying `executeStructured` (`zod` + `json_schema`), `executeText`, `streamChat` pre-first-byte failover vs mid-stream SSE error emission, zero-retry HTTP `429` cooldown + `ai.account_rate_limited` emission, bounded `5xx` transient retries, `ai_usage_stats` recording, `ai.quota_threshold_reached` alerts (`80%`/`100%`), `ai.execution_failed` when all routes exhaust, and zero credential leakage in errors/Sentry

### Implementation for User Story 3

- [X] T032 [P] [US3] Create `src/modules/ai/infrastructure/repos/ai-routing-profile.repo.ts` (`IAIRoutingProfileRepository` resolving tenant override first then `AI_CONFIG.platformScopeKey = '__platform__'` joined with ordered `ai_routing_profile_routes`) and `src/modules/ai/infrastructure/repos/ai-usage.repo.ts` (`IAIUsageRepository` atomic `INSERT ... ON DUPLICATE KEY UPDATE` keyed on `bucket_hour`, `scope_profile_key`, `scope_user_key`, plus day/month window aggregates)
- [X] T033 [US3] Create `src/modules/ai/application/ai-gateway.service.ts` (`AIGatewayService`, depends on T011, T017, T025, T032) implementing `executeStructured` (`StructuredOutputSpec`), `executeText`, `streamChat`, `testAccountConnection`, `testProviderMapping`, optional `setDomainEventPublisher(IAIDomainEventPublisher)` injection, Sentry capture strictly excluding expected domain errors (`UNREADABLE_DOCUMENT`, `EMPTY_EXTRACTION`), and atomic usage/quota threshold telemetry
- [X] T034 [US3] Extend `src/modules/ai/application/ai-provider-admin.service.ts`, `src/server/db/seed-ai-defaults.ts` (seeding the 6 default platform routing profiles under `scope_tenant_key = '__platform__'`), and `src/actions/ai.ts` (`saveAIRoutingProfileAction`, `deleteAIRoutingProfileAction` guarded by `admin:ai:manage_profiles` + tenant scope check)
- [X] T035 [P] [US3] Create `src/components/ai/AIRoutingProfileDialog.tsx` (`react-hook-form` + `zodResolver`, capability selector, prompt/temperature/timeout/retries, ordered fallback `route_order 1..N` editor) and `src/views/admin/ai/AIRoutingProfilesView.tsx` paired with `src/app/admin/ai/profiles/page.tsx`

**Checkpoint**: Full core AI gateway + fallback routing + telemetry recording operates independently for any configured profile and account hierarchy.

---

## Phase 6: User Story 4 - Unified Consumption Across Clinical Extractors & Patient Chat (Priority: P2)

**Goal**: Route `/api/ai/consult`, `investigations`, and `service-reports` exclusively through `AIGatewayService` (`ClinicalConsultationService` + refactored `StructuredExtractor`), harden `/api/ai/consult` tenant resolution via `resolveAuthorizedTenantId()`, and delete legacy `ai_extraction_profiles` code (`src/modules/ai/gemini.ts`, `src/modules/ai/extraction-profile.repo.ts`).

**Independent Test**: Run updated consumer & `/api/ai/consult` tests with `GEMINI_API_KEY` absent from `process.env`, verifying clinical chat SSE framing (`data: {"text":"..."}\n\n` ... `data: [DONE]\n\n`), untrusted `x-tenant-id` rejection, and `StructuredExtractor` error taxonomy across investigations and service-reports.

### Tests for User Story 4

- [X] T036 [P] [US4] Update `src/modules/ai/structured-extractor.test.ts`, `src/modules/investigations/application/__tests__/ingest-and-extract.test.ts`, `src/modules/service-reports/application/__tests__/capture-service-report.test.ts` (aligning profile mocks/tenant params with `AIRoutingProfile` & `tenantId`), and create `src/app/api/ai/consult/__tests__/route.test.ts` verifying `resolveAuthorizedTenantId()` ignores raw `x-tenant-id` spoofing, enforces Redis rate quota, and streams via `clinicalConsultationService`

### Implementation for User Story 4

- [X] T037 [P] [US4] Create `src/modules/ai/application/clinical-consultation.service.ts` formatting patient metrics (weight, BMI, WHtR, gender) and streaming via `aiGatewayService.streamChat` on `AI_CONFIG.profileKeys.clinicalConsultChat`, and update `src/app/api/ai/consult/route.ts` to call `resolveAuthorizedTenantId()` and `clinicalConsultationService` (preserving exact SSE contract for `AiConsultationChat.tsx`)
- [X] T038 [US4] Refactor `src/modules/ai/structured-extractor.ts` (depends on T002, T033) removing `process.env.GEMINI_API_KEY`, direct `GoogleGenAI` instantiation, and `@/config/diagnostics` coupling in favor of `aiGatewayService.executeStructured` and `@/config/ai` while preserving `StructuredExtractorDeps` and `domain / infrastructure / unexpected` Sentry taxonomy, and DELETE `src/modules/ai/gemini.ts` and `src/modules/ai/extraction-profile.repo.ts`
- [X] T039 [US4] Migrate `src/modules/investigations/application/extract-investigation.use-case.ts` (replacing `aiExtractionProfileRepository` with `aiRoutingProfileRepository`), `src/modules/investigations/infrastructure/seeders/seed-investigations-from-hms.ts` (delegating to `seed-ai-defaults.ts`), `src/modules/service-reports/application/extract-service-report.service.ts` (accepting `tenantId` & `profileKey`), and `src/actions/service-reports.ts` (passing authorized `tenantId` + `DIAGNOSTICS_CONFIG.ai.defaultProfileKey`)

**Checkpoint**: Zero hardcoded `process.env.GEMINI_API_KEY` or `gemini-3.8-flash` references remain across clinical extractors and patient AI consultation.

---

## Phase 7: User Story 5 - Bidirectional Workflow Center Integration & Worker Activation (Priority: P2)

**Goal**: Enable workflows to invoke dynamic AI nodes (`ai.generate_text`, `ai.extract_structured_json`, `ai.classify_and_route`) and subscribe to AI operational triggers (`ai.account_rate_limited`, `ai.account_health_degraded`, `ai.quota_threshold_reached`, `ai.execution_failed`) without violating `.dependency-cruiser.cjs`, activate the dormant BullMQ workflow worker with aligned job names, secure `/api/workflows/*` & `/admin/workflows/*`, upgrade `WorkflowEngineService`, and wire `ActionInspectorPanel` + AI AST generation.

**Independent Test**: Run `test/modules/workflows/ai-workflow-actions.test.ts` executing a multi-node DAG (`ai.classify_and_route` -> `condition` `$aiCategory` -> `ai.generate_text` -> `communications.send_whatsapp`), verifying JSON Schema extraction validation (`validateAgainstJsonSchema`), nested `$a.b` substitution, `inputSchema.safeParse`, `'workflow.execute'` worker execution, and `ai.*` trigger dispatch; verify `pnpm lint:boundaries` passes.

### Tests for User Story 5

- [X] T040 [P] [US5] Create `test/modules/workflows/ai-workflow-actions.test.ts` testing `ai.generate_text`, `ai.extract_structured_json` (with runtime `validateAgainstJsonSchema` and storage attachment loader), `ai.classify_and_route` -> `condition` `$aiCategory` branching, nested `$a.b` variable resolution, `actionContract.inputSchema.safeParse` defaults, `ai.*` domain trigger emission, `resolveAuthorizedTenantId` on workflow endpoints, and `workflow.execute` worker handling

### Implementation for User Story 5

- [X] T041 [P] [US5] Create `src/modules/ai/application/workflow-actions.ts` importing ONLY from `@/modules/workflows/domain/contracts/workflow-registry.contract` (defining `ai.generate_text`, `ai.extract_structured_json`, `ai.classify_and_route` actions with Zod input schemas + outputs merged to workflow `context`, and `ai.account_rate_limited`, `ai.account_health_degraded`, `ai.quota_threshold_reached`, `ai.execution_failed` triggers), and update `src/modules/investigations/application/workflow-actions.ts` label from Gemini-only to provider-agnostic AI wording
- [X] T042 [US5] Update `src/lib/bootstrap/register-workflow-actions.ts` (depends on T033, T041) to export idempotent `globalThis`-guarded `ensureWorkflowActionsBootstrapped()`, wire `registerAiWorkflowActions(registry, { loadDocumentAttachment })` via `getFileStreamService`, and attach `publishDomainEvent` (`IAIDomainEventPublisher`) onto `aiGatewayService` & `aiProviderAdminService` while keeping `.dependency-cruiser.cjs` checks clean
- [X] T043 [P] [US5] Start `startWorkflowWorker()` inside `startWorkers()` in `src/lib/queue/workers.ts` and update `src/modules/workflows/infrastructure/worker.ts` to handle `job.name === 'workflow.execute' || job.name === 'execute-workflow-instance'` (calling `ensureWorkflowActionsBootstrapped()`)
- [X] T044 [P] [US5] Enhance `WorkflowEngineService` in `src/modules/workflows/application/workflow-engine.service.ts` to resolve nested `$a.b` dot-paths recursively in `action` node parameters (with flat-key fallback), validate parameters via `actionContract.inputSchema.safeParse` before execution (applying Zod defaults), and populate `stepHistory`
- [X] T045 [US5] Protect `src/app/api/workflows/route.ts`, `src/app/api/workflows/[workflowId]/route.ts`, `src/app/admin/workflows/page.tsx`, and `src/app/admin/workflows/[workflowId]/page.tsx` with `requirePermission('admin:settings:general')`, `resolveAuthorizedTenantId()`, and `ensureWorkflowActionsBootstrapped()` (eliminating hardcoded `'tenant-default'`), and create `GET /api/workflows/catalog` (`src/app/api/workflows/catalog/route.ts` returning serialized actions, triggers & active `ai_routing_profiles`) + `POST /api/workflows/generate-ast` (`src/app/api/workflows/generate-ast/route.ts` invoking `aiGatewayService.executeStructured` on `workflow_ast_generator` + `validateWorkflowAst` + checking referenced `actionId`s against `workflowRegistry`)
- [X] T046 [US5] Create `src/components/workflows/ActionInspectorPanel.tsx` and update `src/views/workflows/WorkflowCanvasEditorView.tsx` + `src/components/workflows/JsonAstModal.tsx` (depends on T045) so clicking an `Action` node displays dynamic `workflowRegistry` action schemas, tenant `ai_routing_profiles` `profileKey` selector, `$variable` / `{{template}}` bindings, output context hints, and live "Import (AI)" AST generation

**Checkpoint**: Workflows execute AI nodes/triggers reliably across BullMQ workers and Next.js routes with schema-validated inputs/outputs, visual inspection, and AI AST generation.

---

## Phase 8: User Story 6 - Bilingual Usage & Quota Observability Dashboard (Priority: P3)

**Goal**: Provide clinic and Super Admin visibility into hourly, daily, and monthly token usage, errors, latency, and estimated USD spend per provider, account, model, and routing profile under `/admin/ai/usage`.

**Independent Test**: Execute requests across two profiles, query `GET /api/admin/ai/usage` as `admin` and `clinic_manager` (verifying strict tenant filtering for `clinic_manager`), and render `/admin/ai/usage` with date/profile filters.

- [X] T047 [P] [US6] Create `src/app/api/admin/ai/usage/route.ts` (`HTTP GET` handler guarded by `requirePermission('admin:ai:read')`, resolving authorized tenant for non-Super-Admin users and delegating filtered queries to `IAIUsageRepository`) per Rule 15
- [X] T048 [US6] Create `src/views/admin/ai/AIUsageTelemetryView.tsx` and `src/app/admin/ai/usage/page.tsx` (depends on T032, T047) displaying aggregated request, token, error, latency, and estimated USD spend cards/table with filter controls wired to `GET /api/admin/ai/usage`

**Checkpoint**: Operators have real-time token/cost attribution and tenant-isolated usage analytics.

---

## Phase 9: Polish, Navigation & Verification Gate

**Purpose**: Wire sidebar/mobile navigation and settings health card, preserve unrelated working-tree changes, validate `quickstart.md` scenarios, and pass the mandatory verification gate.

- [X] T049 [P] Add AI Platform navigation entry (`/admin/ai/accounts`) to `src/components/admin/AdminSidebar.tsx`, `src/components/admin/MobileNavDrawer.tsx`, and all 3 locale dictionaries in `src/lib/i18n/dictionaries.ts`, plus add AI Platform Gateway status summary card linking to `AI_CONFIG.routes.accounts` in `src/components/admin/settings/IntegrationsHealthCard.tsx` (preserving unrelated local edits)
- [X] T050 Execute `specs/100-dynamic-ai-platform/quickstart.md` validation scenarios (including verification that zero `GEMINI_API_KEY` or `'gemini-3.8-flash'` consumer calls remain) and pass the full verification gate: `pnpm lint && pnpm type-check && pnpm lint:boundaries && pnpm test && pnpm build`

---

## Dependencies & Execution Order

### Phase Dependencies

- **Phase 1 (Setup)**: No dependencies — starts immediately (`T001` first, then `T002`–`T005` in parallel).
- **Phase 2 (Foundational)**: Depends on Phase 1 completion — **BLOCKS** all user story phases (`US1`–`US6`). Within Phase 2, `T006` (SQL) + `T007`–`T014` can proceed largely in parallel once domain types (`T008`) align with config (`T001`).
- **Phase 3 (`US1` - Dynamic Providers, P1 🎯 MVP)**: Depends on Phase 2 (`T006`–`T014`).
- **Phase 4 (`US2` - Multi-Tenant Encrypted Vault & Shared Assignments, P1)**: Depends on Phase 2 and US1 blueprint repo/service (`T016`, `T018`).
- **Phase 5 (`US3` - Capability Routing Profiles & 429 Failover, P1)**: Depends on US1 (`AIProtocolRegistry` `T017`) and US2 (`AIAccountResolverService` `T025`).
- **Phase 6 (`US4` - Unified Consumers, P2)**: Depends on US3 (`AIGatewayService` `T033`, seeded default profiles `T034`) and Phase 2 (`resolveAuthorizedTenantId` `T013`).
- **Phase 7 (`US5` - Workflow Center Integration, P2)**: Can parallelize `T043` (worker fix) and `T044` (engine `$a.b` upgrade) immediately after Phase 2; `T041`, `T042`, `T045`, `T046` depend on US3 (`AIGatewayService` `T033`) + US1 (`json-schema-validator` `T011`).
- **Phase 8 (`US6` - Usage Telemetry, P3)**: Depends on US3 (`IAIUsageRepository` `T032`) and US1 layout (`T022`).
- **Phase 9 (Polish & Verification)**: Depends on Phases 3–8 completion.

### Parallel Opportunities

- **Phase 1**: `T002`, `T003`, `T004`, `T005` run in parallel right after `T001`.
- **Phase 2**: `T007`, `T008`, `T009`, `T010`, `T011`, `T012`, `T013`, `T014` operate on independent files and run in parallel alongside `T006`.
- **Phase 3 (`US1`)**: `T015` (tests), `T016` (repo), `T017` (4 protocol engines) execute in parallel; `T021` (Dialog) develops cleanly in parallel with `T020` (Actions).
- **Phase 4 (`US2`)**: `T023` (tests) and `T024` (repos) run in parallel; `T029` (Form/Assignment Dialogs) runs alongside `T028`.
- **Phase 6 (`US4`)**: `T036` (tests) and `T037` (`/api/ai/consult` service) run in parallel before or alongside `T038`/`T039`.
- **Phase 7 (`US5`)**: `T040` (DAG tests), `T041` (`workflow-actions.ts`), `T043` (BullMQ worker activation), and `T044` (`WorkflowEngineService` upgrades) target disjoint files and run in parallel.

---

## Parallel Example: User Story 1 & User Story 5

```bash
# Phase 3 (US1) Parallel Batch:
Task: "T015 [P] [US1] Write protocol-engines.test.ts in src/modules/ai/infrastructure/__tests__/protocol-engines.test.ts"
Task: "T016 [P] [US1] Implement AIProviderRepository in src/modules/ai/infrastructure/repos/ai-provider.repo.ts"
Task: "T017 [P] [US1] Implement 4 protocol engines + AIProtocolRegistry in src/modules/ai/infrastructure/protocols/"

# Phase 7 (US5) Parallel Batch:
Task: "T040 [P] [US5] Write workflow DAG + triggers test in test/modules/workflows/ai-workflow-actions.test.ts"
Task: "T041 [P] [US5] Create workflow-actions.ts + update investigations label in src/modules/ai/application/workflow-actions.ts"
Task: "T043 [P] [US5] Activate startWorkflowWorker() in src/lib/queue/workers.ts and worker.ts"
Task: "T044 [P] [US5] Upgrade $a.b + safeParse + stepHistory in src/modules/workflows/application/workflow-engine.service.ts"
```

---

## Implementation Strategy

### MVP First (`Phase 1` → `Phase 2` → `US1` → `US2` → `US3`)
1. Complete **Phase 1 & Phase 2** (config, copy, migration `054`, domain compilers/validators, vault adapter, authorized tenant resolver).
2. Complete **US1 (`T015`–`T022`)**: Dynamic provider blueprints & all 4 protocol engines working and seeded.
3. Complete **US2 (`T023`–`T030`)**: Encrypted multi-tenant/shared account vault & assignments working in `/admin/ai/accounts`.
4. Complete **US3 (`T031`–`T035`)**: Capability routing profiles, HTTP `429` cooldown failover, and telemetry active.
5. **STOP & VALIDATE**: Confirm an admin can register a dynamic provider, assign an encrypted shared/tenant key, and execute capability-routed failover calls with full test verification.

### Incremental Delivery (`US4` → `US5` → `US6` → `Polish`)
1. Add **US4 (`T036`–`T039`)**: Migrate `/api/ai/consult`, `investigations`, `service-reports` and drop legacy `gemini.ts` / `extraction-profile.repo.ts`.
2. Add **US5 (`T040`–`T046`)**: Enable bidirectional AI Workflow Center actions/triggers, visual inspector, AI AST generator, and BullMQ worker execution.
3. Add **US6 (`T047`–`T048`)** & **Polish (`T049`–`T050`)**: Deliver usage analytics UI, sidebar/health-card navigation, and pass `pnpm lint && pnpm type-check && pnpm lint:boundaries && pnpm test && pnpm build`.
