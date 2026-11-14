# Quickstart & Verification Guide: Clinical Investigations & Upload Portal

**Feature**: `055-investigations-management`  
**Date**: 2026-11-11

---

## 1. Prerequisites

1. Feature `054-service-reports-inbody` (`src/modules/ai/structured-extractor.ts`, `DocumentExtractionReview.tsx`, `/admin/patients/[id]/layout.tsx`) is present.
2. Migration `src/server/db/migrations/033-create-investigations-tables.sql` applied.

---

## 2. Validation Scenarios

### Scenario 1: One-Click Panel Ordering & Follow-up Queue
1. Navigate to `/admin/patients/[id]/investigations/labs` → click **Order Investigations**.
2. Choose **Obesity Baseline Panel**.
3. **Verify**: 1 `InvestigationOrder` (`INV-...`) + multiple domain items created; order visible in `/admin/investigations`.

### Scenario 2: External Lab PDF AI Extraction & Indexed Trend Chart
1. Upload a multi-analyte blood lab PDF against the order.
2. Run AI Extraction → review inside split-screen drawer, confirm `HbA1c` and `LDL` values, and verify.
3. **Verify**: `investigation_results` transitions to `final`, `investigation_observations` rows insert transactionally, abnormal/critical flags render in Doctor Cockpit + Patient Overview, and HbA1c appears on the Labs biomarker trend chart.

### Scenario 3: Ad-Hoc External Upload (F-13)
1. Upload an Ultrasound PDF directly from `/admin/patients/[id]/investigations/imaging` with no prior order.
2. **Verify**: Result saves cleanly with `orderId = null`, `entryOrigin = 'ad_hoc_external'`, `billingStatus = 'unbilled'`, and supports retroactive order linking.

### Scenario 4: Patient Scoped Upload Portal (`/upload/[token]`)
1. Generate a scoped link for a pending investigation order (or service report).
2. Open `/upload/<token>` in an unauthenticated browser session.
3. **Verify**: URL has zero PII; page displays only patient first name + requested study titles; uploading a valid JPG/PDF stores privately (`isPrivate = true`) and moves the order to `document_uploaded`. Re-accessing an expired or revoked token returns 401/410 cleanly.

---

## 3. Verification Gate

```bash
pnpm lint && pnpm type-check && pnpm test && pnpm build
```
