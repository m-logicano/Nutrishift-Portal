# Dynamic Multi-Device Body Composition & Collective InBody File Import Engine

**Document Path**: `docs/superpowers/specs/2026-11-22-inbody-multi-device-collective-import-design.md`  
**Created**: 2026-11-22  
**Status**: Pending Approval (Superpowers Design Document)  
**Target Module**: `src/modules/service-reports/` & `src/components/admin/patients/`

---

## 1. Intent and The Why

NutriShift clinical dietitians and medical staff evaluate patient body composition (weight, skeletal muscle mass, body fat percentage, visceral fat level, basal metabolic rate) over time to track nutritional interventions.

The clinic utilizes multiple hardware analyzers:
- **InBody Dial H30** (basic consumer analyzer with 4-metric LCD: Weight, PBF, SMM, Visceral Fat).
- **InBody Dial H40** (enhanced analyzer exporting comprehensive daily collective CSVs, containing Soft Lean Mass, Leg Muscle Level, and Segmental Balance evaluations).
- **Future Analyzers** (professional clinical models like InBody 270/770, Tanita, Accuniq, DEXA).

Currently, clinics export collective CSV files from the analyzer (such as `InBody-20261122.csv`) that aggregate all measurements taken on that device for the day. These files:
1. Contain **no direct patient ID or name** (anonymous device scans).
2. Accumulate multiple patient scans throughout the day.
3. Feature model-specific columns (e.g., `Soft Lean Mass(kg)`, `Leg Muscle Level(Level)` on H40) that exceed the rigid columns of the existing `patient_inbody_assessments` table.

Clinicians need a flexible, schema-driven capture modal accessible directly from both the **Patient Documents view (Tab 3)** and the **Patient InBody view (Tab 6)**. When importing from a collective file for a patient, staff must be able to:
- Preview all scans in the file with automatic duplicate detection (skipping scans already imported).
- Filter and select one or multiple scans belonging to this patient (e.g. "Last 1", "Last 5", or custom row picking).
- Review selected scans inside a dynamic **interactive tabs/slider interface** where individual records can be inspected, adjusted, or removed before final batch commitment.
- **Pin a baseline or milestone scan** so that longitudinal trends compare the latest measurement against the pinned baseline (or preceding scan), mirrored on the **Patient Dossier (Tab 1)** for immediate first-paint clinical orientation.

---

## 2. Goals, Non-Goals, and Anti-Goals

### Goals
1. **Dynamic Multi-Device Registry**:
   - Establish an open/closed device registry (`BodyCompositionDeviceRegistry`) with initial specifications for `InBody H30` and `InBody H40`, extensible to future models without modifying core workflow engines.
   - Define canonical field mappings, bounds, and formula derivation rules per device.
2. **Collective Daily File Parser & Idempotent Deduplication**:
   - Parse collective daily CSV files, automatically detecting the device model (`H40`, `H30`) and parsing timestamps (`YYYYMMDDHHmmss` e.g., `20261121012314` -> ISO `2026-11-21T01:23:14.000Z`).
   - Construct a deterministic natural key `external_scan_id` (`{deviceModel}-{timestamp}`) to guarantee zero duplicate records upon re-uploading the daily file.
   - Database lookup to badge records as `New` vs `Already Imported`.
3. **Multi-Record Flexible Modal (`PatientInBodyCaptureModal`)**:
   - Accessible via Tab 6 (InBody ledger) and Tab 3 (Documents).
   - Support both **Manual Entry** (device-tailored form) and **CSV Auto-Fill** (single CSV or collective InBody export).
   - In collective CSV mode, provide preset filter buttons:
     - `[الأحدث (Last 1)]` (auto-selects the latest unimported record)
     - `[آخر 5 فحوصات (Last 5)]`
     - `[غير المستورد فقط (All Unimported)]`
     - Custom row checkbox selection.
   - Render selected records in an interactive **Multi-Record Review Slider/Tabs component** allowing clinicians to navigate between scans, edit metrics or notes, delete unwanted rows, and commit the batch to the active patient file in one transaction.
4. **Database & Schema Scalability**:
   - Enhance MariaDB `patient_inbody_assessments` table:
     - `device_model VARCHAR(32) NOT NULL DEFAULT 'H30'`
     - `external_scan_id VARCHAR(128) NULL UNIQUE`
     - `extended_metrics_json JSON NULL` (storing `softLeanMassKg`, `legMuscleLevel`, `segmentalBalance`, etc.)
     - `is_pinned TINYINT(1) NOT NULL DEFAULT 0`
     - `pinned_at DATETIME NULL`
     - `pinned_by VARCHAR(128) NULL`
5. **InBody Pinning System**:
   - Clinicians can pin any verified assessment as the reference baseline.
   - `PatientInBodyTrendsCard` on Tab 6 enables switching or dual display: `Latest vs Previous` and `Latest vs Pinned Baseline`.
   - `PatientInBodyHistoryTable` displays a pinned badge and quick pin/unpin action.
   - Cache a lightweight snapshot (`< 1KB`) in ERPNext `custom_pinned_inbody_json` on the `Patient` DocType to power `PatientPinnedInBodyCard` on Tab 1 Dossier with instant 0ms SSR paint.

### Non-Goals
- Automatically guessing and splitting one daily file across 20 different patients simultaneously in this iteration. The workflow in this scope is **patient-centric**: the clinician opens the patient's dossier, drops the day's file, and selects the scan(s) for that patient. (Centralized clinic queue batch-mapping can reuse the parser and registry later).
- Altering the existing Gemini AI OCR screenshot pipeline; this feature adds structured collective file ingestion alongside manual entry.

### Anti-Goals
- Hardcoding CSV column strings or formula selectors in React components.
- Silently swallowing parse errors or duplicate entries.
- Requiring destructive MariaDB schema migrations whenever a new body composition device model is onboarded.

---

## 3. Approaches Considered

| Approach | Description | Pros | Cons / Tradeoffs | Decision |
|---|---|---|---|---|
| **Approach 1: Universal Multi-Device Modal with Interactive Multi-Record Review** | Schema-driven device registry; modal with manual entry + collective CSV parser; multi-scan tabs/slider review; MariaDB `extended_metrics_json` + `external_scan_id` deduplication; full pinning across Tab 1 and Tab 6. | Completely extensible; zero duplicates; human-in-the-loop review of all selected records before save; unified UX in Tab 6 and Tab 3. | Requires comprehensive modal state management (candidate grid -> review carousel). | **Adopted** |
| **Approach 2: Split Entry Tools** | Keep existing quick capture as-is, build a separate standalone CSV import page/dialog. | Faster to build initial modal. | Disjointed UX; clinicians cannot review/adjust metrics using standard verification controls; duplication of capture logic. | Rejected |
| **Approach 3: Direct Headless Sync** | Upload CSV, click "Import Last N" directly to DB without review. | Minimal UI needed. | High clinical risk; impossible to review anomalies, fix device errors, or add clinical notes. | Rejected |

---

## 4. Architectural Design & Component Placement

### Layer 1: Domain & Registry (`src/modules/service-reports/domain/`)
1. **Device Specification (`body-composition-device.types.ts`)**:
   ```typescript
   export type BodyCompositionDeviceModel = 'H30' | 'H40' | 'INBODY_270' | 'INBODY_770' | 'GENERIC_BIA';

   export interface DeviceMetricFieldDef {
     readonly key: string;
     readonly labelEn: string;
     readonly labelAr: string;
     readonly unit?: string;
     readonly dataType: 'decimal' | 'integer' | 'percentage' | 'ratio' | 'string';
     readonly required: boolean;
     readonly isExtended?: boolean; // Stored in extended_metrics_json
   }

   export interface BodyCompositionDeviceSpec {
     readonly model: BodyCompositionDeviceModel;
     readonly nameEn: string;
     readonly nameAr: string;
     readonly templateId: string;
     readonly serviceCode: string;
     readonly csvHeaderSignature: readonly string[]; // Substring matches to detect device
     readonly fields: readonly DeviceMetricFieldDef[];
     readonly parseRow: (rawRow: Record<string, string>) => ParsedScanMetrics;
   }
   ```
2. **Device Specifications & Concrete Headers**:
   - `inbody-h30.spec.ts`: Dial H30 fields (Weight, SMM, PBF, Visceral Fat, BMI, BFM, FFM, BMR, WHR, TBW).
   - `inbody-h40.spec.ts`: Dial H40 fields derived from authoritative machine export signature:
     - `Date` (YYYYMMDDHHmmss e.g., `20261121012314`)
     - `Measurement device.` (`H40`)
     - `Weight(kg)` (decimal)
     - `Skeletal Muscle Mass(kg)` (decimal)
     - `Soft Lean Mass(kg)` (decimal, extended)
     - `Body Fat Mass(kg)` (decimal)
     - `BMI(kg/m²)` (decimal)
     - `Percent Body Fat(%)` (percentage)
     - `Basal Metabolic Rate(kcal)` (integer)
     - `InBody Score` (integer)
     - `Waist Hip Ratio` (ratio)
     - `Visceral Fat Level(Level)` (integer)
     - `Upper-Lower`, `Upper`, `Lower` (segmental balance flags, extended)
     - `Leg Muscle Level(Level)` (decimal/integer, extended)
   - Height Strategy: InBody H40 export does not contain raw height, but includes device-calculated BMI. The parser will pre-fill `heightCm` from the patient's existing vital signs / dossier where available, and clinicians can verify or enter it in the modal review slider.
3. **Device Registry (`body-composition-device.registry.ts`)**:
   - Singleton registry with `registerDeviceSpec`, `getDeviceSpec(model)`, `detectDeviceFromHeaders(headers)`.
   - Bridges to `serviceReportTemplateRegistry` so `/admin/services/reports/[reportId]/review` recognizes `SRV-INBODY-H40` and `tmpl-srv-inbody-h40-basic`.
4. **Pinned Snapshot Schema (`pinned-inbody.types.ts`)**:
   ```typescript
   export const PinnedInBodySnapshotSchema = z.object({
     assessmentId: z.string().uuid(),
     assessedAt: z.string(),
     weightKg: z.number(),
     smmKg: z.number().nullable(),
     pbf: z.number().nullable(),
     bmi: z.number().nullable(),
     visceralFatLevel: z.number().int().nullable(),
     bmrKcal: z.number().int().nullable(),
     deviceModel: z.string(),
     pinnedAt: z.string(),
     pinnedBy: z.string(),
   });
   export type PinnedInBodySnapshot = z.infer<typeof PinnedInBodySnapshotSchema>;
   ```

### Layer 2: Infrastructure & Data Access (`src/modules/service-reports/infrastructure/`)
1. **Database Schema Update (`src/server/db/schema.ts`)**:
   - Update `capture_method` ENUM on both `patient_inbody_assessments` and `service_reports` to include `'device_file_import'`.
   - Update `PATIENT_INBODY_ASSESSMENTS_TABLE_SQL`:
     ```sql
     ALTER TABLE patient_inbody_assessments
       MODIFY COLUMN capture_method ENUM('app_ai_ocr', 'hardware_lcd_derived', 'manual_full', 'device_file_import') NOT NULL,
       ADD COLUMN device_model VARCHAR(32) NOT NULL DEFAULT 'H30' AFTER capture_method,
       ADD COLUMN external_scan_id VARCHAR(128) NULL UNIQUE AFTER device_model,
       ADD COLUMN extended_metrics_json JSON NULL AFTER external_scan_id,
       ADD COLUMN is_pinned TINYINT(1) NOT NULL DEFAULT 0 AFTER extended_metrics_json,
       ADD COLUMN pinned_at DATETIME NULL AFTER is_pinned,
       ADD COLUMN pinned_by VARCHAR(128) NULL AFTER pinned_at,
       ADD INDEX idx_inbody_external_scan (external_scan_id),
       ADD INDEX idx_inbody_patient_pinned (patient_id, is_pinned);
     ```
2. **Repository Enhancements (`inbody-assessment.repo.ts`)**:
   - `checkExistingScanOwnership(scanIds: string[])`: Returns a map `{ [scanId: string]: { patientId: string; assessedAt: string } }` allowing the UI to differentiate:
     - `available`: Scan is new and unassigned.
     - `already_imported_same_patient`: Scan already recorded for this patient (disabled to prevent duplicate entries).
     - `already_imported_other_patient`: Scan belongs to another patient file (strictly locked/disabled to prevent cross-patient corruption).
   - `batchUpsertAssessments(records: UpsertInBodyAssessmentInput[])`: Performs transactional multi-row writes with optimistic locking.
   - `setPinnedAssessment(patientId: string, assessmentId: string, staffUser: string)`: Atomic pin toggle.
   - `clearPinnedAssessment(patientId: string)`: Atomic unpin.
   - `getPinnedAssessment(patientId: string)`: Fast query for pinned baseline.
3. **Collective CSV Parser (`inbody-collective-csv.parser.ts`)**:
   - Handles comma/semicolon delimited files, CRLF/LF.
   - Auto-detects device from headers or `Measurement device.` column.
   - Formats `Date` column (`20261121012314` -> `2026-11-21 01:23:14`).
   - Calculates deterministic `externalScanId` = `${deviceModel}-${rawDate}`.
4. **Privacy & File Handling**:
   - The collective daily CSV contains scans of multiple patients; it is processed in-memory (transient `Buffer` or `FormData`) and **never stored as a raw file in an individual patient's document ledger** (`document_id = NULL`), avoiding clinical privacy breaches.

### Layer 3: Application Server Actions (`src/actions/inbody-capture.ts`)
- `parseCollectiveScanFileAction(formData: FormData)`:
  - Takes uploaded CSV file, parses rows, detects device spec, queries `inbodyAssessmentRepository.checkExistingScanOwnership` for duplicate and ownership metadata.
  - Returns: `{ success: true, deviceModel, totalFound, duplicatesCount, scans: CandidateScan[] }`.
- `batchImportPatientInBodyAction(input: BatchImportInput)`:
  - Validates array of selected scans against device verified schema.
  - Generates `ServiceReport` records with `status = 'final'` (since they undergo human review in the modal before submission) and `billingSource = 'direct_clinical'`.
  - Transactionally creates assessments in `patient_inbody_assessments`.
  - Enforces failure isolation on ERPNext Vital Signs sync: updates the latest scan's weight/BMI in a detached `try/catch` block so external ERPNext latency or missing height never aborts the MariaDB clinical ledger transaction.
  - Emits revalidation tag `patient-{patientId}`.
- `pinPatientInBodyAction(input: { patientId: string; assessmentId: string })`:
  - Enforces staff auth.
  - Sets `is_pinned = 1` in MariaDB (clearing previous pinned for that patient).
  - Updates `Patient.custom_pinned_inbody_json` on ERPNext with `< 1KB` snapshot for instant Tab 1 SSR paint.
- `unpinPatientInBodyAction(input: { patientId: string })`:
  - Clears `is_pinned` in MariaDB and ERPNext.

### Layer 4: Presentation & UI (`src/components/admin/patients/inbody/`)
1. **`PatientInBodyCaptureModal.tsx`**:
   - Modal trigger button in:
     - Tab 6 (`PatientInBodyQuickCapture` or replacing it with modern action header).
     - Tab 3 (`PatientDocumentsGrid` header).
   - Mode Tabs: `[إدخال يدوي (Manual Entry)]` | `[استيراد من ملف CSV (Import CSV)]`.
   - In CSV Mode:
     - Dropzone for file.
     - Once parsed, displays **Found Records Grid**:
       - Filter Pills: `[الأحدث (Last 1)]`, `[آخر 5 (Last 5)]`, `[عرض الكل (All)]`, `[تحديد غير المستورد فقط]`.
       - Rows display: Date/time, Weight, SMM, PBF, Status (`جديد` vs `تم الاستيراد سابقاً`).
       - Selection checkboxes.
     - Selected records flow into the **Multi-Record Review Slider/Tabs**:
       - Tab per selected scan with date badge, delete/remove button.
       - Clinician can review metrics, edit values or notes.
     - Loud confirmation button: `استيراد [N] قياسات محددة للمريض`.
2. **`PatientInBodyTrendsCard.tsx`** (Tab 6):
   - Adds toggle / comparison mode:
     - Option A: Latest vs Preceding scan (default).
     - Option B: Latest vs Pinned Baseline (when a pinned scan exists).
3. **`PatientInBodyHistoryTable.tsx`** (Tab 6):
   - Adds a "Pinned" indicator badge to the pinned row.
   - Action column includes "Pin as Baseline" / "Unpin" button with confirmation dialog.
4. **`PatientPinnedInBodyCard.tsx`** (Tab 1 Dossier):
   - Placed in `PatientFullDossierCards` alongside Pinned Food Recall and Pinned Symptoms cards.
   - Displays pinned baseline date, weight, SMM, PBF, visceral fat, and link to Tab 6.

---

## 5. What is Left to the Builder
- Precise Tailwind spacing and styling details adhering to the light clinical palette (`#1C3B2B` forest, `#C59B48` ochre, slate-50/100 surfaces).
- Exact test fixtures covering edge CSVs (missing optional values, zero-padded dates, corrupted rows).
- Dynamic error banners and Arabic/English copy additions in `src/copy/diagnostics.ar.ts` and `diagnostics.en.ts`.

---

## 6. Verification and Testing Gates
1. **Automated Unit Tests**:
   - CSV Parser test: parses `InBody-20261122.csv` (`H40`), extracts metrics, parses date `20261121012314`, generates correct `externalScanId`.
   - Device Registry test: verifies H30 and H40 specs and field bounds.
   - Deduplication test: detects existing scan IDs and marks candidates as `isDuplicate: true`.
   - Multi-record import action test: verifies batch transaction and DB writes.
   - Pin/Unpin action test: verifies atomic DB update and ERPNext mirror.
2. **Type Check & Lint**:
   - `pnpm type-check` (zero errors).
   - `pnpm lint` (zero warnings).
   - `pnpm test` (all tests passing).
