# Research & Architectural Decisions: Clinical Labs & Investigations Platform

**Feature**: `093-clinical-investigations`  
**Date**: 2026-11-25  
**Supersedes**: `055-investigations-management` (unimplemented Nov 11 draft)  

---

## 1. Supersession of Draft `055-investigations-management`

### Context
An earlier specification (`specs/055-investigations-management`) existed before Specs `077`–`092` transformed Nutrishift Portal's architecture and before key business constraints were confirmed. Auditing `055` against the live codebase exposed 5 structural conflicts:
1. **Patient Profile Shell Collision (Error Case #001 & #009)**: `055` targeted deprecated `/admin/patients/[id]/investigations/{labs,imaging,other}` sub-routes underneath a legacy `PatientProfileLayout`. `Specs 077/078` consolidated single-patient dossiers into `src/views/admin/patients/PatientProfileWorkspace.tsx` (`?section=`) fed by `GET /api/admin/patients/[id]/sections` and explicitly deleted patient sub-routes (`Rule 9`).
2. **Static Hardcoded Catalogs (`src/config/investigations.ts`)**: `055` placed clinical test catalogs and panel templates in static TypeScript arrays, violating dynamic scalability (`Principle §2`).
3. **Migration Number Collision**: `055` referenced `033-create-investigations-tables.sql`, which already exists as `033-create-service-reports-tables.sql`; live migrations run through `046`.
4. **Missing Workflows & AI Profiles Integration**: `055` did not integrate with `src/modules/workflows/` DAG orchestration (`wait_for_webhook`, BullMQ workers, outbox) and hardcoded `'gemini-3.8-flash'` in `DIAGNOSTICS_CONFIG`.
5. **External-Only Scope Clarification**: Confirmed that 100% of diagnostic tests are completed at external commercial labs/imaging centers (zero clinic `Sample Collection` or bench billing), and results remain clinician-facing with on-demand PDF export.

### Decision
Create feature `093-clinical-investigations` cleanly from scratch with **zero backward-compatibility shims**, keeping all `mdiprove-local` domain strengths while fixing every architectural flaw.

---

## 2. Decision: Dynamic Database-Backed Catalog, Aliases & Multi-Scope Panels

### Context
In `mdiprove-local`, aliases were hardcoded in `lab-test-aliases.js`, `LabTestMappingService` capped AI prompt lookups at `TOP_TESTS_COUNT = 200`, and `json_labels` lived as Python-quoted strings inside CSVs. Adding a new biomarker or regional Egyptian/GCC lab alias required code changes.

### Decision
Store the diagnostic catalog dynamically in MariaDB synchronized with Marely HMS (`Lab Test Template` using `lab_test_group` → `Item Group`, and `Clinical Procedure Template` — note: live Marely HMS schema audit confirmed `Lab Test Template Category` returns HTTP 404, so `lab_test_group` / `Item Group` is the authoritative category link):
- `investigation_categories` & `investigation_catalog_items` (`domain: laboratory | imaging | other`, `resultStructure: single | compound | descriptive`).
- `investigation_analyte_definitions` defining canonical `analyteCode`, semantic `scalarKind` (`integer | decimal | percentage | ratio | qualitative_enum | text`), `canonicalUnit`, and registered `allowedConversionUnits` (exact stoichiometric/SI factors).
- `investigation_reference_ranges` storing demographic-specific bounds (`sex`, `ageMinYears`, `ageMaxYears`, normal low/high, critical low/high panic thresholds).
- `investigation_aliases` storing multilingual (AR/EN/abbreviated) lab synonyms promotable directly by clinicians during split-screen review.
- `investigation_panel_templates` supporting both `clinic_global` and `practitioner_personal` multi-domain order bundles (replacing `DefaultInvestigationTemplate` and `MyInvestigationTemplate`).

### Rationale
Zero deployments required when onboarding new tests, regional commercial lab formats, or practitioner protocols; eliminates arbitrary 200-test caps.

---

## 3. Decision: Standardized Google Gemini Multimodal Extraction via `src/modules/ai/`

### Context
`src/modules/ai/structured-extractor.ts` already implements `IStructuredExtractor` using `@google/genai` + Zod 4 `z.toJSONSchema()`, three-category failure classification (`domain | infrastructure | unexpected`), and zero immediate retry on HTTP 429 (`QUOTA_EXCEEDED`). However, it currently reads a static `DIAGNOSTICS_CONFIG.ai.extractionModel` and assumes a flat `z.ZodObject` envelope suitable for single InBody forms, whereas external commercial lab PDFs (e.g., Al Mokhtabar / Alfa) frequently span multiple pages and multiple test panels in one PDF.

### Decision
Extend `src/modules/ai/` cleanly (without breaking `service-reports` callers):
1. Support configurable **`AIExtractionProfile`** resolution (stored in `ai_extraction_profiles` / tenant settings with validated env defaults — never hardcoded model IDs inline).
2. Add support for **Multi-Panel Diagnostic Extraction Schemas** (`documentHeader`, `extractedGroups`, `extractedObservations[]` or `imagingReport`) alongside the existing flat envelope mode.
3. Use **Order-Aware Contextual Hints** when `orderId` is present (injecting only the ordered tests' parameter definitions & units) and **Open Multi-Panel Extraction** when `entryOrigin = 'ad_hoc_external'`, followed by local **Multi-Strategy Catalog Resolution** preserving `mdiprove-local`'s proven clinical rules:
   - Strip container headings (`isContainerHeadingOnly`)
   - Expand non-compound group headers while keeping true compound panels intact (`CBC`, `Urine Analysis`, `Stool Analysis`)
   - Prioritize exact slug matches (`PTT` vs `PT`) and block short-token substring collisions (`K`, `Na`, `PT`, `Hb`)
   - Surface close confidence ties explicitly as `ambiguous` for human disambiguation.

### Rationale
Standardizes all clinic document intelligence onto one audited, quota-protected Gemini pipeline while handling arbitrarily large catalogs and multi-test commercial PDFs.

---

## 4. Decision: Native Workflow Orchestration via `src/modules/workflows/`

### Context
External lab workflows are inherently long-running and asynchronous: an order is placed, an upload link is sent via WhatsApp, the patient uploads days later, AI extracts asynchronously, critical values alert doctors, and follow-up reminders may trigger months later.

### Decision
Model investigation orchestration as composable **Triggers** and **Actions** registered into `WorkflowRegistryService` via `src/lib/bootstrap/register-workflow-actions.ts` (strictly adhering to `.dependency-cruiser.cjs` isolation rules — `workflow-actions.ts` imports only `src/modules/workflows/domain/contracts`):
- Triggers: `investigations.order_created`, `investigations.document_uploaded`, `investigations.extraction_completed`, `investigations.extraction_failed`, `investigations.critical_flag_detected`, `investigations.result_verified`.
- Actions: `investigations.mint_upload_link`, `investigations.extract_document`, `investigations.normalize_and_evaluate`, `investigations.dispatch_critical_alert`, `investigations.sync_erpnext_ehr`, `investigations.evaluate_clinical_actions`.
- Leverages existing `WaitForWebhook` suspension (`investigation-patient-upload`), `Condition` branching (`criticalCount > 0`), `Delay` nodes (e.g. 90-day re-test follow-up), BullMQ worker execution, and `portal_outbox_events`.

### Rationale
Clinics customize notification timing, follow-up delays, and critical escalation paths dynamically via the Workflows Center without writing code.

---

## 5. Decision: Fail-Loud Unit Compatibility & Age/Sex Deterministic Flagging

### Context
Commercial labs report values in mixed units (`mmol/L` vs `mg/dL`, `nmol/L` vs `ng/mL`, `%` vs `mmol/mol`). Comparing `5.5 mmol/L` fasting glucose against `70–99 mg/dL` produces dangerous false hypoglycemia alerts. Similarly, malformed reference strings or missing age/sex must never silently evaluate to `'normal'`.

### Decision
Implement `AbnormalFlagEvaluator` with strict sequential invariants:
1. Check `scalarKind`: qualitative results normalize against expected enums or fail loud to `'unevaluated'`.
2. Verify unit compatibility against `canonicalUnit` and exact deterministic conversions in `allowedConversionUnits`; store both `reportedValue`/`reportedUnit` and normalized canonical `numericValue`/`unit`. Incompatible units fail loud as `'unit_mismatch'`.
3. Resolve demographic bounds matching `patient.sex` and `patient.age`; if absent or lab-printed range is unparseable without `eval()`, mark `'unevaluated'`.
4. Evaluate panic thresholds (`critical`) before `low` / `high` / `normal`, and highlight any discrepancy between lab-printed `(H)/(L)` flags and calculated flags.

---

## 6. Decision: Dual-Storage Scaling, Concurrency, & Marely HMS Integration

### Context
Storing lab values solely in JSON blobs (`mdiprove-local`) breaks longitudinal graphing performance, while storing clinical investigation lifecycles as flat `custom_*` fields on ERPNext `Patient` violates `Rule 14`.

### Decision
- **MariaDB (`047-create-investigations-tables.sql`)**: Stores orders, order items, results (with `version` optimistic lock, `VerificationAudit`, `ehr_sync_status` JSON), and indexed `investigation_observations` (`(tenant_id, patient_id, analyte_code, observed_at DESC)`) for `<20ms` trend queries.
- **Marely HMS (`ERPNext Healthcare`)**: Reads `Lab Test Template` (and `lab_test_group` / `Item Group`) & `Clinical Procedure Template` for catalog seeding; projects finalized (`final` / `amended`) results idempotently to `Lab Test` (`naming_series`, `template`, `patient`, `patient_sex`, `normal_test_items`) / `Clinical Procedure` (`procedure_template`, `patient`) via `IInvestigationEhrPort` with `custom_portal_result_id` idempotency keys. Zero `Sample Collection` or `Sales Invoice` records created. Live `DocType` audit completed prior to implementation (`Rule 14`).
- **Private Storage & Deduplication**: Uploaded files pass `detectMimeTypeFromBuffer`, compute `sha256` content hashes to block duplicate report ingestion per patient, and persist via `uploadDocumentService` (`isPrivate = 1`).
- **Clinical Actions Feedback Loop**: Verified observations feed into `src/modules/clinical-actions/` (`evaluate-clinical-actions.service.ts`) so abnormal biomarkers (e.g., elevated HbA1c, high LDL, low Ferritin/Vitamin D) surface actionable nutrition interventions.

---

## 7. Decision: UI Architecture & Patient Boundary Compliance

### Context
- Clinic-wide multi-patient workflows (triage queue, order tracking, split-screen review, catalog management) require multi-window comparison and deep linking (`Error Case #001 Rule 1 & Rule 2`).
- Single-patient chart navigation was unified into `PatientProfileWorkspace.tsx` (`?section=...`, `Rule 1` carve-out + `Rule 9` + `Rule 15` HTTP `GET` warming + `Rule 17` `useSyncExternalStore`).
- Confirmed decision: Results stay **clinician-facing** with **on-demand bilingual PDF export**; unauthenticated patient interaction is limited to the zero-PII `/upload/[token]` portal.

### Decision
- **Nested App Router Routes** for clinic operations: `/admin/investigations`, `/admin/investigations/orders/[orderId]`, `/admin/investigations/results/[resultId]/review`, `/admin/investigations/catalog`.
- **Single-Patient Dossier Integration**: Add `'investigations'` to `PATIENT_PROFILE_SECTIONS` hydrated via `GET /api/admin/patients/[id]/sections` (`Promise.allSettled`), strictly zero Server Actions in `useEffect`. Internal modality views (`Labs & Trends` | `Imaging` | `Other` | `Orders`) switch cleanly over the pre-fetched patient bundle using `useSyncExternalStore` for persisted view preferences.
- **On-Demand Print/PDF Export**: Follow `InBodyReportPrintDialog.tsx` + `@media print` pattern for bilingual AR/EN **Order Requisitions** (with `qrcode.react` upload QR) and **Clinician-Approved Clinical Reports** (strictly excluding `preliminary` / `extraction_failed` records).
- **Scoped Public Upload Portal (`/upload/[token]`)**: Shared `src/modules/upload-tokens/` backed by Redis SHA-256 hashed tokens, `IUploadTargetHandler` registry (`investigation_order` & `service_report`), IP rate limit (`checkRateLimit`), and light clinical theme (`#1C3B2B` / `#C59B48`).
