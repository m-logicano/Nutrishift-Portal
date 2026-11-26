# Feature Specification: Customer Registration & Patient Onboarding Decoupling

**Feature Branch**: `068-customer-patient-onboarding-decoupling`  
**Created**: 2026-11-15  
**Status**: Ready for Planning  
**Input**: Decouple customer registration from patient creation, enable customer to apply as free patient via profile completion form, delete redundant plan banner div, and split subscriptions and receipts into two dedicated tabs.

---

## User Scenarios & Testing

### User Story 1 - Decoupled Customer Registration & Customer Hub Experience (Priority: P1)

When a new user creates an account (via Credentials or Google Sign-In), the system provisions them as an ERPNext **Customer** (and Frappe User). The system MUST NOT automatically generate a `PAT-` ID or create an ERPNext `Patient` record. Upon logging in, a Customer lands directly on the dedicated `CustomerWelcomeHub` view. They enjoy access to free digital health guides, Ghost content via SSO, and the digital product store, while clinical patient-only views (medical files, clinical encounters, weekly measurement tracking) remain locked behind patient onboarding.

- **Why this priority**: Essential to align system architecture with business reality: a lead/customer exploring the platform is not yet a clinical patient with a medical record.
- **Independent Test**: Sign up a new user via Google or credentials; verify they receive a customer account, `patient_id` is empty, kind is `customer`, and they land on `CustomerWelcomeHub` with zero patient medical data displayed.

#### Acceptance Scenarios:
1. **Given** a new visitor registers via Credentials or Google Sign-In, **When** registration completes, **Then** an ERPNext Customer is created, `session.user.kind` is `'customer'`, and `session.user.patient_id` is empty.
2. **Given** an authenticated customer navigates to `/` or `/dashboard`, **When** the page renders, **Then** `CustomerWelcomeHub` is rendered with a functional Sign Out button and no patient-specific data.
3. **Given** an authenticated customer navigates to `/measurements`, **When** route resolution occurs, **Then** the user is redirected to the Customer Welcome Hub and prompted to activate their medical file.

---

### User Story 2 - "Apply as Patient" (Profile Completion & Free Tier Activation) (Priority: P1)

An authenticated customer can click "التقديم لفتح وتفعيل الملف الطبي كـ مريض (مجاناً)" on the `CustomerWelcomeHub`. This opens an intake form that collects missing clinical profile information (Full Name, Gender/Sex, Date of Birth, Mobile number, Country, City/Governorate, and optional Health Goals/Medical Background). Upon submission, a server action validates the inputs, creates an ERPNext `Patient` document linked to their existing `Customer` account, assigns `custom_subscription_tier: 'free'`, and returns their new `PAT-YYYY-XXXXX` ID. The session is seamlessly updated to `kind: 'patient'`, transitioning the user into the active Patient Portal (`UnifiedPortalApp`) on the Free tier.

- **Why this priority**: Core missing workflow that empowers customers to graduate into active clinical patients with zero friction.
- **Independent Test**: Log in as a pure customer, submit the "Apply as Patient" form with valid clinical data, verify that an ERPNext Patient is created with `PAT-` ID and `tier: 'free'`, and verify immediate access to `UnifiedPortalApp` with measurement tracking unlocked.

#### Acceptance Scenarios:
1. **Given** a logged-in customer on `CustomerWelcomeHub`, **When** they click "فتح وتفعيل الملف الطبي", **Then** a profile completion form appears pre-filled with their known name and email.
2. **Given** a customer submits the intake form with valid data, **When** `applyAsPatientAction` executes, **Then** an ERPNext `Patient` is created with `custom_subscription_tier: 'free'` linked to their customer ID.
3. **Given** the patient creation succeeds, **When** the page reloads, **Then** the NextAuth JWT session detects the new patient record, updates `token.patient_id` and `token.kind = 'patient'`, and renders `UnifiedPortalApp`.

---

### User Story 3 - Delete Redundant Active Plan Banner Div (Priority: P2)

Remove the cluttered, redundant banner `<div className="gh-active-plan-banner">` in `src/components/portal/UnifiedPortalApp.tsx` (lines 1106–1143) which displayed duplicate and useless plan text (`الملف الطبي: PAT-XXXX`, `عضوية المتابعة وتظبيط المقاسات`, `حسابك معتمد ومسجل في قاعدة بيانات عيادات نيوتري شيفت.`).

- **Why this priority**: Eliminates visual clutter and misleading hardcoded strings from the clinical packages tab.
- **Independent Test**: Render `UnifiedPortalApp` with an active patient; verify `.gh-active-plan-banner` does not exist in the DOM.

#### Acceptance Scenarios:
1. **Given** an active patient viewing the Packages tab (`tab-packages`), **When** the tab content renders, **Then** the redundant active plan banner is completely absent from the DOM.

---

### User Story 4 - Split Subscriptions and Receipts into Two Dedicated Tabs (Priority: P2)

Inside the member billing/care section of `UnifiedPortalApp.tsx` (currently titled `"سجل الاشتراكات والفواتير المعتمدة"`), replace the single monolithic table with two segmented sub-tabs:
1. **الاشتراكات وخطط الرعاية (Subscriptions & Care Plans)**:
   - Displays the member's current active tier / plan (e.g., Free Tier "باقة المتابعة الأساسية والملف الطبي المجاني" or active paid subscription), status badge ("نشط ومعتمد ✓"), doctor/practitioner name, and an "Upgrade / Renew" button that smoothly scrolls to the available packages grid.
2. **الفواتير والإيصالات المعتمدة (Invoices & Receipts)**:
   - Displays the verified invoices table with Invoice ID, Date, Service/Package Name, Grand Total, Payment Status, and the "معاينة 📄" receipt preview action. If no invoices exist, displays a clean empty state.

- **Why this priority**: Clarifies the distinct domain concepts of an ongoing clinical subscription/plan versus discrete historical tax invoices/receipts.
- **Independent Test**: View the billing card in `UnifiedPortalApp`; switch between "Subscriptions" and "Invoices & Receipts" tabs, verifying correct views and actions.

#### Acceptance Scenarios:
1. **Given** an active patient on the Free tier, **When** they view the Subscriptions sub-tab, **Then** they see their Free Tier status and an "Upgrade Plan" CTA.
2. **Given** an active patient with paid invoices, **When** they view the Receipts sub-tab, **Then** they see the verified invoices table with the receipt modal preview button.
3. **Given** an active patient with no invoices, **When** they view the Receipts sub-tab, **Then** they see the honest empty state without broken tables.

---

## Technical & Edge Cases

- **Edge Case 1 (Duplicate Patient Prevention)**: If a customer already has an ERPNext Patient linked to their Customer account or matching their email, `applyAsPatientAction` must resolve the existing Patient rather than creating a duplicate.
- **Edge Case 2 (Session Re-authentication / Refresh)**: The JWT callback in `auth.config.ts` must safely inspect `token.patient_id`. If empty, it queries `resolvePatientByIdentifier` to automatically promote the session upon completing onboarding without forcing a manual re-login.
- **Edge Case 3 (Direct Route Access)**: If a Customer types `/measurements` or `/diet-plan` directly, Next.js server components render the customer view or redirect gracefully to `CustomerWelcomeHub` instead of crashing on null vitals.
- **Edge Case 4 (Google Auth Sync)**: `syncGoogleUserToERPAndGhost` in `google-sync.ts` must only create a Customer, never calling `syncMemberWithERPNext` which forced patient creation.
