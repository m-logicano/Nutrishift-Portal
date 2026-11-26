# Quickstart: Validating Unified Customer Experience in Main Portal Shell

## Prerequisites
- Node.js 20+ & pnpm
- Local portal dev server running at `http://localhost:3001`

## Validation Scenarios

### Scenario 1: Customer View in Unified Portal Shell
1. Register a new user or log in with an account that has `kind === 'customer'` (no patient ID).
2. Visit `http://localhost:3001/`.
3. **Verify**:
   - The official Nutrishift Portal **Header** is visible with user avatar, name, language switch, and navigation.
   - The official **Sidebar & Mobile Dock** are visible with standard tabs (`hub`, `profile`, `packages`, `products`, `topics`, `contact`).
   - The **Hub** tab renders the Customer Welcome Hero and 3 portal-styled action cards:
     - "تفعيل الملف الطبي مجاناً"
     - "دخول مكتبة الكتب المجانية"
     - "حجز موعد جلسة علاجية"
   - No broken or empty clinical charts are rendered.

### Scenario 2: Opening the Patient Activation Dialog
1. From the Customer Hub view, click "تفعيل الملف الطبي مجاناً".
2. **Verify**:
   - `ApplyAsPatientDialog` opens smoothly over the portal.
   - Name and email are pre-filled.
   - Filling valid data (DOB, sex, mobile, city) and clicking submit successfully activates an ERPNext Patient.
   - Upon page refresh, the user smoothly transitions to the Patient clinical hub.

### Scenario 3: Navigating to Profile Tab as Customer
1. While logged in as a customer, click the **Measurements & Profile** tab.
2. **Verify**:
   - The portal shows a clean informational card explaining that weight/measurements tracking requires activating a medical file.
   - Clicking the CTA opens `ApplyAsPatientDialog`.

### Scenario 4: Automated Verification Gate
Execute:
```bash
pnpm lint && pnpm type-check && pnpm test
```
**Expected Outcome**: Zero errors or warnings across the test suite.
