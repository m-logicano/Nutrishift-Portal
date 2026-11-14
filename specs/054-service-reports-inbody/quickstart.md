# Quickstart & Verification Guide: Dynamic Service Reports & InBody Dial H30

**Feature**: `054-service-reports-inbody`  
**Date**: 2026-11-11

---

## 1. Prerequisites

1. Verify MariaDB pool (`DATABASE_URL` or `MARIADB_*`) and `GEMINI_API_KEY` exist in `.env.local`.
2. Apply migration `src/server/db/migrations/033-create-service-reports-tables.sql` (automatic via `pnpm seed:comms` or migration runner).
3. Ensure `SRV-INBODY-BASIC` exists in Catalog linked to Account `4130 - InBody Body Composition Analysis Fees`.

---

## 2. End-to-End Validation Scenarios

### Scenario 1: Patient Profile Shell & Nested Sub-Routes (P0 Fix F-12)
1. Open `/admin/patients/[id]`.
2. Click navigation links for `Documents`, `Vitals`, `InBody`, `Invoices`, `Audit`.
3. **Verify**: URL switches to `/admin/patients/[id]/vitals`, `/inbody`, etc.; middle-click opens sub-route independently; only the active ledger data fetches on the server; `PatientDetailsTabs.tsx` no longer exists.

### Scenario 2: InBody App Guest Mode Screenshot → AI Extraction → Verification
1. Open `/admin/patients/[id]/inbody` → use **Quick InBody Assessment Capture** (`Upload App Screenshot / PDF`), or redeem package entitlement / standalone invoice.
2. Drop an InBody App Guest Mode PNG screenshot into the upload zone on `/admin/patients/[id]/inbody` or `/admin/services/reports/[reportId]/review`.
3. **Verify**:
   - File uploads privately via `uploadDocumentService` (`isPrivate = true`, `/api/storage/files/[fileId]`).
   - AI extracts Weight, PBF%, SMM, Visceral Fat, BMR, WHR, InBody Score into `preliminary` status with per-field confidence badges.
4. Edit one field (e.g., correct SMM), click **Verify & Sync**.
5. **Verify**:
   - Report becomes `final`, `version` increments, `verification_audit_json` records `humanCorrectedFields`.
   - `/admin/patients/[id]/inbody` shows the new entry with Weight, SMM, PBF, and Visceral Fat trend deltas.
   - `/admin/patients/[id]/vitals` shows synced ERPNext `Vital Signs` tagged `[serviceReportId:...]` with `inbodyFileUrl` attachment link.

### Scenario 3: InBody Dial H30 Hardware LCD 4-Metric Quick Entry
1. Select **H30 LCD (4 Readings)** on `/admin/patients/[id]/inbody`.
2. Enter Weight `80`, PBF `25.0`, SMM `33.2`, Visceral Fat `11`. Patient height is `175 cm`.
3. **Verify**: Preliminary report computes `BFM = 20.0 kg`, `FFM = 60.0 kg`, `BMI = 26.12`, `Katch-McArdle BMR = 1666 kcal` via `FormulaRegistry`.

### Scenario 4: Optimistic Locking Conflict & Partial Sync Retry
1. Open the same `preliminary` report in two browser tabs (`version = 1`).
2. Verify in Tab A (`version` becomes `2`). Submit Tab B (`expectedVersion = 1`).
3. **Verify**: Tab B displays loud `ConflictError` prompt and refuses silent overwrite.
4. Simulate ERPNext API failure during sync after MariaDB verification: confirm report status is `final`, Target 1 `inbody_assessments` is `synced`, Target 2 `erpnext_vital_signs` is `failed`, and clicking **Retry Target** syncs Target 2 without creating duplicate rows in `patient_inbody_assessments`.

---

## 3. Verification Gate

```bash
pnpm lint && pnpm type-check && pnpm test && pnpm build
```
