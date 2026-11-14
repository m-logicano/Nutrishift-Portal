# Research & Architectural Decisions: Dynamic Service Reports & InBody Dial H30

**Feature**: `054-service-reports-inbody`  
**Date**: 2026-11-11  

---

## 1. Decision: Operational Persistence Engine — MariaDB 10.6+ (Correction from Earlier PostgreSQL Draft)

### Context
Earlier architecture drafts referenced PostgreSQL `JSONB` tables. Inspection of `package.json`, `.specify/memory/constitution.md`, and `src/server/db/pool.ts` shows the portal's active operational database is **MariaDB 10.6+ (`mysql2` pool, `nutrishift_portal`)** alongside **ERPNext Healthcare v15 (MariaDB)** and **Redis 6379**.

### Decision
Persist operational state (`service_reports`, `patient_inbody_assessments`) in **MariaDB** via `executeQuery` (`src/server/db/pool.ts`), migrating at sequence **`032-create-service-reports-tables.sql`** (`031` is the latest existing migration):
- Use native MariaDB `JSON` columns validated strictly at boundary with Zod schemas in `src/server/db/schema.ts`.
- Format all `DATETIME` writes strictly via `formatMariaDbDateTime()` (`YYYY-MM-DD HH:mm:ss` anchored to `Africa/Cairo`).
- Use `InnoDB` engine with `utf8mb4_unicode_ci` charset matching all existing tables (`024`–`031`).
- Keep binary files (`File`, `isPrivate = 1`) and clinical `Vital Signs` + `Sales Invoice` (`4130`) in ERPNext.

### Rationale
Eliminates introducing a second RDBMS stack, obeys Constitution MariaDB Invariants, and leverages existing connection pooling, health checks, and schema conventions.

### Alternatives Considered
- Adding PostgreSQL solely for diagnostics: Rejected — adds unnecessary operational burden and violates stack alignment (`project-context.md`).
- Storing custom InBody/Service Report schemas directly in ERPNext custom DocTypes: Rejected — rigid querying for JSON extraction drafts, audit diffs, and charting; violates lean upstream ERPNext separation (`Constitution Principle IV`).

---

## 2. Decision: Schema-Driven AI Extraction via `@google/genai` + Native Zod v4 `z.toJSONSchema()`

### Context
The repository has `@google/genai` (`^2.31.0`) and `zod` (`^4.6.7`) already installed (`package.json`). Currently `src/modules/ai/gemini.ts` only supports conversational SSE streaming (`generateContentStream`). We need deterministic, multimodal structured extraction from PNG/JPEG screenshots and PDF reports.

### Decision
Build `src/modules/ai/structured-extractor.ts` using verified `@google/genai` JavaScript SDK APIs:
1. Convert buffer inputs with `createPartFromBase64(base64Data, mimeType)`.
2. Build field-specific Zod schemas dynamically from template definitions (using semantic scalar types: `integer`, `decimal`, `percentage`, `ratio`, `string`, `enum`, `date`).
3. Wrap every extractable field in `{ value: <nullable typed>, confidence: 'high' | 'medium' | 'low', sourceSnippet: string | null }`.
4. Convert the assembled Zod object to JSON Schema using **Zod v4 native `z.toJSONSchema()`** (verified supported in Node against installed `zod@4.6.7` — zero extra npm dependency needed).
5. Invoke `ai.models.generateContent` with `config: { responseMimeType: 'application/json', responseJsonSchema, temperature: 0 }` and prompt instructions generated deterministically by `buildExtractionPrompt(fields, supplementaryHint)` (**Fix F-10**).
6. Parse output strictly with Zod — never trust raw JSON or apply silent defaults.

### Rationale
Schema-driven prompt + schema generation eliminates prompt/schema drift and ensures extracted medical scalars respect exact precision and min/max constraints.

---

## 3. Decision: Three-Category AI Error Classification (**Fix F-06**)

### Context
Medical OCR/Vision extraction deals with blurry photos, rate limits (HTTP 429), and network timeouts.

### Decision
Implement `code-patterns.md` three-category error taxonomy in `structured-extractor.ts` and `extract-service-report.service.ts`:
- **Expected Domain Failure** (`UNREADABLE_DOCUMENT`, `EMPTY_EXTRACTION`): Return typed `{ ok: false, category: 'domain', code }` and transition report to `extraction_failed`, surfacing a clear prompt to use manual entry.
- **Transient Infrastructure Error**:
  - Network/5xx timeout (`apiTimeoutMs` in `src/config/`): Retry at most **2 times** with exponential backoff (1s, 4s). On exhaustion → transition to `extraction_failed` + Sentry capture.
  - **HTTP 429 Quota Exhausted (`QUOTA_EXCEEDED`)**: Do **NOT** retry immediately (avoids amplifying rate-limit storm); transition to `extraction_failed` with explicit retry-later hint + Sentry capture.
- **Unexpected Error** (SDK bug, Zod JSON mismatch against schema enforced by Gemini): Re-throw / return critical error with full context (`model`, `templateId`, truncated raw payload), capture in Sentry, never swallow or substitute `0`.

---

## 4. Decision: Self-Registering Port & Adapter Registries (**Fixes F-01, F-02, F-03, F-05**)

### Context
Naive template definitions using `Record<string, string>` mappings, `computedFormula?: string`, and `ProfileSyncTarget` string unions fail silently on typos and force editing central dispatch `switch` blocks whenever a service or target is added.

### Decision
- **Sync Port & Registry (F-03, F-05)**: Define `ISyncAdapter` interface in `domain/sync-adapter.port.ts` (`readonly targetId`, `sync(reportId, verifiedData, ctx)`). Each adapter (`inbody-ledger.adapter.ts`, `erpnext-vitals.adapter.ts`) implements `ISyncAdapter` and registers via `registerSyncAdapter()`. `erpnext-vitals.adapter.ts` injects `ICareGateway` rather than concrete gateway imports.
- **Typed Discriminated Sync Rules (F-01)**: Each sync rule carries a typed mapping helper validated with Zod at template registration time (fail-fast on startup if a mapped `reportFieldKey` does not exist in `template.fields`!). Target keys use `keyof TargetPayload` (no unconstrained `Record<string, string>`).
- **Formula Registry (F-02)**: Typed `FORMULA_ID` constant map (`as const`) + `Map<FormulaId, FormulaFn>` pure calculators. Reuses existing WHO BMI computation from `src/modules/clinical/formulas.ts` without duplicating logic, adding BIA formulas (`BFM = weight * (pbf / 100)`, `FFM = weight - bfm`, `Katch-McArdle BMR = 370 + 21.6 * ffm`).

---

## 5. Decision: Separate Governance Verification from Sync + Optimistic Locking + Provenance Audit (**Fixes F-04, F-08, F-09, F-14**)

### Context
Combining state promotion and cross-store synchronization in one service couples clinical governance with external ERPNext latency/failures and allows concurrent overwrites.

### Decision
1. **Service Split (F-04)**:
   - `verify-report.service.ts`: Enforces RBAC role authorization, checks `expectedVersion`, computes field-level diff between `extracted_json` and `verifiedInput`, creates `VerificationAudit`, atomically updates MariaDB row (`UPDATE service_reports SET status = 'final', version = version + 1 ... WHERE id = ? AND version = ?`), emits clinical `logAudit()`.
   - `execute-profile-sync.service.ts`: Reads enabled `syncRules`, resolves `ISyncAdapter` from registry, executes each target independently using `serviceReportId` as idempotency key, updates per-target entry in `sync_status_json` (`pending | synced | failed`, `retryCount`, `error`), and supports single-target retry (`retrySingleSyncTarget(reportId, targetId)`).
2. **Optimistic Concurrency (F-09)**: `affectedRows === 0` throws `ConflictError` loudly so concurrent operators refresh cleanly.

---

## 6. Decision: InBody Dial H30 Capture Strategy

### Context
Web research confirmed consumer **InBody Dial H30** uses proprietary encrypted BLE (unsupported by openScale/Web Bluetooth), has no wired export or LookinBody cloud API, displays 4 metrics on the LCD screen (Weight, PBF%, SMM, Visceral Fat Level), and provides full metrics + Image/PDF Share inside InBody App **Guest Mode**.

### Decision
Support all 3 capture paths seamlessly in the same UI & schema:
1. **Guest Mode Share / Screenshot Upload → AI Extract** (populates 10+ metrics automatically).
2. **H30 LCD 4-Metric Quick Entry → Auto BIA Derivation** (fills Weight, PBF%, SMM, Visceral Fat; formulas derive BFM, FFM, BMI, Katch-McArdle BMR).
3. **Full Manual Entry**.

---

## 7. Decision: Decompose `PatientDetailsTabs.tsx` First (**Fix F-12 / Error Case #001 & Rule 9**)

### Context
Currently `src/app/admin/patients/[id]/page.tsx` pre-fetches appointments, vitalSigns, files, invoices, and auditLogs upfront and passes all of them to a 409-line client `PatientDetailsTabs.tsx` component.

### Decision
Refactor `/admin/patients/[id]/` BEFORE mounting `/inbody`:
- `layout.tsx`: Server Component fetching ONLY `getPatientProfile(patientId)` + lightweight hero actions (`TierOverrideDialog`, quick links) + nested route navigation bar (`Appointments / Overview`, `Documents`, `Vitals`, `InBody`, `Invoices`, `Audit`).
- Dedicated `page.tsx` sub-routes (with `<Suspense>`):
  - `/admin/patients/[id]` (redirects or renders Overview / Appointments slice cleanly without fetching documents/invoices/audit)
  - `/admin/patients/[id]/documents/page.tsx`
  - `/admin/patients/[id]/vitals/page.tsx`
  - `/admin/patients/[id]/inbody/page.tsx` *(new)*
  - `/admin/patients/[id]/invoices/page.tsx`
  - `/admin/patients/[id]/audit/page.tsx`
- Reusable presentational views live in `src/app/admin/patients/[id]/views/` or domain-named components in `src/components/admin/patients/` (zero `*Tab.tsx` names per Rule 3 of Error Case #001), and `PatientDetailsTabs.tsx` is deleted completely (Constitution Principle IV/Engineering §4 — no dead backward-compat shims).
