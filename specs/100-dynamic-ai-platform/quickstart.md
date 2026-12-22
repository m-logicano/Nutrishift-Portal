# Quickstart Validation Guide: Dynamic Multi-Tenant AI Platform & Workflow Integration

**Feature**: `100-dynamic-ai-platform` | **Date**: 2026-12-06 | **Spec**: [spec.md](spec.md)

---

## Prerequisites

1. MariaDB and Redis running locally with `.env` configured (`DATABASE_URL`, `COMMUNICATION_VAULT_KEY`, `REDIS_URL`).
2. Optional platform seeder API key(s) in `.env` (`GEMINI_API_KEY`, `OPENAI_API_KEY`, `OPENROUTER_API_KEY`, or `ANTHROPIC_API_KEY`) to seed initial `platform_global` accounts, or local private AI endpoint testing explicitly enabled via `AI_ALLOW_PRIVATE_ENDPOINTS=true`.
3. Authenticated staff session with `admin` (Super Admin) or `clinic_manager` roles depending on scope.
4. Design & contract references: [data-model.md](data-model.md) and [contracts/](contracts/).

---

## Validation Scenarios

### Scenario 1: Targeted Automated Unit & Integration Suites
Run domain, protocol, gateway, consumer, API route, and workflow DAG test suites:
```bash
pnpm vitest run src/modules/ai src/app/api/ai/consult src/modules/investigations/application/__tests__/ingest-and-extract.test.ts src/modules/service-reports/application/__tests__/capture-service-report.test.ts test/modules/workflows/ai-workflow-actions.test.ts
```
**Expected outcome**:
- Dynamic schema compiler validates dynamic fields, blocks prototype-pollution keys (`__proto__`, `constructor`, `prototype`), masks secrets cleanly, and preserves untouched secrets during partial secret rotation (`mergeRotatedCredentials`).
- Protocol engine tests verify `google_gemini`, `openai_compatible` (including strict schema normalization & `json_object` fallback), `anthropic_messages`, and `custom_http` (`sse_json` / `ndjson` / REST + SSRF IP blocking).
- `AIAccountResolverService` honors the 5-tier precedence order (`user_byok` -> `tenant` branch -> `tenant` dedicated -> `shared_assigned` -> `platform_global`), intersects provider × model capabilities (`pdf` vs. `vision`-only), enforces tenant/user quotas, and throws `AccountAuthorizationError` on unauthorized pinned accounts.
- `AIGatewayService` transitions `cooldown_until` on HTTP `429` without retrying the exhausted key, performs pre-first-byte failover in `streamChat()`, and records `ai_usage_stats` atomically without secret leakage.
- `/api/ai/consult` ignores spoofed raw `x-tenant-id` headers via `resolveAuthorizedTenantId()`, enforces Redis quota, and streams SSE frames cleanly.
- Workflow test executes `ai.classify_and_route` -> `condition` (`$aiCategory`) -> `ai.generate_text` -> `communications.send_whatsapp`, validates JSON Schema structured output via `validateAgainstJsonSchema`, handles nested `$a.b` paths, and handles `'workflow.execute'` worker execution + `ai.*` triggers.

---

### Scenario 2: Database Migration & Idempotent Platform Seeding
1. Execute platform defaults seeding against MariaDB (`pnpm seed:comms` or equivalent platform defaults seed runner).
2. Inspect database tables and row counts.

**Expected outcome**:
- All 7 new tables from `054-create-dynamic-ai-platform.sql` exist (`ai_providers`, `ai_provider_accounts`, `ai_provider_account_assignments`, `ai_user_account_access`, `ai_routing_profiles`, `ai_routing_profile_routes`, `ai_usage_stats`), and `ai_extraction_profiles` is dropped.
- `ai_providers` contains the 6 built-in provider blueprints; `ai_routing_profiles` contains all 6 platform default profiles (`scope_tenant_key = '__platform__'`); `assessment_forms` live schemas remain untouched (`047-sync-assessment-form-schemas.sql`..`052` are not re-run).

---

### Scenario 3: Dynamic Provider Blueprint, Encrypted Vault & Shared Tenant Assignment Flow
1. Log in as Super Admin (`admin`) and navigate to `/admin/ai/providers`.
2. Create a custom provider blueprint (e.g., Groq or custom REST gateway) with custom credential fields (`apiKey`, `baseUrl`) and request/response mappings; click **Test Mapping**.
3. Navigate to `/admin/ai/accounts`, select the newly created provider, and verify the account dialog dynamically renders its exact form schema fields.
4. Create one `tenant`-dedicated account for Clinic A and one `shared_assigned` account assigned exclusively to Clinic A via **Tenant Assignments** with `priority = 10` and a daily token limit; click **Test Connection**.
5. Log in as a `clinic_manager` for Clinic B and verify Clinic A's dedicated and shared-assigned accounts are invisible/inaccessible, and `clinic_manager` cannot mutate `/admin/ai/providers` or `shared_assigned`/`platform_global` pools.

**Expected outcome**:
- Credentials remain masked in UI (`credential_hints_json`); editing the account with blank password fields preserves untouched secrets; **Test Connection** marks health `healthy`.

---

### Scenario 4: Fallback Failover, Consumer Unification & Usage Telemetry
1. In `/admin/ai/profiles`, configure `clinical_investigations_default` with Route 1 (primary test account) and Route 2 (fallback account).
2. Unset `GEMINI_API_KEY` from process environment and trigger:
   - An investigation PDF extraction under Clinic A (`extractInvestigationResult`),
   - A service report / InBody OCR extraction (`uploadReportDocumentAndExtract`),
   - A patient consultation chat stream (`/ai-consult` -> `/api/ai/consult`).
3. Simulate or trigger HTTP `429` on Route 1 during structured extraction and chat streaming.
4. Open `/admin/ai/usage` (`GET /api/admin/ai/usage`) and filter by Clinic A and profile key.

**Expected outcome**:
- All three consumers succeed without `process.env.GEMINI_API_KEY`.
- Image-only routes are automatically skipped when an `application/pdf` attachment is provided.
- HTTP `429` sets `cooldown_until` on Route 1 and fails over cleanly to Route 2; `/admin/ai/usage` increments request counts, tokens, latency, and estimated USD spend accurately.

---

### Scenario 5: Bidirectional Workflow Center Integration
1. Navigate to `/admin/workflows/[workflowId]` as an authorized admin (`admin:settings:general`).
2. Add an `Action` node and open `ActionInspectorPanel`; select `ai.generate_text` or `ai.extract_structured_json`, pick a dynamic `profileKey`, and bind `$variable` / `{{template}}` parameters.
3. Open `JsonAstModal` ("Import (AI)") and submit a natural-language clinic automation prompt (`POST /api/workflows/generate-ast`).
4. Verify workflow execution via BullMQ worker (`startWorkflowWorker()` handling `'workflow.execute'`) and verify an `ai.account_rate_limited` trigger event activates a downstream alert workflow when Route 1 throttles.

**Expected outcome**:
- Visual inspector lists all registered AI actions and dynamic profiles; AI AST generation returns a schema-validated DAG referencing valid registered action IDs; `ai.*` domain events trigger downstream workflows without violating `.dependency-cruiser.cjs` isolation rules.

---

### Scenario 6: Full Mandatory Verification Gate
```bash
pnpm lint && pnpm type-check && pnpm lint:boundaries && pnpm test && pnpm build
```
**Expected outcome**: Zero lint errors or warnings, zero TypeScript errors, zero dependency-boundary violations, 100% passing Vitest suite, and clean Next.js production build.
