# Quickstart Validation Guide: Clinical Labs & Investigations Platform

**Feature**: `093-clinical-investigations`  
**Date**: 2026-11-25  
**References**: [data-model.md](./data-model.md) • [contracts/](./contracts/)

---

## Prerequisites

1. **Environment Configuration**: Validated Gemini API key, MariaDB connection, Redis instance, and ERPNext credentials configured in `.env.local` per `src/config/env.ts`.
2. **Live Marely HMS Schema Audit**: Run `python erpnext_hms_seeders/inspect_doctypes.py` to verify target DocTypes (`Lab Test Template`, `Lab Test Template Category`, `Clinical Procedure Template`, `Lab Test`, `Clinical Procedure`, `File`) before running EHR sync tests.
3. **Database & Catalog Readiness**: Apply migration `047-create-investigations-tables.sql`, execute baseline catalog/reference-range seeder, and start the BullMQ workflow worker (`pnpm worker`).

---

## End-to-End Validation Scenarios

### Scenario 1: Dynamic Catalog & Multi-Scope Panel Creation (Zero Deploy)
- **Goal**: Confirm runtime extensibility of tests, sub-analytes, demographic reference ranges, aliases, and panels.
- **Steps**:
  1. Navigate to `/admin/investigations/catalog`.
  2. Create a new laboratory catalog item with 2 sub-analytes (`decimal` scalar kind, canonical unit `mg/dL`, and an exact `mmol/L` conversion rule), male/female reference intervals, and an Arabic alias.
  3. Bundle it alongside an existing radiology study into a `practitioner_personal` panel.
- **Expected Outcome**: Panel is immediately selectable during patient ordering without code edits or restarts; new alias persists in `investigation_aliases`.

### Scenario 2: External Order Dispatch, Printable Requisition & Zero-PII Patient Upload
- **Goal**: Prove external order requisition export, workflow link dispatch, and secure unauthenticated patient upload.
- **Steps**:
  1. From `/admin/patients/[id]?section=investigations`, order a multi-domain panel (labs + ultrasound) with **Dispatch Upload Link** enabled.
  2. Open the Order Detail view (`/admin/investigations/orders/[orderId]`) and trigger **Print Requisition** (AR/EN).
  3. Inspect the minted `/upload/[token]` link in an incognito browser session (unauthenticated).
  4. Upload a multi-page commercial lab PDF, then attempt to upload the exact same PDF a second time and attempt opening an expired/tampered token.
- **Expected Outcome**:
  - Requisition renders cleanly with preparation instructions and QR upload link (`#1C3B2B` / `#C59B48`).
  - `/upload/[token]` displays **only** patient first name, requested test labels, and prep notes (zero chart PII).
  - First upload saves private `File`, transitions order to `document_uploaded`, and resumes the waiting workflow (`wait_for_webhook`); duplicate file upload fails loudly via SHA-256 check; expired/invalid tokens return HTTP `401`/`410`.

### Scenario 3: Google Gemini Multi-Panel Extraction, Unit Mismatch & Ambiguity Handling
- **Goal**: Validate standardized `src/modules/ai/` extraction, catalog matching rules, and fail-loud safety invariants.
- **Steps**:
  1. Run workflow extraction on a multi-page PDF containing CBC + HbA1c + Fasting Glucose reported in `mmol/L` + a decorative section header (*"Biochemistry Profile"*) + an ambiguous short label.
  2. Test a second blurry/unreadable scan image and inspect the state transition.
- **Expected Outcome**:
  - Container heading is stripped cleanly; CBC sub-analytes stay grouped under CBC.
  - Glucose in `mmol/L` converts deterministically (preserving `reportedValue`/`reportedUnit` alongside normalized `mg/dL`) OR flags `unit_mismatch` if an unregistered incompatible unit is supplied — never silently marked `'normal'`.
  - Ambiguous matches surface candidate choices (`mappingStatus = 'ambiguous'`).
  - Unreadable scan transitions result cleanly to `extraction_failed` while retaining the attached private file for manual entry.

### Scenario 4: Ad-Hoc External Ingestion & Retroactive Order Linkage
- **Goal**: Prove external walk-in reports integrate without corrupting clinic order lineage.
- **Steps**:
  1. Upload an external Lipid Profile PDF directly in `/admin/patients/[id]?section=investigations` without selecting an order.
  2. Verify state (`orderId = null`, `entryOrigin = 'ad_hoc_external'`).
  3. Trigger retroactive linkage against an open `awaiting_document` clinic order.
- **Expected Outcome**: Order item status updates cleanly, `orderId` binds, and an immutable audit entry records the linkage.

### Scenario 5: Split-Screen Verification, Optimistic Concurrency, Critical Alerts & Marely HMS Sync
- **Goal**: Verify governance controls, concurrency protection, downstream alerts, and idempotent EHR projection.
- **Steps**:
  1. Open `/admin/investigations/results/[resultId]/review` in two separate browser tabs (`version = 1`).
  2. In Tab 1, promote an unrecognized lab label into an alias, review a critical value (e.g., `HbA1c = 10.8%`), and click **Verify & Sign Off**.
  3. Attempt to click **Verify & Sign Off** in stale Tab 2 (`expectedVersion = 1`).
- **Expected Outcome**:
  - Tab 1 promotes result to `final`, persists immutable `VerificationAudit` diff, inserts indexed `investigation_observations`, fires critical alert in Shift Cockpit & patient alert banner, evaluates `ClinicalActionEvaluator`, and syncs idempotently to Marely HMS (`Lab Test` / `Clinical Procedure` with zero `Sample Collection`).
  - Tab 2 fails loudly with `ConflictError` (`409`) without overwriting Tab 1's verification.

### Scenario 6: Longitudinal Biomarker Trends & On-Demand Clinician PDF Export
- **Goal**: Confirm sub-second trend querying inside `PatientProfileWorkspace` and controlled patient export boundaries.
- **Steps**:
  1. Navigate to `/admin/patients/[id]?section=investigations` for a patient with 3+ verified historical lab dates.
  2. Toggle between chronological Biomarker Matrix and Sparkline Trend view; inspect the browser Network tab while switching sections (`?section=vitals`, `?section=investigations`).
  3. Export a verified clinical report PDF for the patient, and confirm unverified `preliminary` results are excluded and `/portal/*` exposes no raw analytics dashboard.
- **Expected Outcome**:
  - Single-patient dossier renders via `GET /api/admin/patients/[id]/sections` (`Promise.allSettled`) with zero Server Action POST revalidation loops and zero SSE notification stream disconnects.
  - Exported bilingual PDF contains solely clinician-verified results and reference intervals.

---

## Automated Verification Commands

Run the full repository validation gate after implementation:

```bash
pnpm lint
pnpm lint:boundaries
pnpm type-check
pnpm test
pnpm build
```

**Expected Outcome**: Zero ESLint warnings, zero Dependency Cruiser boundary violations, zero TypeScript strict errors, 100% passing Vitest unit/integration suites, and clean Next.js production build.
