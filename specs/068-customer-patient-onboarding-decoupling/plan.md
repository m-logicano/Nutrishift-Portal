# Implementation Plan: Customer Registration & Patient Onboarding Decoupling

**Branch**: `068-customer-patient-onboarding-decoupling` | **Date**: 2026-11-15 | **Spec**: [specs/068-customer-patient-onboarding-decoupling/spec.md](specs/068-customer-patient-onboarding-decoupling/spec.md)

---

## Executive Summary

Decouple user registration from clinical patient creation so new signups enter strictly as Customers without a `PAT-` ID and land on the `CustomerWelcomeHub`. Provide an interactive "Apply as Patient" profile completion intake flow that creates an ERPNext Patient record on the Free tier (`custom_subscription_tier: 'free'`) linked to the customer, granting access to the patient portal with their newly issued `PAT-` ID. Remove the redundant active plan banner div, and split the billing section into two segmented tabs: Subscriptions & Care Plans vs Invoices & Receipts.

---

## Technical Context

- **Language/Version**: TypeScript 5.x, Node.js 20+
- **Primary Dependencies**: Next.js 16 (App Router), React 19, Auth.js (NextAuth v5), Zod, Lucide-react
- **Storage**: ERPNext Healthcare v15 REST API (Customer & Patient DocTypes in MariaDB)
- **Testing**: Vitest (`pnpm test`), React Testing Library
- **Target Platform**: Responsive Web (Desktop & Mobile Arabic RTL / English LTR)
- **Constraints**:
  - Fail Loud (Never silent fallbacks)
  - No Hardcoded strings (Localize via `src/copy/` and `src/lib/i18n/dictionaries.ts`)
  - Non-destructive ERPNext integration (maintain standard `Patient` & `Customer` schemas)
  - Component vs View separation (single-view financial card segmented tabs for pre-fetched props)

---

## Constitution Check

*GATE: Pre-Design and Post-Design Review*

| Principle | Compliance Assessment | Status |
|---|---|---|
| **I. Fail Loud** | Server actions validate inputs strictly with Zod and return explicit error messages. ERPNext failures log context and return typed error responses. | ✅ PASS |
| **II. No Hardcoded Values** | All labels, status badges, and tab headers are centralized in dictionaries and copy files. | ✅ PASS |
| **III. Plan Before Act** | Documented spec, research, data-model, contracts, and plan created prior to implementation. | ✅ PASS |
| **IV. Non-Destructive External Integration** | Respects native ERPNext `Patient` and `Customer` DocTypes, using standard fields and `custom_subscription_tier`. | ✅ PASS |
| **V. SOLID Architecture** | `CustomerWelcomeHub` decouples customer experience from patient medical portal. Segmented tabs in `UnifiedPortalApp` operate over the same pre-fetched data object. | ✅ PASS |
| **VI. Strict Type Safety** | Strict Zod validation on inputs and contracts; zero `any` types. | ✅ PASS |
| **VII. Quality Gate** | Automated Vitest unit & integration tests accompany all changes. Full gate must pass: `pnpm lint && pnpm type-check && pnpm test && pnpm build`. | ✅ PASS |

---

## Project Structure

### Documentation (this feature)

```text
specs/068-customer-patient-onboarding-decoupling/
├── spec.md              # Requirements and prioritized user stories
├── plan.md              # Architectural implementation plan (this file)
├── research.md          # Technical decisions and trade-offs
├── data-model.md        # State transitions, schemas, and view models
├── contracts/           # Boundary contracts (apply-as-patient)
│   └── apply-as-patient.contract.ts
├── quickstart.md        # End-to-end verification scenarios
└── tasks.md             # Actionable dependency-ordered implementation tasks
```

### Source Code Changes

```text
src/
├── actions/
│   └── (or src/modules/patients/application/)
│       ├── apply-as-patient.action.ts                  # Server action for patient intake
│       └── __tests__/apply-as-patient.action.test.ts   # Unit & contract tests
├── lib/
│   ├── auth/
│   │   ├── google-sync.ts                              # Customer-only sync on Google auth
│   │   ├── erpnext-login.ts                            # Role and identifier lookup
│   │   └── __tests__/google-sync-decoupled.test.ts     # Auth decoupling verification
│   └── i18n/
│       └── dictionaries.ts                             # Localized tab & free tier copy
├── auth.config.ts                                      # Dynamic session promotion check
├── components/
│   ├── layout/
│   │   └── Header.tsx                                  # Replace legacy #NS-9842 fallback with '--'
│   └── portal/
│       ├── CustomerWelcomeHub.tsx                      # Enhanced with intake modal & sign out
│       ├── ApplyAsPatientDialog.tsx                    # Modal form with live Zod validation
│       ├── UnifiedPortalApp.tsx                        # Removed plan banner & added 2 tabs
│       └── __tests__/
│           ├── CustomerWelcomeHub.test.tsx             # Customer hub & sign-out tests
│           ├── ApplyAsPatientDialog.test.tsx           # Intake dialog tests
│           └── UnifiedPortalApp-financial-tabs.test.tsx# Separated sub-tabs tests
└── app/
    └── page.tsx                                        # Route guard & data passing
```

---

## Final Detailed Implementation Strategy

### Stage 1: Auth & Registration Decoupling (Foundation)
1. **Google Auth Sync (`src/lib/auth/google-sync.ts`)**:
   - In `syncGoogleUserToERPAndGhost`: Query `resolvePatientByIdentifier`.
   - If Customer does not exist, create Customer via `ERPNextCustomerGateway.createCustomer({ customer_name: cleanName, email_id: cleanEmail })`.
   - Never call `syncMemberWithERPNext` (which forcibly created a patient).
   - If a patient record already exists in ERPNext for that customer, link it; otherwise return `patient: null`, `kind: 'customer'`, `role: 'customer'`, `patient_id: ''`.
2. **Session Auto-Upgrade (`src/auth.config.ts`)**:
   - In the `jwt` callback, when `!user && token.email && !token.patient_id && token.kind !== 'staff'`, perform a lightweight lookup via `resolvePatientByIdentifier`. If a patient doc now exists (intake submitted), promote `token.patient_id = patient.name`, `token.kind = 'patient'`, `token.role = 'free'`, and `token.tier = 'free'`.
3. **Legacy Fallback Elimination (`src/components/layout/Header.tsx`)**:
   - Change `erpCode = '#NS-9842'` default prop to `erpCode = '--'` and omit the medical file pill when no valid patient code exists.

### Stage 2: Patient Intake Workflow (US1 & US2)
1. **Intake Server Action (`src/modules/patients/application/apply-as-patient.action.ts`)**:
   - Implement `applyAsPatientAction(input: ApplyAsPatientContract)`.
   - Enforce Zod validation: `customerId`, `patientName` (min 2), `sex` (`Male` | `Female` | `Other`), `dob` (`YYYY-MM-DD`), `mobile`, `country`, `governorate`/`city`, optional `medicalHistory`, `allergies`, `healthGoals`.
   - In ERPNext, create the `Patient` document with:
     - `first_name`: patientName
     - `patient_name`: patientName
     - `customer`: customerId
     - `sex`: sex
     - `dob`: dob
     - `mobile`: mobile
     - `email`: user session email
     - `country`: country
     - `status`: `'Active'`
     - `custom_subscription_tier`: `'free'`
     - `custom_family_role`: `'Primary Account Holder'`
   - Return `{ success: true, patientId: patientDoc.name }`.
2. **Customer Welcome Hub View (`src/components/portal/CustomerWelcomeHub.tsx`)**:
   - Add top header bar displaying member name, email, and working **Sign Out** button (via `next-auth/react`).
   - Add hero CTA card for **"التقديم لفتح وتفعيل الملف الطبي كـ مريض (مجاناً)"**.
   - Embed `ApplyAsPatientDialog.tsx` modal with prefilled name and email (falling back to email username if name is empty).
   - On submission success: Display confirmation toast with their assigned `PAT-` ID, and trigger `window.location.reload()` to transition to `UnifiedPortalApp`.
3. **Route Data Wiring (`src/app/page.tsx`)**:
   - Pass `userName`, `userEmail`, and `customerId` to `<CustomerWelcomeHub />` when user is not a patient.

### Stage 3: Portal View Cleanup & Two-Tab Separation (US3 & US4)
1. **Remove Cluttered Div (`src/components/portal/UnifiedPortalApp.tsx`)**:
   - Delete `<div className="gh-active-plan-banner">...</div>` (lines 1106–1143) completely.
2. **Two-Tab Billing Card (`src/components/portal/UnifiedPortalApp.tsx`)**:
   - In the card (lines 1145–1224), introduce `financialSubTab: 'subscriptions' | 'receipts'`.
   - Segmented buttons in card header:
     - **الاشتراكات وخطط الرعاية (Subscriptions)**: Shows current plan ("باقة المتابعة المجانية" if on free tier or active package name), status badge ("نشط ومعتمد ✓"), assigned doctor, and an "Upgrade Plan" button that smoothly scrolls to `#packagesGridContainer`.
     - **الفواتير والإيصالات المعتمدة (Invoices & Receipts)**: Shows the verified invoices table with the "معاينة 📄" button opening the tax receipt modal.
3. **Localization (`src/lib/i18n/dictionaries.ts`)**:
   - Add Arabic and English keys for `subscriptionsTabTitle`, `receiptsTabTitle`, `freeTierTitle`, `freeTierDesc`, and `upgradeToPaidBtn`.

### Stage 4: Verification Gate
1. Execute unit and integration tests:
   - `google-sync-decoupled.test.ts`
   - `CustomerWelcomeHub.test.tsx`
   - `apply-as-patient.action.test.ts`
   - `ApplyAsPatientDialog.test.tsx`
   - `UnifiedPortalApp-financial-tabs.test.tsx`
2. Run full verification:
   `pnpm lint && pnpm type-check && pnpm test && pnpm build`
