# Feature Specification: Dynamic Multi-Device Body Composition & Collective InBody File Import

**Feature Branch**: `090-inbody-collective-import`  
**Feature Number**: `090`  
**Created**: 2026-11-22  
**Status**: Ready for Implementation Planning  
**Input**: Collective InBody CSV export (`InBody-20261122.csv`), multi-device support (H30, H40, extensible), candidate preview with Option A duplicate locking, multi-record review carousel, and longitudinal baseline pinning across Patient Profile Tab 1 (Dossier), Tab 3 (Documents), and Tab 6 (InBody).

---

## 1. Executive Summary & Context

NutriShift clinical dietitians and medical staff evaluate patient body composition over time to track clinical nutritional interventions.

The clinic utilizes multiple hardware body composition analyzers:
- **InBody Dial H30** (consumer analyzer with 4-metric LCD: Weight, PBF, SMM, Visceral Fat).
- **InBody Dial H40** (enhanced analyzer exporting daily collective CSVs containing Soft Lean Mass, Leg Muscle Level, and Segmental Balance evaluations).
- **Future Analyzers** (professional clinical models like InBody 270/770, Tanita, Accuniq, DEXA).

Clinics export collective CSV files from the analyzer (e.g., `InBody-20261122.csv`) that aggregate all measurements taken on that device for the day without patient names/IDs.

Clinicians need a flexible capture modal accessible directly from both **Patient Documents (Tab 3)** and **Patient InBody (Tab 6)**. When importing from a collective file for a patient, staff must be able to:
1. Preview all scans in the file with automatic duplicate detection (skipping scans already imported).
2. Filter and select one or multiple scans belonging to this patient (e.g. "Last 1", "Last 5", or custom row picking).
3. Review selected scans inside an interactive **tabs/slider interface** where individual records can be inspected, adjusted, or removed before final batch commitment.
4. **Pin a baseline or milestone scan** so that longitudinal trends compare the latest measurement against the pinned baseline (or preceding scan), mirrored on the **Patient Dossier (Tab 1)** for immediate first-paint clinical orientation.

---

## 2. User Scenarios & Testing *(mandatory)*

### User Story 1 - Collective CSV File Ingestion & Deduplication (Priority: P1)

As a clinic dietitian or receptionist,  
I want to upload a daily collective InBody CSV file from the machine (e.g. InBody H40 export) directly into the patient's capture modal,  
So that I can see all scans taken today, immediately filter out duplicates, and select the specific test(s) belonging to this patient without retyping numbers.

**Why this priority**: Eliminates manual data entry errors from machine screens/exports and guarantees zero duplicates in patient records.

**Independent Test**: Upload `InBody-20261122.csv` (containing `H40` measurement `20261121012314`). Verify the candidate grid displays the test with device `H40`, timestamp, weight `98.0 kg`, SMM `38.0 kg`, and status `New`. Click "Last 1" to auto-select the test.

**Acceptance Scenarios**:
1. **Given** a collective CSV containing 5 rows (3 new, 2 already in the database), **When** parsed via `POST /api/admin/inbody/parse-csv`, **Then** the 2 existing rows are badged `تم الاستيراد سابقاً` and strictly disabled from selection (Option A), while the 3 new rows are selectable.
2. **Given** a collective CSV row whose `external_scan_id` already belongs to Patient B, **When** staff attempts to import for Patient A, **Then** the server validation rejects the import and prevents cross-patient record collision.
3. **Given** quick filter buttons `[الأحدث (Last 1)]` and `[آخر 5 (Last 5)]`, **When** clicked, **Then** only the most recent unimported scans are selected.

---

### User Story 2 - Multi-Record Review Carousel & Batch Ingestion (Priority: P1)

As a clinician,  
I want to review multiple selected scans in an interactive slider/tabs view before saving them to the patient's file,  
So that I can verify device metrics (Weight, SMM, Soft Lean Mass, PBF, Leg Muscle Level), fill in or adjust patient height, edit clinical notes, and discard unwanted scans.

**Why this priority**: Enforces human-in-the-loop review before persisting clinical records to EHR ledgers.

**Independent Test**: Select 2 candidate scans from the parsed CSV. Verify the modal transitions to the review carousel showing 2 tabs with dates. Edit notes on Tab 1, delete Tab 2, and click "Confirm & Import 1 Record". Verify record persists in MariaDB `patient_inbody_assessments` with `external_scan_id` and `extended_metrics_json`.

**Acceptance Scenarios**:
1. **Given** 3 selected candidate scans, **When** reviewing the slider, **Then** each scan displays its full set of metrics according to its device spec (H40 includes Soft Lean Mass `63.1 kg` and Leg Muscle Level `7.0`).
2. **Given** the patient already has a recorded height in their profile, **When** the review slider renders, **Then** `heightCm` is pre-filled automatically while preserving the device-calculated BMI.
3. **Given** batch confirmation is clicked, **When** transaction executes, **Then** corresponding `ServiceReport` records (status `'final'`, capture method `'device_file_import'`) and `patient_inbody_assessments` records are created, and ERPNext Vital Signs syncs the latest scan's weight in an isolated, non-blocking manner.

---

### User Story 3 - Longitudinal Baseline Pinning (Priority: P2)

As a clinical nutritionist monitoring fat loss and muscle gain over a 3-month care plan,  
I want to pin an InBody assessment as the reference baseline,  
So that the longitudinal trends card compares the current scan against my chosen baseline, and the patient's Overview Dossier (Tab 1) displays the pinned body composition summary immediately upon page load.

**Why this priority**: Critical clinical utility for measuring patient outcomes against initial baseline or specific milestone scans.

**Independent Test**: On Tab 6 (InBody), locate a verified scan in the history table and click "Pin as Baseline". Verify pinned badge appears on the row. Navigate to Tab 1 (Dossier) and verify `PatientPinnedInBodyCard` displays the baseline metrics with 0ms first-paint SSR. Return to Tab 6 and verify `PatientInBodyTrendsCard` displays delta vs pinned baseline.

**Acceptance Scenarios**:
1. **Given** a patient with 4 historical InBody scans, **When** staff pins scan #1, **Then** `is_pinned = 1` in MariaDB, previous pinned flags for that patient are cleared, and a `< 1KB` snapshot is saved to `Patient.custom_pinned_inbody_json` on ERPNext.
2. **Given** a pinned scan exists, **When** viewing `PatientInBodyTrendsCard`, **Then** the card provides a toggle or dual delta: `Latest vs Previous` and `Latest vs Pinned Baseline`.
3. **Given** a staff user clicks "Unpin", **When** confirmed, **Then** the pinned badge is removed and Tab 1 dossier reverts cleanly.

---

### User Story 4 - Multi-Device Extensibility Engine (Priority: P2)

As a developer or clinic administrator adding a new body composition analyzer (e.g. Tanita or InBody 770),  
I want to define a new device specification with custom header signatures and metric fields without changing database schemas or modifying central core workflows,  
So that new devices scale cleanly following the Open/Closed Principle.

**Why this priority**: Future-proofs the diagnostic platform for all NutriShift branches and hardware partners.

**Independent Test**: Register a device spec in `BodyCompositionDeviceRegistry`. Parse a CSV matching that spec's signature. Verify metrics are parsed and saved to `extended_metrics_json` without modifying SQL schemas.

---

### Edge Cases
- **Malformed CSV timestamp**: Dates not matching `YYYYMMDDHHmmss` must fail loudly with an informative parse error rather than inserting corrupted `DATETIME`.
- **Zero or negative weight**: CSV rows with invalid weight <= 0 are rejected by Zod validation with row-specific error messages.
- **Missing patient height in ERPNext**: If height is missing in ERPNext, device-calculated BMI is preserved in MariaDB while ERPNext Vital Signs sync gracefully completes without failing.
- **Large collective CSV (100+ scans)**: The Route Handler parses efficiently in-memory, batches database ownership queries in one `IN (...)` SQL clause, and renders the candidate grid with fast pagination.
- **Privacy preservation**: Multi-patient collective CSVs are processed in-memory (transient `Buffer`) and never attached as a raw file to a patient's document ledger.

---

## 3. Requirements *(mandatory)*

### Functional Requirements
- **FR-001**: System MUST provide an Open/Closed `BodyCompositionDeviceRegistry` supporting `H30`, `H40`, and extensible models.
- **FR-002**: System MUST parse collective daily CSV files via a dedicated Route Handler (`POST /api/admin/inbody/parse-csv`) adhering to Rule 15 (read-only endpoints are HTTP handlers, not Server Actions).
- **FR-003**: System MUST generate deterministic `external_scan_id = ${deviceModel}-${rawTimestamp}` for each scan.
- **FR-004**: System MUST enforce Option A duplicate locking: scans already recorded in MariaDB for any patient are badged and disabled from re-selection.
- **FR-005**: System MUST provide quick-filter selection buttons: `[الأحدث (Last 1)]`, `[آخر 5 (Last 5)]`, and `[غير المستورد فقط (All Unimported)]`.
- **FR-006**: System MUST provide an interactive multi-record review slider/tabs component allowing clinicians to verify metrics, pre-fill height, edit notes, and remove individual candidates before saving.
- **FR-007**: System MUST batch-import selected scans transactionally into `patient_inbody_assessments` and create corresponding `ServiceReport` records (status `'final'`, capture method `'device_file_import'`).
- **FR-008**: System MUST isolate ERPNext Vital Signs synchronization in a detached `try/catch` block so external API issues never roll back MariaDB records.
- **FR-009**: System MUST allow pinning any verified InBody scan, persisting `is_pinned = 1` in MariaDB and caching a `< 1KB` `PinnedInBodySnapshot` in ERPNext `Patient.custom_pinned_inbody_json`.
- **FR-010**: System MUST render `PatientPinnedInBodyCard` on Tab 1 Dossier with instant 0ms SSR paint when a pinned scan exists.
- **FR-011**: System MUST provide launch triggers for `PatientInBodyCaptureModal` in both Tab 6 (InBody) and Tab 3 (Documents).
- **FR-012**: System MUST centralize all English and Arabic copy in `src/copy/diagnostics.*.ts` and `src/copy/patient-profile.*.ts` with zero hardcoded UI strings.

---

## 4. Key Entities

- **BodyCompositionDeviceSpec**: Device identifier, name, header detection signature, field definitions, and metric derivation rules.
- **PatientInBodyAssessmentRecord**: MariaDB record in `patient_inbody_assessments` enhanced with `device_model`, `external_scan_id`, `extended_metrics_json`, `is_pinned`, `pinned_at`, `pinned_by`.
- **CandidateScan**: Parsed in-memory scan from CSV containing timestamp, device model, metrics, and duplicate status (`available`, `already_imported_same_patient`, `already_imported_other_patient`).
- **PinnedInBodySnapshot**: Compact `< 1KB` JSON structure stored in ERPNext `Patient.custom_pinned_inbody_json` containing baseline weight, SMM, PBF, visceral fat, and timestamp.

---

## 5. Success Criteria *(mandatory)*

- **SC-001**: 100% of rows from `InBody-20261122.csv` (`H40`) parse accurately with all canonical and extended metrics (`Soft Lean Mass`, `Leg Muscle Level`) correctly mapped.
- **SC-002**: Re-uploading an already-imported collective CSV shows 100% of previously imported rows as locked/disabled with 0 duplicate records created.
- **SC-003**: Clinicians can select "Last 1" and complete import in under 10 seconds.
- **SC-004**: Tab 1 Dossier renders `PatientPinnedInBodyCard` immediately on initial page load (0ms client hydration delay).
- **SC-005**: All verification gates pass: `pnpm lint`, `pnpm type-check`, `pnpm test`, `pnpm build`.
