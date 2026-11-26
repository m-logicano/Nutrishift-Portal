# Quickstart Validation Guide: Patient Profile & Diagnostics RSC Serialization, Dynamic Locale, and Fail-Loud Hardening

**Feature**: `079-patient-profile-rsc-locale-hardening`  
**Plan**: [plan.md](./plan.md) | **Data Model**: [data-model.md](./data-model.md) | **Contracts**: [rsc-locale-hardening.contract.ts](./contracts/rsc-locale-hardening.contract.ts)

---

## Prerequisites

- Node.js & `pnpm` installed in `c:\wamp64\www\Nutrishift-Portal`
- Local `.env.local` configured for live manual browser checks (unit & build verification run offline with mocked gateways)
- Written user authorization confirmed for removing the legacy `Patient.custom_subscription_tier` fallback (Breaking Change per Engineering Principle §4 & Architectural Error #007)

---

## Validation Scenarios

### Scenario 1: Automated RSC Boundary & Route Verification

Run the targeted patient profile and diagnostics unit test suites:

```bash
pnpm vitest run src/app/admin/patients/[id]/__tests__/patient-routes.test.ts src/components/admin/patients/__tests__/ src/components/diagnostics/__tests__/DocumentExtractionReview.test.tsx src/modules/service-reports/templates/__tests__/
```

**Expected outcomes**:
- RSC serializability tree guard passes for `AdminPatientDetailLayout`, `AdminPatientDataPage`, `AdminPatientAppointmentsPage`, `AdminPatientInBodyPage`, and `AdminServiceReportReviewPage` (zero plain functions passed to Client Components).
- All routes render Arabic (`dir="rtl"`) when `NEXT_LOCALE=eg`/`ar` and English (`dir="ltr"`) when `NEXT_LOCALE=en`.
- `AdminPatientDetailLayout`, `AdminPatientDataPage`, and `AdminPatientAppointmentsPage` resolve subscriptions strictly via `erpnextSubscriptionGateway.getActiveSubscriptionForCustomer` and ignore legacy `Patient.custom_subscription_tier`.
- Missing `country`, `custom_family_role`, and `status` render localized `notRecorded` copy rather than `'Egypt'`, `'Primary Account Holder'`, or `'Active'`.
- Rejected `getPatientProfile` or `findSummariesByAppointmentIds` promises propagate loudly instead of returning silent `null` or `{}`.

---

### Scenario 2: Static Anti-Pattern Audit

Verify zero prohibited patterns remain in patient profile and diagnostics routes/components:

```powershell
Get-ChildItem -Path src\app\admin\patients, src\components\admin\patients, src\app\admin\services\reports -Recurse -File | Select-String -Pattern "custom_subscription_tier|custom_subscription_expires_at|defaultCountry|defaultFamilyRole|\.catch\(\(\) => null\)|copy = patientProfileCopyAr|copy = diagnosticsCopyAr"
```

**Expected outcome**: Zero matches across all route and component files.

---

### Scenario 3: Full Repository Verification Gate

```bash
pnpm lint && pnpm type-check && pnpm test && pnpm build
```

**Expected outcome**: Zero ESLint warnings/errors, zero TypeScript strict errors, 100% Vitest pass, and clean Next.js 16 production build (`next build`).

---

### Scenario 4: Live Browser Runtime Check (Dev Server)

1. Start local dev server (`pnpm dev`) and sign in as an admin/dietitian.
2. Visit `/admin/patients/[id]` and click every nested tab (`/`, `/appointments`, `/documents`, `/assessments`, `/vitals`, `/inbody`, `/invoices`, `/audit`).
3. Visit `/admin/services/reports/[reportId]/review` for an existing service report.
4. Toggle the admin top-bar language switcher between **العربية** and **English** and reload each route.

**Expected outcomes**:
- Zero Next.js Runtime Errors (`Functions cannot be passed directly to Client Components`).
- Full AR (`dir="rtl"`) and EN (`dir="ltr"`) parity across headers, tabs, cards, tables, empty states, and modals.
- Unrecorded patient fields clearly display `غير مسجل` / `Not recorded` without fabricated values.
