# Quickstart Validation Guide: Admin Full Patient Profile Redesign

**Feature**: `077-admin-patient-profile-redesign`  
**Spec**: [spec.md](spec.md) | **Plan**: [plan.md](plan.md) | **Data Model**: [data-model.md](data-model.md) | **Contracts**: [contracts/patient-profile.contract.ts](contracts/patient-profile.contract.ts)

---

## Prerequisites

- Node.js 20+ and `pnpm` installed in `c:\wamp64\www\Nutrishift-Portal`
- Dependencies installed (`pnpm install`)
- `.env` configured with ERPNext credentials for live UI checks (unit tests run fully offline via Vitest mocks)

---

## Automated Verification Scenarios

### 1. Run Targeted Unit & Route-Isolation Tests

```bash
pnpm test src/lib/patients/patient-profile-metrics.test.ts src/components/admin/patients/__tests__/PatientFullDossierCards.test.tsx src/app/admin/patients/[id]/__tests__/patient-routes.test.ts
```

**Expected Outcomes**:
- `patient-profile-metrics.test.ts`: Validates age calculation (valid DOB, birthday not yet reached, future DOB, malformed DOB), subscription expiry classification (`free`, `active`, `expiring_soon`, `expired`, `no_expiry`), visit KPI aggregation (`nextAppointment`, `completedVisits`, `cancelledOrNoShowVisits`, `lastCompletedDate`), and clinical safety/insurance flags.
- `PatientFullDossierCards.test.tsx`: Verifies all 4 dossier cards render populated ERPNext fields, renders clickable primary patient link when `custom_primary_patient` is set, and renders explicit self-pay / unrecorded states cleanly.
- `patient-routes.test.ts`: Confirms `AdminPatientDetailLayout` calls **only** `getPatientProfile`, renders `TierOverrideDialog` and all nested App Router links with zero `?tab=` queries, and confirms sibling sub-routes remain isolated without overfetching.

### 2. Run Full Project Verification Gate (Mandatory — Constitution Principle VII)

```bash
pnpm lint && pnpm type-check && pnpm test && pnpm build
```

**Expected Outcomes**:
- `pnpm lint`: Zero ESLint errors or warnings.
- `pnpm type-check`: Zero TypeScript errors (confirms strict AR/EN copy parity between `patient-profile.en.ts` and `patient-profile.ar.ts`).
- `pnpm test`: Entire Vitest test suite green.
- `pnpm build`: Next.js 16 production build succeeds cleanly.

---

## Manual End-to-End Visual Walkthrough

1. Start the local dev server:
   ```bash
   pnpm dev
   ```
2. Sign in as a staff user (`admin` or `dietitian`) and open `/admin/patients`.
3. Click any patient row/name to navigate to `/admin/patients/[id]`.
4. **Verify Executive Header & Safety Strip**:
   - Forest-green Nutrishift hero card renders with monogram avatar, patient name, canonical `SubscriptionStatusBadge`, active status pill, computed age & gender, and registration date.
   - Click the Patient ID chip → confirms clipboard copy toast/icon switches briefly and resets.
   - If the patient has a mobile number → WhatsApp (`wa.me`) and Call (`tel:`) quick actions appear; if missing → omitted cleanly.
   - If the patient has `allergies` recorded → high-contrast rose allergy warning banner appears right under the hero card and remains visible when switching to `/documents`, `/vitals`, `/inbody`, `/invoices`, `/assessments`, and `/audit`.
5. **Verify Default Overview & Full Patient Data**:
   - Top 4-card KPI summary strip displays Total/Completed Visits, Next Scheduled Visit, Subscription Status/Expiry Countdown, and Insurance/Clinical status.
   - Right/Side Dossier column shows all 4 cards (Personal & Demographics, Clinical Background, Insurance Coverage, Billing & Family Account) with all populated ERPNext fields.
   - Main column displays the upgraded Appointments Timeline with working `AppointmentAssessmentsModal` triggers.
6. **Verify Nested Sub-Route Cohesion**:
   - Click through all 7 links in `PatientProfileNav` (and verify middle-click opens each sub-route cleanly in a new tab with no `?tab=` URL parameters).
   - Confirm Documents, Assessments, Vitals, InBody, Invoices, and Audit cards share cohesive framing, typography, and empty states.
