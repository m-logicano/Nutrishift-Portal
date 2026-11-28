# Feature Specification: Portal Self-Service Profile Management

**Feature Branch**: `096-portal-profile-management`  
**Created**: 2026-11-27  
**Status**: Ready for Planning  
**Input**: `/speckit-plan to mamnange profile` — Enable authenticated portal users (both Customers without an activated clinical file and active Patients) to view, edit, and manage their profile details, residence address, and account password in a secure, bilingual (AR/EN) self-service experience inside the Nutrishift Portal.

---

## Clarifications & Scope Boundaries

- **Account Identity Ownership**:
  - **Customer-only users** (`kind === 'customer'`, no `patientId`) own commercial/account identity fields (`fullName` → `Customer.customer_name` + Frappe `User.first_name`, `mobile` → `Customer.mobile_no`, `country`/`territory` → `Customer.territory`, and optional `Address` linked to `Customer`).
  - **Patient users** (`kind === 'patient'`, has `patientId`) own both commercial account fields (`Customer`) and demographic/contact EHR fields (`Patient.patient_name`, `Patient.mobile`, `Patient.dob`, `Patient.sex`, `Patient.blood_group`, `Patient.country`, `Patient.marital_status`, `Patient.occupation`, plus linked `Address` for `country`, `governorate`/`state`, `city`, `address_line1`).
- **Immutable & Clinician-Governed Fields**:
  - `patientId` (`PAT-...`), `customerId`, `email` (primary login identifier), `status`, and subscription tier remain strictly read-only in portal self-service.
  - Clinical assessment & treatment fields (`medical_history`, `allergies`, `medication`, `surgical_history`, `custom_clinical_condition_tags`, `workflow_state`) remain clinician-managed and are NOT overwritten by portal profile edits.
- **Navigation Shell Alignment**:
  - Uses the existing portal `#tab-profile` view inside `UnifiedPortalApp` (and keeps `/settings` and `/measurements` redirects aligned) to avoid dual navigation shells (Error Case #003 / Rule 9). Edit Profile and Change Password open as focused Nutrishift light-clinical modals from the Profile header / sidebar `⚙️` trigger.

---

## User Scenarios & Testing *(mandatory)*

### User Story 1 - Unified Profile Summary Card for Customers and Patients (Priority: P1)

When any authenticated portal user (either a Customer without a medical file or an active Patient) opens the Profile tab (`#tab-profile`) or clicks the sidebar `⚙️` ("Manage Account") button, they see a complete, accurate summary of their account and profile details hydrated from the backend (not just a minimal 5-field bar or an empty activation prompt).

- **Why this priority**: Currently Customer-only users cannot see any of their own profile details on `#tab-profile`, and Patient users only see 5 fields (missing phone, DOB, gender, occupation, marital status, and residence address).
- **Independent Test**: Sign in as a Customer and as a Patient; navigate to `#tab-profile`; verify both see their profile summary card with real hydrated fields, read-only identifiers (`customerId` / `patientId`, `email`), and action buttons (`Edit Profile`, `Change Password`).

#### Acceptance Scenarios

1. **Given** an authenticated Customer without a `patientId`, **When** they open `#tab-profile`, **Then** they see their Account Profile Summary Card (`fullName`, `email`, `mobile`, `country`, `governorate`, `city`, `customerId`) with an **Edit Profile** button and **Change Password** button, alongside the medical file activation prompt.
2. **Given** an authenticated Patient with a `patientId`, **When** they open `#tab-profile`, **Then** they see both their clinical profile bar (`patientId`, `status`, `bloodGroup`) and full demographic/contact details (`patientName`, `email`, `mobile`, `dob`, `sex`, `country`, `governorate`, `city`, `maritalStatus`, `occupation`) with **Edit Profile** and **Change Password** actions.
3. **Given** a user clicking the sidebar `⚙️` account management button from any portal tab, **When** clicked, **Then** the portal navigates to `#tab-profile` and surfaces the account management actions directly.

---

### User Story 2 - Self-Service Profile & Address Editing (Priority: P1)

An authenticated Customer or Patient can click **Edit Profile**, update their editable personal, contact, and residence address fields in a validated bilingual modal matching the Nutrishift light clinical theme, and save changes across all linked records (`User`, `Customer`, `Patient` if present, primary `Address`, and optional Ghost member sync).

- **Why this priority**: Core requested capability — users must be able to correct typos, update phone numbers (for WhatsApp appointment/assessment reminders), change residence city/governorate, or complete missing demographics.
- **Independent Test**: Open Edit Profile, change full name, mobile phone (via `PhoneNumberField`), and location (Country → Governorate → City via `LocationCascadeFields`), submit, and verify all linked ERPNext records reflect the updated values after page refresh.

#### Acceptance Scenarios

1. **Given** an authenticated Patient editing their profile, **When** they submit valid updates to `fullName`, `mobile`, `dob`, `sex`, `bloodGroup`, `maritalStatus`, `occupation`, and `country` / `governorate` / `city` / `addressLine1`, **Then** the server action validates inputs with Zod, updates `Customer`, `Patient`, Frappe `User` (`first_name`), and upserts the primary `Address`, invalidates caches, updates session display name, and displays a localized success toast/banner.
2. **Given** an authenticated Customer (without `patientId`) editing their profile, **When** they submit valid updates to `fullName`, `mobile`, and location (`country`, `governorate`, `city`, `addressLine1`), **Then** `Customer`, Frappe `User`, and primary `Address` are updated without creating an unintended `Patient` record.
3. **Given** invalid input (e.g., invalid Egyptian/international mobile format, future DOB, or name shorter than 2 characters), **When** the user blurs or submits the form, **Then** localized AR/EN inline field errors prevent submission and display clearly beneath each offending field.
4. **Given** an ERPNext API error or network failure during save, **When** the update fails on a mandatory target, **Then** the system fails loud with an explicit, contextual error banner and per-target sync status rather than silently ignoring the failure.

---

### User Story 3 - Authenticated Password Change (Priority: P2)

An authenticated portal user with password credentials can change their account password by providing their current password and a compliant new password, with rate limiting and strict server-side verification.

- **Why this priority**: Essential self-service account security hygiene; currently users only have "Forgot Password" email reset on the login screen and no way to change password while signed in.
- **Independent Test**: Open Change Password modal, test wrong current password (rejected with localized error), test weak new password (rejected by policy), and test valid current + strong new password (succeeds and allows subsequent sign-in with the new password).

#### Acceptance Scenarios

1. **Given** an authenticated user submitting the Change Password form, **When** `currentPassword` does not verify against Frappe `/api/method/login`, **Then** the server returns a localized invalid-current-password error and does NOT modify the user's password.
2. **Given** valid `currentPassword` and a `newPassword` meeting `AUTH_CONFIG.password` policy (`minLength`, no weak sequences, matches `confirmPassword`), **When** submitted, **Then** the server updates the Frappe `User` password and shows a localized confirmation message.
3. **Given** repeated failed password-change attempts exceeding the rate limit, **When** submitted again, **Then** the server returns a rate-limit error with wait time without probing ERPNext auth.

---

### User Story 4 - Session & Identity Protection Guarantees (Priority: P1)

Every profile read and mutation strictly derives target identity (`email`, `customerId`, `patientId`) from the verified server-side NextAuth session, preventing horizontal privilege escalation (IDOR) or unauthorized mutation of another user's records.

- **Why this priority**: Healthcare & PII data security requirement (`security.md`).
- **Independent Test**: Call profile update Server Actions with an unauthenticated session or verify payload ignores/rejects any mismatched record IDs; verify email/patientId/tier cannot be mutated through the profile endpoint.

#### Acceptance Scenarios

1. **Given** an unauthenticated request or demo-mode user without a session, **When** attempting to open Edit Profile or invoke a profile Server Action, **Then** edit controls are disabled/hidden in Demo Mode and the server action rejects unauthenticated calls loudly.
2. **Given** an authenticated user session, **When** `updatePortalProfileAction` executes, **Then** it resolves target `User`, `Customer`, and `Patient` exclusively from `session.user` (`email`, `customer_id`, `patient_id`) and never accepts an arbitrary target ID from the client.

---

## Functional Requirements *(mandatory)*

- **FR-001**: System MUST hydrate full portal profile data on the server (`src/app/page.tsx`) for both Customer-only users (`Customer` + primary `Address`) and Patient users (`Patient` + `Customer` + primary `Address`), using pure server services in `src/lib/` or `src/modules/patients/application/`.
- **FR-002**: System MUST render a `PortalAccountCard` inside `#tab-profile` visible to both Customer and Patient users (and reachable via sidebar `⚙️`), displaying read-only identifiers (`customerId`, `patientId` if present, `email`) alongside demographic/contact/address fields.
- **FR-003**: System MUST provide a `ProfileEditModal` built with `react-hook-form`, `@hookform/resolvers/zod`, and canonical shared form controls (`PhoneNumberField`, `LocationCascadeFields`, `DateInput`, `GenderSelectorField`) styled in Nutrishift's light clinical theme (`#1C3B2B`, `#C59B48`, `#FFFFFF`, `#F9F8F6`).
- **FR-004**: System MUST persist profile edits via a dedicated Server Action (`updatePortalProfileAction`) using Zod validation, `formatZodError` / `extractZodFieldErrors`, explicit per-target sync tracking (`User`, `Customer`, `Patient`, `Address`, optional non-blocking `Ghost`), and cache invalidation (`revalidateTag`, `revalidatePath`).
- **FR-005**: System MUST support idempotent upsert of the user's primary ERPNext `Address` (updating the existing primary personal `Address` if one is already linked to `Patient`/`Customer`, or creating one if none exists) instead of creating duplicate `Address` documents on every edit.
- **FR-006**: System MUST provide a `ChangePasswordModal` + `changePortalPasswordAction` that verifies `currentPassword`, validates `newPassword` against `AUTH_CONFIG.password` rules, enforces Redis rate limiting (`checkRateLimit`), and updates Frappe `User.new_password`.
- **FR-007**: System MUST keep all UI labels, field hints, validation errors, and status messages in centralized bilingual copy dictionaries (`src/copy/portal-profile.ar.ts` & `src/copy/portal-profile.en.ts`) with full RTL/LTR support.
- **FR-008**: System MUST guard against Demo Mode mutations (showing a clear notice or disabling save when `!sessionUser` in Demo Mode) and preserve NextAuth JWT `name` freshness via `trigger === 'update'` in `src/auth.config.ts`.

---

## Key Entities

- **PortalProfileSnapshot**: Read-only server-hydrated projection combining `kind` (`customer` | `patient`), `email` (immutable), `customerId`, `patientId` (nullable), `fullName`, `mobile`, `country`, `countryCode`, `governorate`, `city`, `addressLine1`, `addressDocName` (for idempotent Address update), `dob` (nullable), `sex` (nullable), `bloodGroup` (nullable), `maritalStatus` (nullable), `occupation` (nullable), `status` (nullable).
- **PortalProfileUpdateInput**: Discriminated or role-aware Zod-validated input for self-service editing (`fullName`, `mobile`, `phoneCountry`, `country`, `countryCode`, `governorate`, `city`, `addressLine1`, plus patient-only optional/demographic fields `dob`, `sex`, `bloodGroup`, `maritalStatus`, `occupation`).
- **ProfileTargetSyncResult**: Structured per-target outcome (`frappeUser`, `customer`, `patient`, `address`, `ghostMember`) with status (`synced` | `skipped` | `failed`) and explicit error context so partial sync failures never go unnoticed.

---

## Assumptions

1. Primary login email (`User.name` / `email`) remains immutable in self-service v1 because Frappe `User` docnames are keyed by email and renaming `User` impacts NextAuth tokens, Ghost member links, and ERPNext permissions.
2. Users authenticated via Google OAuth who never set a Frappe password can still use "Forgot Password" or set/change password if they know their current password; the Change Password modal clearly notes Google-authenticated accounts can use email password reset if they do not have a current password.
3. No new ERPNext custom fields are required; all profile and address fields map to standard Frappe/ERPNext `User`, `Customer`, `Patient`, and `Address` fields.

---

## Success Criteria *(mandatory)*

- **SC-001**: 100% of authenticated Customer and Patient users can view their full contact and residence profile on `#tab-profile` without missing fields or dead `⚙️` navigation links.
- **SC-002**: Profile edits persist consistently across `User`, `Customer`, `Patient` (when present), and primary `Address` (zero duplicate `Address` records created on repeated edits) within a single save action.
- **SC-003**: Zero unauthorized cross-account mutations are possible — target IDs are always resolved from the verified session.
- **SC-004**: Full localization parity (AR RTL + EN LTR) and full verification gate pass (`pnpm lint && pnpm type-check && pnpm test && pnpm build`).
