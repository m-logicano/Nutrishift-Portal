# Quickstart Validation Guide: Quick Patient Modal & Intake System

## Prerequisites
- Node.js 20+ & pnpm
- Next.js development server running on `http://localhost:3001`
- Vitest test runner available (`pnpm test`)
- ERPNext backend connection (configured in `.env.local`)

---

## Automated Verification Scenarios

### Scenario 1: Validate Unit & Integration Test Suites
Run all patient registration and intake tests:
```bash
pnpm test test/quick-patient-dialog-helpers.test.ts
pnpm test test/quick-patient-action.test.ts
```
**Expected Outcome**: All tests pass with zero regressions.

---

## Manual User Journey Scenarios

### Scenario 2: Express Walk-In Registration with GeoIP Country Code & Flag
1. Navigate to `/admin/appointments` (or `/admin/patients`).
2. Click "تسجيل سريع" (Quick Register) or "إضافة مريض" (Add Patient).
3. **Verify Modal Presentation**:
   - Modal renders in large `max-w-2xl` footprint with soft backdrop blur.
   - Phone input displays the country flag sprite (Egypt flag by default for local/Egypt IPs).
   - Core fields are arranged in a clean 2-column grid.
4. Type Egyptian phone number `01011223344`:
   - Mask auto-formats the number.
   - Displays carrier badge: "فودافون (Vodafone)" in emerald green.
   - Submit button becomes active.
5. Switch country flag to Saudi Arabia (+966):
   - Flag changes to Saudi flag.
   - Dial code updates to `+966`.
   - Input mask updates to Saudi phone formatting.
6. Click "تسجيل المريض":
   - Modal submits via React transition.
   - Patient is created in ERPNext and auto-selected in the booking wizard.

### Scenario 3: Cascading Location with Arabic Localization (Country > Governorate > City)
1. Open the patient registration modal.
2. Expand the "بيانات العنوان والتواصل" accordion.
3. **Verify Country Selection**:
   - Country dropdown shows localized countries in Arabic with English fallback (e.g. "مصر", "المملكة العربية السعودية", "الإمارات العربية المتحدة").
   - Country defaults to "مصر" (Egypt).
4. **Verify Governorate Selection**:
   - Governorate dropdown displays all 27 Egyptian governorates in Arabic (القاهرة، الجيزة، الإسكندرية، الدقهلية، etc.).
   - Select "الجيزة".
5. **Verify City Selection**:
   - City dropdown dynamically filters and displays cities within Giza (الدقي، 6 أكتوبر، الشيخ زايد، الهرم، العجوزة، etc.).
   - Select "الشيخ زايد".
6. Change Country to "المملكة العربية السعودية":
   - Governorate resets and populates Saudi provinces (الرياض، مكة المكرمة، الشرقية، etc.).
   - Phone flag updates to Saudi Arabia.

### Scenario 4: System Insurance Payor & Dependent Plan Selection
1. In the patient modal, expand "بيانات التأمين وجهة التحويل (اختياري)".
2. **Verify Insurance Company Dropdown**:
   - Dropdown lists system insurance providers (أكسا للتأمين AXA, بوبا للرعاية الصحية Bupa, ميتلايف أليكو MetLife, مصر للتأمين, جي آي جي GIG, ميدنت MedNet, نكست كير NextCare, برايم هيلث Prime Health, نقابة الأطباء, نقابة المهندسين, etc.).
   - "الفئة / الخطة" dropdown is initially disabled with placeholder "اختر جهة التأمين أولاً".
3. Select "أكسا للتأمين (AXA)":
   - "الفئة / الخطة" dropdown becomes active.
   - Options show AXA plans: "Class A+ (VIP / Elite)", "Class A (Gold - ذهبية)", "Class B (Silver - فضية)", "Class C (Bronze - برونزية)".
   - Select "Class A (Gold - ذهبية)".
4. Enter Card / Policy Number: `AXA-992011` and an expiration date.
5. Click "تسجيل المريض".
6. **Verify ERPNext Backend Persistence**:
   - `Patient` record created with status Active.
   - `Address` record created with dynamic links to Patient and Customer.
   - `Patient Insurance Policy` record created linking Patient, AXA, Class A, and policy number.
