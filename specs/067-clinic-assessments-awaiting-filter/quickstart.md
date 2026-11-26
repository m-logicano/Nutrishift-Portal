# Quickstart & Verification Guide: Clinic Care Assessments Awaiting Filter & Review Workflow

**Feature**: `067-clinic-assessments-awaiting-filter`  

---

## 1. Prerequisites & Environment Setup

Ensure the development server and background dependencies are running:
```bash
# Terminal 1: App Server
pnpm dev

# Verify DB connectivity
pnpm db:check
```

---

## 2. Validation Scenarios

### Scenario 1: Verify "مرسل وبانتظار التعبئة" Tab on `/admin/clinic-care/assessments`
1. Open browser to `http://localhost:3001/admin/clinic-care/assessments`.
2. Verify the filter pill row contains:
   - **الكل** (All)
   - **مرسل وبانتظار التعبئة** (Sent & Awaiting Filling) with count badge `(N)`
   - **جديد (قيد المراجعة)** (Submitted)
   - **جاري الفحص** (In Review)
   - **تعارض يحتاج تدقيق** (Conflict)
   - **معتمد ومكتمل** (Approved)
3. Click **"مرسل وبانتظار التعبئة"**.
4. Confirm table lists awaiting clinic dispatches showing:
   - Form name and appointment ID.
   - Patient name & telephone number.
   - Dispatch status badge (e.g. `مرسل عبر واتساب`).
   - Action buttons: **نسخ الرابط** (Copy), **فتح النموذج** (Open), and **WhatsApp**.

---

### Scenario 2: Test Action Buttons on Awaiting Rows
1. On an awaiting row, click **نسخ الرابط** (Copy).
   - Expected: Green checkmark icon and "تم النسخ" toast/notice.
2. Click **فتح النموذج** (Open Form).
   - Expected: Opens Fillout form in a new tab with pre-filled patient parameters (`?code=...&appointment=...`).
3. Click the WhatsApp button.
   - Expected: Triggers WhatsApp URL/API dispatch with prefilled Arabic assessment invitation template.

---

### Scenario 3: Stage 2 Doctor Review & Approval
1. Click the **"جديد (قيد المراجعة)"** tab.
2. Click **"عرض التقييم"** on any submitted intake.
3. Review patient personal history, vitals, and medical flags.
4. In the top sticky review bar:
   - Add clinical staff notes in the textarea.
   - Click **"اعتماد التقييم"** (Approve).
5. Verify:
   - Status badge transitions to **`Approved ✓`**.
   - Audit trail registers action `APPROVE_PATIENT_ASSESSMENT` with staff email.
   - Navigating back to `/admin/clinic-care/assessments?status=Approved` shows the approved assessment.

---

## 3. Automated Verification Gate

```bash
pnpm lint
pnpm type-check
pnpm test
pnpm build
```
All commands must pass with zero errors and zero warnings.
