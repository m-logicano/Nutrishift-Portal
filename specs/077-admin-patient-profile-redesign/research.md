# Research & Technical Decisions: Admin Full Patient Profile Redesign

**Feature**: `077-admin-patient-profile-redesign`  
**Date**: 2026-11-18  
**Spec**: [spec.md](spec.md)

---

## Research Summary

All technical questions from the implementation context were verified directly against the live `Nutrishift-Portal` codebase (`src/app/admin/patients/[id]/`, `src/lib/erpnext/types.ts`, `src/lib/erpnext/services.ts`, `src/components/admin/`, `src/components/subscriptions/`, and `.agents/rules/`). Zero unresolved `NEEDS CLARIFICATION` items remain.

---

## Decision Log

### 1. Data-Fetching Architecture & Non-Overfetching Invariant

- **Decision**: Keep `src/app/admin/patients/[id]/layout.tsx` strictly limited to `requireStaff()` + `getPatientProfile(patientId)`. In `src/app/admin/patients/[id]/page.tsx`, fetch `getPatientProfile(patientId)` and `getPatientAppointments(patientId)` in parallel via `Promise.all`, plus `assessmentDispatchRepository.findSummariesByAppointmentIds(apptIds)` when appointments exist.
- **Rationale**:
  - `src/app/admin/patients/[id]/__tests__/patient-routes.test.ts` explicitly enforces that `layout.tsx` never calls `getPatientAppointments`, `getPatientFiles`, `getPatientVitalSigns`, `getPatientInvoices`, or `getPatientAuditLogs`, and that each sub-route remains isolated without cross-ledger overfetching (Constitution Principle V & Architectural Error #001).
  - `getPatientProfile(patientId)` uses Next.js extended `fetch` (`tags: ['patient-${patientId}']`, `revalidate: 300`), which deduplicates identical GET calls within the same server request pass, so calling it in both `layout.tsx` and `page.tsx` incurs zero extra network round-trips while keeping `page.tsx` self-contained and independently testable.
- **Alternatives Considered**:
  - *Passing `profile` via React Context from `layout.tsx` to `page.tsx`*: Rejected because Next.js App Router layouts cannot pass props directly to `{children}` without introducing a client context provider wrapping server components, which would break RSC streaming and test isolation.
  - *Fetching vitals, documents, and invoices inside `page.tsx` for a "mega-dashboard"*: Rejected because it violates Architectural Error #001 (server overfetching across unrelated ledgers) and would break `patient-routes.test.ts` (`expect(mocks.getPatientFiles).not.toHaveBeenCalled()`).

---

### 2. Visual Design System & Brand Alignment

- **Decision**: Align the admin patient profile hero header and cards with Nutrishift's clinical light-surface palette accented by signature forest green (`#1C3B2B` / `emerald-950` → `teal-900`) and ochre gold (`#C59B48` / `amber`), matching `PatientQuickCardModal.tsx` and Nutrishift's portal design tokens (Architectural Error #006, Rule 13).
- **Rationale**:
  - The current `layout.tsx` card uses a generic flat white header with weak contrast and small `text-xs` metadata, whereas `PatientQuickCardModal.tsx` already uses an executive forest-green clinical header that receptionists and clinicians perceive as premium and scannable.
  - All content cards below the header remain crisp light clinical surfaces (`bg-white`, `border-slate-200/90`, `rounded-2xl`, `shadow-xs`) consistent with `src/app/admin/layout.tsx` (`bg-[#F8FAFC]`).
  - Clinical allergy alerts use high-contrast rose/amber semantic tokens (`bg-rose-50`, `border-rose-200`, `text-rose-900`) so safety warnings stand out immediately without polluting normal states.
- **Alternatives Considered**:
  - *Dark-slate cards (like legacy `FamilyMembersCard.tsx`)*: Rejected — explicitly prohibited by Architectural Error #006 / Rule 13 (no dark slate cards/modals inside the light clinical console).
  - *Keeping a completely plain white header*: Rejected — fails to establish clear visual hierarchy between patient identity/actions and lower data cards.

---

### 3. Canonical Subscription Badge Reuse

- **Decision**: Replace the duplicated `TIER_BADGES` lookup and `renderTierBadge` helper in `src/app/admin/patients/[id]/layout.tsx` with the canonical `SubscriptionStatusBadge` from `src/components/subscriptions/SubscriptionStatusBadge.tsx`, passing computed `daysRemaining` and `isExpiringSoon` from `patient-profile-metrics.ts`.
- **Rationale**:
  - Eliminates duplicated tier styling across `layout.tsx` and `PatientDirectoryTable.tsx`, ensures consistent icons (`Crown`, `Sparkles`, `Shield`, `User`), and automatically surfaces expiring-soon / expired warning indicators.
- **Alternatives Considered**:
  - *Updating inline `TIER_BADGES` in `layout.tsx`*: Rejected — violates DRY and Principle II (no hardcoded duplicated UI config).

---

### 4. Client Interactivity Boundary in Header

- **Decision**: Extract interactive header utilities (1-click Copy Patient ID with clipboard feedback, WhatsApp URL trigger via `buildWhatsAppUrl`, and `tel:` call link) into a focused client component `src/components/admin/patients/PatientProfileHeaderActions.tsx`, while keeping `AdminPatientDetailLayout` a pure Server Component.
- **Rationale**:
  - Minimizes client JavaScript bundle size on the shared layout, respects Single Responsibility (Principle V), and keeps `layout.tsx` directly testable via `renderToStaticMarkup` in `patient-routes.test.ts`.
  - Uses existing `buildWhatsAppUrl` from `@/lib/whatsapp/url-builder` so phone normalization to E.164 is guaranteed consistent across the application.
- **Alternatives Considered**:
  - *Making `layout.tsx` a client component*: Rejected — incompatible with Server Component data fetching and `requireStaff()`.
  - *Embedding `QuickAppointmentDialog` directly in `layout.tsx`*: Rejected for this iteration because `QuickAppointmentDialog` requires `ClinicDefaults` (`getClinicDefaults()`), which would add an extra Redis/config dependency to `layout.tsx` and impact `patient-routes.test.ts`; linking to `/admin/appointments` (and keeping quick booking from the directory) remains clean and fast.

---

### 5. Pure Domain Metrics & Timezone Safety

- **Decision**: Create `src/lib/patients/patient-profile-metrics.ts` as a pure, deterministic utility module (accepting an optional `referenceDate: Date` parameter for deterministic unit tests) that computes:
  1. `computePatientAge(dob, referenceDate)` — handles `YYYY-MM-DD` and ISO strings safely, rejects future or >130-year dates (returning `null`).
  2. `computeSubscriptionExpirySnapshot(tier, expiresAt, referenceDate)` — computes `daysRemaining`, `status` (`'free' | 'active' | 'expiring_soon' | 'expired' | 'no_expiry'`), and warning flags using `PATIENT_PROFILE_CONFIG.subscription.expiringSoonThresholdDays` (`7`).
  3. `computeVisitKpis(appointments, referenceDate)` — computes `totalVisits`, `completedVisits`, `upcomingCount`, `cancelledOrNoShowCount`, `nextAppointment`, and `lastVisitDate` using clinic timezone date comparison (`getClinicTodayISO` / `YYYY-MM-DD` lexical comparison).
  4. `computeClinicalFlags(profile)` — computes `hasAllergies`, `hasMedicalHistory`, `hasInsurance`, `hasFamilyLinkage`.
- **Rationale**:
  - Guarantees functions stay ≤ 20 lines with max nesting depth ≤ 3 (Clean Code Standards).
  - Deterministic `referenceDate` injection enables 100% reproducible unit tests without flaky wall-clock dependencies (Principle VII).
- **Alternatives Considered**:
  - *Computing age/KPIs inline inside JSX components*: Rejected — mixes domain logic with presentation, bloats components, and makes edge cases hard to test.

---

### 6. Centralized Configuration & Bilingual Copy

- **Decision**: Create `src/config/patient-profile.ts` for all constants (thresholds, status tone maps, clipboard toast duration) and `src/copy/patient-profile.en.ts` + `src/copy/patient-profile.ar.ts` (type-checked via `PatientProfileCopy = typeof patientProfileCopyEn`) for all UI strings, matching the exact pattern of `src/copy/diagnostics.{en,ar}.ts`.
- **Rationale**:
  - Enforces Principle II (No Hardcoded Values) and guarantees zero key drift between English and Arabic dictionaries at compile time (`pnpm type-check`).
- **Alternatives Considered**:
  - *Extending `diagnostics.ar.ts` with general patient profile strings*: Rejected — `diagnostics.{ar,en}.ts` belongs to Service Reports / InBody diagnostics; patient profile dossier & header copy belongs in its own domain-scoped copy module (Principle V — Single Responsibility).

---

### 7. Sub-Route Visual Cohesion Scope

- **Decision**: Update card wrappers, header iconography, badge styles, table header styling, and empty states across `PatientAppointmentsList`, `PatientDocumentsGrid`, `PatientVitalsTable`, `PatientInvoicesList`, `PatientAuditLogTable`, and `AdminPatientAssessmentsPage` without changing their public props contracts or data queries.
- **Rationale**:
  - Delivers uniform visual polish across the entire patient profile experience while preserving 100% backwards compatibility with all existing sub-route page components and tests.
