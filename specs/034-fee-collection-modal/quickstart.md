# Quickstart: 034 - Reception Fee Collection Modal Redesign

## 1. Prerequisites
- Nutrishift Portal development environment running (`pnpm dev`).
- Logged in as receptionist or admin user navigating to `/admin/appointments`.

## 2. Validation Scenarios

### Scenario A: Open Collection Modal for Unpaid Appointment
1. Navigate to `/admin/appointments`.
2. Locate any appointment with status `مستحق السداد` (Unpaid).
3. Click the **"تحصيل الرسوم الآن"** action button (or the `مستحق السداد` badge).
4. **Verify**:
   - The modal opens in a centered dialog with smooth blur backdrop.
   - The header displays the patient's name, ID, and a clean close button (`X`).
   - The 3-tier ledger displays:
     - إجمالي تكلفة الخدمة (e.g. 500 ج.م)
     - المسدد مسبقاً (0 ج.م)
     - المتبقي المطلوب للتحصيل (500 ج.م).
   - The amount input defaults to the remaining balance (500 ج.م).

### Scenario B: Quick Preset Chips Interaction
1. With the modal open, click the **"النصف (50%)"** preset chip.
2. **Verify**:
   - The amount input changes to 250 ج.م.
   - The projected remaining balance shows 250 ج.م.
3. Click the **"كامل المتبقي"** chip.
4. **Verify**: The amount reverts to 500 ج.م and projected balance is 0 ج.م.

### Scenario C: Payment Method Selection & Reference Hint
1. Click **"إنستاباي"** (InstaPay).
2. **Verify**: The button is highlighted in purple with checkmark, and the reference input placeholder prompts for InstaPay reference number.
3. Switch to **"فيزا / POS"**.
4. **Verify**: The button turns blue with checkmark, and placeholder changes to POS approval receipt number.

### Scenario D: Submit Payment Collection
1. Click the primary button **"تأكيد تحصيل 500 ج.م"**.
2. **Verify**:
   - The button shows a spinner with "جاري تسجيل التحصيل...".
   - On completion, the modal closes.
   - A success toast announces the payment collection for the patient.
   - The table row payment badge updates immediately to `مدفوع بالكامل`.

## 3. Automated Verification Commands
```bash
pnpm lint
pnpm type-check
pnpm test
```
