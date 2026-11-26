# Research & Architectural Decisions: Customer & Patient Decoupling

**Feature**: `068-customer-patient-onboarding-decoupling`  
**Date**: 2026-11-15  
**Spec Reference**: `specs/068-customer-patient-onboarding-decoupling/spec.md`

---

## Decision 1: Decoupling Google Authentication from Patient Creation

- **Decision**: In `src/lib/auth/google-sync.ts`, replace the unconditional call to `syncMemberWithERPNext` with a customer-only resolution and provisioning strategy using `ERPNextCustomerGateway` and `resolvePatientByIdentifier`.
- **Rationale**:
  - `syncMemberWithERPNext` automatically posts to `/api/resource/Patient` whenever `patient` is null.
  - Calling this on Google sign-in created an ERPNext `Patient` document (`PAT-YYYY-XXXXX`) on the first click, immediately elevating every lead/customer to a clinical patient before they agreed to or completed clinical intake.
  - By resolving existing customers or creating a Customer record with `kind: 'customer'` and `patient_id: ''`, users remain in the pure customer lifecycle until they explicitly submit the patient intake form.
- **Alternatives Considered**:
  - *Keep `syncMemberWithERPNext` but add a boolean flag `createPatientIfMissing = false`*: Viable, but modifying `syncMemberWithERPNext` could introduce regressions in reception/public booking callers that expect auto-creation. Direct usage of `ERPNextCustomerGateway` and `resolvePatientByIdentifier` is cleaner and respects SRP.

---

## Decision 2: Seamless Session Upgrades via NextAuth JWT Callback

- **Decision**: In `src/auth.config.ts`, enrich the `jwt` callback when `!user && token.email && !token.patient_id && token.kind !== 'staff'` to query `resolvePatientByIdentifier` and populate `token.patient_id`, `token.kind = 'patient'`, and `token.role = 'free'` upon page refresh.
- **Rationale**:
  - In NextAuth with JWT strategy, the client's session cookie stores claims.
  - When a customer submits `applyAsPatientAction` and reloads the page (`window.location.reload()`), the server inspects their token, detects their newly generated ERPNext `Patient` doc, and immediately emits an updated JWT session without requiring the user to log out and log in again.
- **Alternatives Considered**:
  - *Forcing sign-out and sign-in*: Frustrating user experience that disrupts onboarding flow.
  - *Client-side token mutation*: Insecure and breaks server-side trust boundaries.

---

## Decision 3: Clinical Intake Profile Completion Form & Server Action

- **Decision**: Implement `applyAsPatientAction` under `src/modules/patients/application/` leveraging `ERPNextPatientGateway`.
- **Rationale**:
  - Validates missing demographic and clinical baseline data with Zod:
    - Full Name (required, min 2 chars)
    - Gender/Sex (required: `Male` | `Female` | `Other`)
    - Date of Birth (`dob`, YYYY-MM-DD)
    - Mobile phone
    - Country & Governorate/City
    - Optional health goals and medical history notes
  - Explicitly creates the ERPNext `Patient` with `custom_subscription_tier: 'free'`, `status: 'Active'`, and linked to their `Customer` ID.
  - Emits domain event `patient.enrolled_free` for workflow notification automation.
- **Alternatives Considered**:
  - *Direct REST call from client browser*: Violates security rules; credentials and ERPNext admin tokens must remain strictly server-side.
  - *Full multi-step medical intake during sign-up*: High friction drop-off. Keeping sign-up quick (customer) and offering intake on the hub (patient) optimizes user experience.

---

## Decision 4: Customer Welcome Hub View Refinement

- **Decision**: Update `src/components/portal/CustomerWelcomeHub.tsx` to:
  1. Receive `userName`, `userEmail`, and `customerId`.
  2. Include a top bar with account details and a working **Sign Out** button.
  3. Feature an interactive "فتح وتفعيل الملف الطبي (مجاناً)" hero action that triggers the intake modal.
  4. Ensure direct route access to `/measurements` or `/diet-plan` redirects pure customers to this hub.
- **Rationale**: Provides customers with a clear, engaging home base, transparent distinction between free digital library resources and clinical patient services, and an intuitive pathway to become a patient.

---

## Decision 5: Removal of Redundant Plan Banner & Separation of Subscriptions vs Receipts

- **Decision**:
  1. In `src/components/portal/UnifiedPortalApp.tsx`, delete `<div className="gh-active-plan-banner">` (lines 1106–1143).
  2. In the billing card (lines 1145–1224), introduce a 2-tab segmented control:
     - **Tab 1 (الاشتراكات وخطط الرعاية - Subscriptions)**: Shows current plan (Free Tier basic care or active package), doctor assigned, status pill, and renewal/upgrade button.
     - **Tab 2 (الفواتير والإيصالات المعتمدة - Invoices & Receipts)**: Shows the tax invoice history table with the receipt modal preview button.
- **Rationale**:
  - Addresses user request point 3 directly by removing useless, duplicate banner text.
  - Addresses user request point 4 by separating continuous subscription entitlements from discrete financial invoice ledgers.
- **Alternatives Considered**:
  - *Putting Subscriptions in a separate route*: The user specifically asked for 2 tabs inside the existing card ("سجل الاشتراكات والفواتير المعتمدة this should be 2 tabs: one for subscriptions - 2nd receipts"). Because both tabs consume pre-fetched member data (`profile` and `invoices`), this conforms strictly to Constitution Principle V and Rule #001 of Architectural Errors Log.
