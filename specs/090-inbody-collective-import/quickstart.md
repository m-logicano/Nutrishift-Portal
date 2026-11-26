# Quickstart: Validating Multi-Device InBody Collective CSV Import & Pinning

**Feature**: `090-inbody-collective-import`  
**Phase**: 1 (Design & Contracts)

This guide documents runnable validation scenarios that prove the feature works end-to-end.

---

## Prerequisites

1. MariaDB running with database connection configured in `.env`.
2. ERPNext test or local instance configured in `.env`.
3. Sample collective CSV file available (e.g., `InBody-20261122.csv`).

---

## Scenario 1: Parse Collective H40 CSV via Route Handler

Prove that the CSV file is parsed, the H40 device model is detected, timestamps are converted, and metrics are extracted without triggering Next.js router revalidation.

### Test Command
```bash
pnpm test src/modules/service-reports/infrastructure/parsers/__tests__/inbody-collective-csv.parser.test.ts
```

### Expected Output
- Parser identifies device model as `H40`.
- Extracted `externalScanId` matches `H40-20261121012314`.
- Weight is `98.0 kg`, SMM is `38.0 kg`, PBF is `31.8%`.
- Extended metrics contains `softLeanMassKg: 63.1`, `legMuscleLevel: 7.0`.

---

## Scenario 2: Duplicate Scan Detection (Option A)

Prove that already-imported scans are flagged and cannot be re-selected.

### Test Command
```bash
pnpm test src/app/api/admin/inbody/parse-csv/__tests__/route.test.ts
```

### Expected Output
- A scan ID already in `patient_inbody_assessments` returns `duplicateStatus: 'already_imported_same_patient'` or `'already_imported_other_patient'`.
- Duplicate count is accurately reflected in response payload.

---

## Scenario 3: Batch Import & Failure-Isolated ERPNext Vitals Sync

Prove that multiple selected scans are batch-imported for a patient and ERPNext Vital Signs sync failure does not roll back MariaDB records.

### Test Command
```bash
pnpm test src/actions/__tests__/inbody-capture.action.test.ts
```

### Expected Output
- `batchImportPatientInBodyAction` writes records into `patient_inbody_assessments` with status `'final'`.
- If ERPNext Vital Signs sync fails or patient has no height, `vitalsSyncStatus` returns `'skipped'` or `'failed'` without aborting MariaDB insertion.

---

## Scenario 4: Pinning Baseline & Tab 1 Dossier First-Paint

Prove that pinning an assessment updates MariaDB and mirrors a `< 1KB` snapshot to ERPNext.

### Test Command
```bash
pnpm test src/components/admin/patients/__tests__/PatientPinnedInBodyCard.test.tsx
pnpm test src/components/admin/patients/__tests__/PatientInBodyTrendsCard.test.tsx
```

### Expected Output
- Pinning sets `is_pinned = 1` in MariaDB and updates `Patient.custom_pinned_inbody_json`.
- `PatientPinnedInBodyCard` renders on Tab 1 with baseline date and metrics.
- `PatientInBodyTrendsCard` on Tab 6 shows delta vs pinned baseline.

---

## Scenario 5: Full Project Verification Gate

Run before marking feature complete:
```bash
pnpm lint && pnpm type-check && pnpm test && pnpm build
```
All commands must pass with zero errors and zero warnings.
