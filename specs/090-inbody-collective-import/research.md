# Research & Technical Decisions: Dynamic Multi-Device Body Composition & Collective InBody Import

**Feature**: `090-inbody-collective-import`  
**Phase**: 0 (Outline & Research)  
**Status**: Completed & Validated

---

## Decision 1: Collective CSV Ingestion Architecture & Next.js App Router Compliance (Rule 15)

### Context
InBody analyzers (e.g. H40, H30) export daily collective CSV files (like `InBody-20261122.csv`) that accumulate all tests conducted that day without patient names/IDs. The client needs to upload the file, parse rows, detect the device model, check database ownership, and return candidate scans with duplicate flags.

### Decision
Implement the parsing and duplicate-checking stage as an HTTP **Route Handler** (`POST /api/admin/inbody/parse-csv`) instead of a Server Action (`'use server'`).

### Rationale
- **Constitution & Rule 15 Compliance**: Per `AGENTS.md` and `architectural-errors-log.md #008`, Server Actions are strictly for state mutations. Calling a Server Action for read-only / draft operations triggers Next.js App Router automatic router revalidation (`POST` followed by full `GET` RSC re-render), which tears down client state and causes infinite revalidation ping-pongs.
- File parsing and duplicate lookup do NOT mutate database state; they simply return in-memory candidate scan structures to the client modal.
- Uploading large CSV files via `FormData` to a standard Route Handler is lightweight, streaming-friendly, and returns clean JSON.
- Actual persistence of selected scans to the patient's record is a mutation and will be executed by the Server Action `batchImportPatientInBodyAction`.

### Alternatives Evaluated
- *Server Action for parsing*: Rejected due to Rule 15 violation and revalidation thrashing.
- *Client-side pure JS CSV parsing*: Rejected because client-side parsing still requires querying the server/MariaDB to check existing scan IDs across thousands of historical records, leading to N+1 client queries or leaking cross-patient IDs to the browser.

---

## Decision 2: Deduplication Policy & Deterministic Fingerprinting (Option A)

### Context
Daily CSV files accumulate tests throughout clinic operating hours. Uploading the file multiple times in a day must never produce duplicate patient assessments.

### Decision
Adopt **Option A: Strict Duplicate Locking** with deterministic natural keys:
1. `external_scan_id = "${deviceModel}-${rawTimestamp}"` (e.g., `H40-20261121012314`).
2. Database uniqueness constraint on `patient_inbody_assessments (external_scan_id)`.
3. In candidate grid:
   - If scan exists in database for this patient: badge `تم الاستيراد سابقاً (Already Imported)` and disable checkbox.
   - If scan exists in database for another patient: badge `مستورد لمريض آخر (Imported for another patient)` and strictly lock checkbox.
   - Server-side guard in `batchImportPatientInBodyAction` re-verifies ownership and aborts if an already-assigned scan is claimed.

### Rationale
- Medical data integrity is paramount: no two records should represent the same physical measurement.
- Prevents accidental double-clicking, multiple uploads, or accidental cross-patient misattribution.

### Alternatives Evaluated
- *Option B (Overwrite/Update on re-import)*: Rejected by stakeholder; overwriting risks corrupting clinical verification audits.
- *Random UUID without deduplication key*: Rejected; allows duplicate records on repeated CSV uploads.

---

## Decision 3: Capture Method Blast Radius & Database Migration

### Context
Both MariaDB tables (`patient_inbody_assessments` and `service_reports`) and the Zod enum `InBodyCaptureMethodSchema` currently only define `'app_ai_ocr'`, `'hardware_lcd_derived'`, and `'manual_full'`.

### Decision
Add `'device_file_import'` across the entire blast radius:
1. Zod Schema: `InBodyCaptureMethodSchema` in `src/modules/service-reports/domain/service-report.types.ts`.
2. MariaDB Tables: `ALTER TABLE patient_inbody_assessments MODIFY COLUMN capture_method ENUM(...)` and `ALTER TABLE service_reports MODIFY COLUMN capture_method ENUM(...)`.
3. Repository rows & Mappers: `InBodyAssessmentRow` and `ServiceReportRow`.
4. Downstream Sync Adapter: `InBodyLedgerSyncAdapter` and `ISyncAdapter.captureMethod`.
5. UI & Copy: Add `'device_file_import'` localized labels in `src/copy/diagnostics.ar.ts` and `diagnostics.en.ts`.

### Rationale
- Fail Loud Principle: Mismatched ENUM values in MariaDB throw fatal runtime constraint errors.
- Clean taxonomy: Distinguishes automated file imports from manual full entry or AI OCR.

---

## Decision 4: Open/Closed Device Registry & Extended Metrics Storage

### Context
Analyzers have divergent metrics:
- H30 outputs 4 LCD metrics (Weight, SMM, PBF, Visceral Fat) + derived values.
- H40 outputs Soft Lean Mass (SLM), Leg Muscle Level, Upper-Lower segmental flags.
- InBody 770 / Tanita output ECW/TBW ratio, segmental impedance, phase angle.

### Decision
1. Establish `BodyCompositionDeviceRegistry` with typed specifications (`BodyCompositionDeviceSpec`).
2. In MariaDB `patient_inbody_assessments`:
   - Keep canonical columns for common BIA metrics (`weight_kg`, `smm_kg`, `bfm_kg`, `ffm_kg`, `pbf`, `bmi`, `visceral_fat_level`, `bmr_kcal`, `whr`, `inbody_score`, `tbw_liters`).
   - Add `device_model VARCHAR(32) NOT NULL DEFAULT 'H30'`.
   - Add `extended_metrics_json JSON NULL` storing model-specific metrics (`softLeanMassKg`, `legMuscleLevel`, `segmentalBalance`).
3. Register `INBODY_H40_BASIC_TEMPLATE` in `serviceReportTemplateRegistry` so downstream `/admin/services/reports/[reportId]/review` recognizes H40 reports.

### Rationale
- Open/Closed Principle: Adding a new device in the future requires creating one spec file and registering it, with zero SQL migrations.
- Extensible UI: The review slider renders standard fields + any dynamic extended fields declared by the detected device spec.

---

## Decision 5: Privacy & Transient File Processing

### Context
A collective daily CSV contains multiple patients' health measurements.

### Decision
Process collective CSVs in-memory (transient `Buffer` or `FormData`) without persisting the multi-patient file to ERPNext File storage or attaching it to an individual patient's document ledger (`document_id = NULL`).

### Rationale
- Compliance & Privacy: Attaching a file with other patients' timestamps and body weights to Patient A's permanent EHR record violates healthcare privacy and GDPR/HIPAA standards.

---

## Decision 6: Longitudinal Baseline Pinning Architecture

### Context
Clinicians need to pin an initial baseline or milestone scan to evaluate long-term body composition trends.

### Decision
1. In MariaDB `patient_inbody_assessments`: add `is_pinned TINYINT(1) NOT NULL DEFAULT 0`, `pinned_at DATETIME NULL`, `pinned_by VARCHAR(128) NULL`.
2. Atomic Server Actions: `pinPatientInBodyAction` and `unpinPatientInBodyAction`.
3. Mirror a compact `< 1KB` snapshot in ERPNext `Patient.custom_pinned_inbody_json`:
   ```json
   {
     "assessmentId": "uuid",
     "assessedAt": "2026-11-21T01:23:14.000Z",
     "weightKg": 98.0,
     "smmKg": 38.0,
     "pbf": 31.8,
     "bmi": 32.2,
     "visceralFatLevel": 14,
     "deviceModel": "H40",
     "pinnedAt": "2026-11-22T19:00:00.000Z",
     "pinnedBy": "dr.ahmed@nutrishift.com"
   }
   ```
4. Tab 1 Dossier: Renders `PatientPinnedInBodyCard` directly from server-side profile with 0ms first-paint SSR.
5. Tab 6 Trends: `PatientInBodyTrendsCard` computes delta against the pinned baseline (or preceding scan).
