# Quickstart: Validating Clinic Care Plans CRUD Workspace

**Feature**: `086-clinic-care-plans-crud`  
**Date**: 2026-11-20

---

## Prerequisites
- Staff user logged in with `admin` or `dietitian` role.
- ERPNext backend connection active (or test fixtures loaded).
- Next.js development server running at `http://localhost:3001`.

---

## 1. Manual Validation Scenarios

### Scenario A: Upload New Plan from Header Button (Create & Assign)
1. Navigate to `http://localhost:3001/admin/clinic-care/plans`.
2. Click the green primary button: **"رفع وتعيين خطة غذائية"** (Upload & Assign Plan).
3. In the dialog:
   - Search for a patient in the `PatientSearchCombobox` (e.g. type `أحمد` or `0100`).
   - Select the patient.
   - Drag & drop a sample PDF plan file (or click to browse).
   - Enter optional notes (e.g. `خطة المرحلة الأولى - سعرات 1800 مع تقليل الصوديوم`).
   - Click **"تأكيد الرفع والتعيين"**.
4. **Verification**:
   - The dialog closes, a green toast surfaces confirming successful assignment.
   - The newly uploaded plan appears at the top of the **"سجل الخطط الغذائية"** table.
   - Click the eye icon to verify the PDF previews inside the `DocumentPreviewDialog`.

### Scenario B: Upload Plan via Overdue Task Card (Fulfill Task)
1. On `/admin/clinic-care/plans`, switch to the **"الخطط المستحقة"** (Due Deliveries) tab.
2. Locate any pending delivery card.
3. Click the **"رفع الخطة (PDF)"** button on the card.
4. **Verification**:
   - The `UploadPlanDialog` opens with the patient's name and ID pre-selected and locked.
   - Drop the PDF and submit.
   - Upon upload, the due task card is removed from the "الخطط المستحقة" queue, and the new plan appears in the "سجل الخطط الغذائية" ledger.

### Scenario C: Delete / Archive a Plan (Delete)
1. In the **"سجل الخطط الغذائية"** table, locate a test plan row.
2. Click the trash icon in the actions column.
3. **Verification**:
   - A confirmation dialog appears asking for confirmation.
   - Confirm deletion.
   - The plan row is removed from the ledger and an audit entry is created.

---

## 2. Automated Test Execution

Run the co-located unit and integration tests:

```bash
# Run unit tests for clinic plans actions and components
pnpm test src/components/admin/care/__tests__/ClinicPlansView.test.tsx
pnpm test src/actions/__tests__/clinic-plans.test.ts

# Full verification gate
pnpm lint && pnpm type-check && pnpm test && pnpm build
```
