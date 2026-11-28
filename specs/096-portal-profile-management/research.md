# Research: Portal Self-Service Profile Management

**Feature**: `096-portal-profile-management`  
**Date**: 2026-11-27

---

## Research Decisions

### 1. Bounded Context & Multi-Entity Ownership (Rule 14 Compliance)
- **Decision**: Split self-service profile persistence across existing canonical ERPNext DocTypes (`User`, `Customer`, `Patient` when activated, and `Address`), with zero new `custom_*` fields on `Patient` or `Customer`.
- **Rationale**:
  - `User` (`/api/resource/User/{email}`) owns authentication (`first_name`, `new_password`).
  - `Customer` (`/api/resource/Customer/{customerId}`) owns commercial/account identity (`customer_name`, `mobile_no`, `territory`).
  - `Patient` (`/api/resource/Patient/{patientId}`) owns demographic/clinical identity (`patient_name`, `mobile`, `dob`, `sex`, `blood_group`, `country`, `marital_status`, `occupation`).
  - `Address` (`/api/resource/Address/{addressName}`) owns structured location (`country`, `state` for Governorate, `city`, `address_line1`, `phone`, `is_primary_address`, `links`).
  - Customer-only users (no `patientId`) MUST NOT get a `Patient` record created implicitly when editing their profile; Patient creation remains an explicit act via `ApplyAsPatientDialog` or consultation booking.
- **Alternatives Considered**:
  - Creating custom fields on `Patient` for governorate/city → **Rejected** (violates Rule 14; `Address` DocType already stores `state`, `city`, `address_line1` via `ERPNextAddressGateway`).
  - Updating only `Patient` and ignoring `Customer`/`User` → **Rejected** (causes identity drift across billing invoices, login display name, and lookup by phone).

### 2. Primary Address Hydration & Idempotent Upsert (Rule 11 & Rule 13 Compliance)
- **Decision**: Extend `ERPNextAddressGateway` (`src/modules/patients/infrastructure/erpnext-address.gateway.ts`) with `findPrimaryAddressForEntity({ patientId, customerId })` (querying `Dynamic Link` / `Address` by linked `Patient` or `Customer`) and `upsertPrimaryAddress(data)` (performing `PUT /api/resource/Address/{name}` when `addressDocName` exists, or `POST /api/resource/Address` when absent).
- **Rationale**:
  - Currently `ERPNextAddressGateway.syncAddressForEntity` only calls `POST /api/resource/Address` and catches errors silently with `console.warn`. Repeated profile edits would create duplicate `Address` rows in ERPNext and swallow failures.
  - Upserting by `addressDocName` keeps a single authoritative primary personal address and surfaces errors loudly when location data is submitted.
- **Alternatives Considered**:
  - Always `POST`ing a new `Address` on every save → **Rejected** (pollutes ERPNext `Address` table with duplicates).

### 3. Routing & Shell Placement (Rule 1, 2, 3, 9 Compliance)
- **Decision**: Keep the single unified portal shell (`UnifiedPortalApp.tsx` + `#tab-profile` + `/settings` & `/measurements` redirects) and extract reusable presentation/form widgets (`PortalAccountCard.tsx`, `ProfileEditModal.tsx`, `ChangePasswordModal.tsx`) into `src/components/portal/`.
- **Rationale**:
  - `UnifiedPortalApp.tsx` already hosts `#tab-profile` and a `⚙️` sidebar button wired to `handleTabChange('profile')`, and `/settings` (`src/app/(portal)/settings/page.tsx`) redirects to `/#tab-profile`.
  - All profile summary and edit views operate on the **exact same user data object** (`PortalProfileSnapshot`) — passing the "Same Data Object" Tab Test (Rule 1) without bolting a competing navigation shell alongside `UnifiedPortalApp` (Rule 9).
  - Keeping modal forms in `src/components/portal/` and business/sync orchestration in `src/modules/patients/application/` respects View-Component separation (Rule 2) and avoids presentation-coupled file names (Rule 3).
- **Alternatives Considered**:
  - Building a separate `/settings` full-page client shell detached from `UnifiedPortalApp` → **Rejected** (would re-create the Spec 076 dual-shell divergence).

### 4. Password Change Verification & Security Boundary
- **Decision**: Verify `currentPassword` server-side by calling Frappe `POST /api/method/login` with the session's verified `email` and `currentPassword`, enforce Redis rate limiting (`checkRateLimit(`password-change:${email}`, 5, 900)`), validate `newPassword` against `AUTH_CONFIG.password` rules, and update via `PUT /api/resource/User/{email}` with `{ new_password }`.
- **Rationale**:
  - ERPNext admin API tokens cannot inspect hashed user passwords directly; Frappe's `/api/method/login` is the authoritative credential verifier (already used in `src/lib/auth/erpnext-login.ts`).
  - Rate limiting prevents brute-force current-password guessing through an active session.
  - Email remains immutable in v1 because Frappe `User` docname is the email address and renaming it would invalidate active sessions and cross-entity links.
- **Alternatives Considered**:
  - Updating `new_password` without verifying `currentPassword` → **Rejected** (fails session-hijack defense-in-depth).

### 5. Session Name Synchronization & Cache Invalidation (Rule 15 Compliance)
- **Decision**: Load initial `PortalProfileSnapshot` via pure server services in `src/app/page.tsx` (RSC), invalidate `revalidateTag` (`patient-${patientId}`, `customer-${email}`, `customer-id-${customerId}`) + `revalidatePath('/')` inside the Server Actions, and support `trigger === 'update'` in `src/auth.config.ts` `jwt` callback so `useSession().update({ name })` immediately refreshes `session.user.name`.
- **Rationale**:
  - Respects Rule 15 (no Server Actions in `useEffect`; mutations strictly in Server Actions; initial read in RSC).
  - Prevents stale header/hero greetings after a user updates their display name.
- **Alternatives Considered**:
  - Fetching profile data in client `useEffect` → **Rejected** (causes waterfall + violates Rule 4 & Rule 15).

### 6. Canonical Form Controls & Bilingual Copy (Rule 12 & 13 Compliance)
- **Decision**:
  - Reuse `PhoneNumberField` (`src/components/forms/PhoneNumberField.tsx`), `LocationCascadeFields` (`src/components/forms/LocationCascadeFields.tsx`), `GenderSelectorField` (`src/components/forms/GenderSelectorField.tsx`), `DateInput` (`src/components/ui/date-input.tsx`), and `PasswordStrengthMeter` (`src/components/portal/auth/PasswordStrengthMeter.tsx`).
  - Style both modals strictly in Nutrishift's light clinical theme (`#1C3B2B` forest green, `#C59B48` ochre gold, `#FFFFFF` card surface, `#F9F8F6` sand accents).
  - Centralize all AR/EN copy in `src/copy/portal-profile.ar.ts`, `src/copy/portal-profile.en.ts`, and `src/copy/portal-profile.ts`.
- **Rationale**: Prevents the exact anti-patterns documented in Error Case #006 (`ApplyAsPatientDialog`).
