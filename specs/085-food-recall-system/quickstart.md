# Quickstart Validation Guide: Multi-Scope Food Recall System

**Feature**: `085-food-recall-system`  
**Date**: 2026-11-20  

---

## 1. Prerequisites

- Next.js development server running: `pnpm dev`
- MariaDB and Redis operational (local or Docker)
- Database migration `036-food-recall-extensions.sql` applied to MariaDB
- ERPNext custom field `custom_pinned_food_recall_json` provisioned on `Patient`
- Logged in to Admin Portal as staff/clinician (`admin@nutrishift.app` or dietitian user)

---

## 2. Automated Test Verification

Execute the test suites covering all tiers and services of the food recall system:

```bash
# 1. Run Food Recall Domain Schemas test suite
pnpm test food-recall.types

# 2. Run JSON Sanitization & Byte Normalization test suite
pnpm test sanitize-recall-json

# 3. Run Food Recall Schema Adapter test suite
pnpm test food-recall-schema.adapter

# 4. Run Pin/Unpin Server Action test suite
pnpm test pin-patient-food-recall

# 5. Run full type-check
pnpm type-check

# 6. Run linter
pnpm lint

# 7. Verification Gate Check
pnpm lint && pnpm type-check && pnpm test && pnpm build
```

Expected Outcome: All tests green with 0 errors, 0 warnings.

---

## 3. Manual Consultation Scenario Walkthrough

### Scenario A: Ingestion of Corrupted Recall Payload
1. Send a simulated webhook POST to `/api/webhooks/assessments` with a food recall payload containing:
   - Missing commas between array elements (`}\s*{`).
   - Mixed UTF-8 byte sequences or non-printable control characters.
2. Verify in `patient_assessments` table (MariaDB):
   - Record created with `assessment_type = 'food_recall'`.
   - `recall_scope = '72-h'`.
   - `status = 'Submitted'`.
   - `sections_json` contains valid, fully repaired JSON matching `UnifiedFoodRecallAnalysisSchema`.

### Scenario B: Longitudinal Recalls Ledger & Filtering
1. Navigate to `/admin/patients/PAT-2026-00008?section=assessments` in the admin portal.
2. In the assessments toolbar filter, select **نوع التقييم (Assessment Type) = "استدعاء الوجبات الغذائية (Food Recall)"**.
3. Verify `PatientFoodRecallsView` renders the table of submitted recalls:
   - Date range ("15-17 Nov 2026")
   - Scope badge (`72-h`, `24-h`, etc.)
   - Status badge ("قيد المراجعة / Submitted")
   - Average Daily Calories ("1,842 kcal")
   - Macro Split ("22% P / 48% C / 30% F")
   - Action buttons: View Document (`📄`), Review Status (`👁`), Pin (`📌` disabled until approved).
4. Test the toolbar filters:
   - Filter by Scope (`24-h`, `72-h`, `1-week`).
   - Filter by Status (`Submitted`, `Approved`).
   - Filter by Date Range.

### Scenario C: Clinical Document Modal & Print View
1. On any food recall row in `PatientFoodRecallsView`, click the document icon (`📄`).
2. Verify `PatientFoodRecallDocumentModal` opens displaying:
   - Patient metadata header (Patient code, name, recall horizon).
   - Per-day expandable cards with items, portion grams, and preparation methods.
   - Daily totals with water intake and chrono-nutrition metrics (eating window hours, overnight fasting hours).
   - Clinical assessment section with color-coded nutritional defects and proposed clinical food swaps.
3. Click "طباعة التقرير / Print Report":
   - Verify native browser print dialog triggers.
   - Verify print layout cleanly formats all sections with appropriate page breaks.

### Scenario D: Approval & Pinning to Medical Dossier
1. In the recalls table, open the review dialog for a `Submitted` recall and transition it to `Approved`.
2. Notice the "Pin to Dossier" button (`📌`) becomes active.
3. Click "تثبيت في الملف الطبي / Pin to Medical Dossier" and confirm.
4. Navigate to the patient's **البيانات الطبية (Medical Data)** subtab (`/admin/patients/PAT-2026-00008?section=data&sub=medical`).
5. Verify `PatientPinnedFoodRecallCard` renders between Eating Behaviors and Family History:
   - Header with pinned badge and "تثبيت بواسطة / Pinned by Dr. Sara".
   - Scope and Date Range.
   - Average daily calories and macro split progress bar.
   - Top 3 identified clinical defects.
6. Click "إلغاء التثبيت / Unpin" and confirm:
   - Verify card transitions to the empty state with a link back to the assessments section.
