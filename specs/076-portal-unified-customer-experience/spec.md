# Feature Specification: Unified Customer Experience in Main Portal Shell

**Feature Branch**: `076-portal-unified-customer-experience`  
**Created**: 2026-11-17  
**Status**: Ready for Planning  
**Input**: Unify the customer view into the main Nutrishift Portal shell, eliminating the disconnected standalone CustomerWelcomeHub design while delivering tailored customer content in the native portal layout and style.

---

## User Scenarios & Testing

### User Story 1 - Unified Customer Portal Shell & Navigation (Priority: P1)

When a new user registers or logs in as a Customer (`kind === 'customer'` or without an active `patientId`), they enter the standard Nutrishift Portal (`UnifiedPortalApp`). The system MUST NOT redirect or early-return to a disconnected standalone dark landing page (`CustomerWelcomeHub`). Instead, the customer has full access to the portal shell:
- Portal **Header**: Nutrishift logo, user avatar & name, language selector (AR/EN), pill navigation, sign-out button, and responsive mobile drawer.
- Portal **Sidebar & Mobile Dock**: Hub (`hub`), Measurements & Profile (`profile`), Packages (`packages`), Books & Products (`products`), Free Topics (`topics`), and Contact (`contact`).
- Portal **Footer**: Official footer with clinic copyright, licensing, and quick links.

- **Why this priority**: Core UX flaw identified by user. A registered customer must feel part of the authentic Nutrishift portal, not dumped onto an alien, isolated page with broken navigation.
- **Independent Test**: Sign in as a customer; verify that the page renders with the official portal Header, Sidebar, and Footer, matching the portal's design system.

#### Acceptance Scenarios:
1. **Given** an authenticated customer (`kind === 'customer'`, `patientId === ''`), **When** they visit `/` or `/dashboard`, **Then** the page renders `UnifiedPortalApp` with the portal Header, Sidebar, and Footer.
2. **Given** a customer viewing the portal, **When** they inspect the navigation dock or sidebar, **Then** all standard portal tabs (`hub`, `profile`, `packages`, `products`, `topics`, `contact`) are present and clickable.
3. **Given** a customer clicking the language switcher in the Header, **When** toggled, **Then** the entire portal switches between Arabic and English seamlessly without reloading a disconnected layout.

---

### User Story 2 - Tailored Customer Hub Dashboard (Priority: P1)

On the **Hub** tab (`activeTab === 'hub'`), a customer sees a customized dashboard designed strictly in the Nutrishift Portal visual system (`gh-portal-hero-card`, `gh-portal-card`, gold/emerald accents, native typography):
1. **Welcome Hero**: "أهلاً بك، {name} 👋" with badge "بوابة المشتركين والخدمات الرقمية / عميل مسجل".
2. **Three Primary Action Cards**:
   - **Card 1: Free Medical File Activation (تفعيل الملف الطبي مجاناً)**: Highlights the free benefit of opening an official medical file to get a `PAT-` ID and unlock weight/measurement tracking. Clicking opens `ApplyAsPatientDialog`.
   - **Card 2: Free Digital Library (مكتبة الكتب والأدلة المجانية)**: Instant access to free nutrition booklets and shopping guides via Ghost CMS SSO or direct link.
   - **Card 3: Book Clinical Consultation (حجز موعد جلسة علاجية)**: Direct access to book a 1-on-1 consultation with a clinical dietitian (`/book`).
3. **Digital Store & Products Section**: Displays available digital books, guides, and care packages in native portal card styling.

- **Why this priority**: Delivers all customer-onboarding capabilities in the authentic portal layout without requiring a separate page.
- **Independent Test**: Log in as a customer; verify the 3 hero cards exist on the Hub tab in portal styling, and clicking "تفعيل الملف الطبي مجاناً" opens `ApplyAsPatientDialog`.

#### Acceptance Scenarios:
1. **Given** an authenticated customer on the Hub tab, **When** the page renders, **Then** they see the Customer Welcome Hero and 3 portal-styled action cards instead of empty clinical vitals charts.
2. **Given** a customer clicking "تفعيل الملف الطبي مجاناً", **When** clicked, **Then** the `ApplyAsPatientDialog` opens with customer info pre-filled.
3. **Given** a customer clicking "دخول مكتبة الكتب المجانية", **When** clicked, **Then** it triggers Ghost SSO or navigates to the free library.

---

### User Story 3 - Graceful Guidance on Measurements/Profile Tab (Priority: P2)

When a customer navigates to the **Measurements & Profile** tab (`profile`), rather than showing empty vitals graphs or broken patient charts, the portal presents an informative onboarding card:
- Clarifies that recording weights, waist circumferences, and body composition requires an activated clinical file.
- Provides a prominent CTA: "تفعيل الملف الطبي مجاناً" that opens `ApplyAsPatientDialog`.

- **Why this priority**: Prevents user confusion when navigating to the profile tab before their medical file is activated.
- **Independent Test**: Navigate to the `profile` tab as a customer; verify the informational activation card appears with a working button to open `ApplyAsPatientDialog`.

#### Acceptance Scenarios:
1. **Given** a customer navigates to the `profile` tab, **When** the tab renders, **Then** an onboarding card informs them how to activate their clinical file to start logging measurements.
2. **Given** the customer clicks the activation CTA on the profile tab, **When** clicked, **Then** `ApplyAsPatientDialog` opens immediately.

---

### User Story 4 - Seamless Promotion to Patient Workspace (Priority: P1)

When a customer completes `ApplyAsPatientDialog` (or books a consultation that generates a Patient record), their ERPNext `Patient` document is linked to their `Customer` account and session. Upon dialog completion/refresh, `UnifiedPortalApp` smoothly transitions to the full clinical patient workspace with measurement logging, clinical notes, and assessment history.

- **Why this priority**: Closes the loop from prospective customer to active clinical patient within the same application shell.
- **Independent Test**: Submit `ApplyAsPatientDialog` as a customer; verify that upon completion the UI updates to show the full Patient Hub with active vitals logging.

#### Acceptance Scenarios:
1. **Given** a customer submits the `ApplyAsPatientDialog`, **When** the action succeeds, **Then** the dialog closes and the page reloads.
2. **Given** the page reloads, **When** `HomePage` resolves the session, **Then** `patientId` is resolved and the user sees the active Patient dashboard.

---

## Technical & Edge Cases

- **Edge Case 1 (User without name/email)**: Fall back gracefully to `عزيزنا المشترك` and portal defaults without throwing runtime exceptions.
- **Edge Case 2 (Direct route access to `/measurements`)**: When visiting `/measurements` directly as a customer, the server component displays the profile tab with the activation prompt instead of redirecting away from the portal.
- **Edge Case 3 (Deprecation of Standalone CustomerWelcomeHub)**: `CustomerWelcomeHub.tsx` is cleanly refactored or integrated into `UnifiedPortalApp` so no duplicated or obsolete layouts remain in the codebase.
- **Edge Case 4 (Responsive & Dock Navigation)**: On mobile viewports, the bottom dock reflects the current active tab and allows switching smoothly between Hub, Profile, Packages, and Products.

---

## Requirements

### Functional Requirements
- **FR-001**: System MUST render `UnifiedPortalApp` for all authenticated users (customers and patients alike), eliminating the separate `CustomerWelcomeHub` full-page wrapper.
- **FR-002**: `UnifiedPortalApp` MUST accept `isCustomer?: boolean` and `customerId?: string` props to conditionally render customer-specific dashboard cards.
- **FR-003**: The Customer Hub view MUST include 3 action cards: Free Medical File Activation, Free Digital Library SSO, and Consultation Booking.
- **FR-004**: Clicking "Free Medical File Activation" MUST launch `ApplyAsPatientDialog`.
- **FR-005**: All customer cards MUST use the portal's design system classes (`gh-portal-*`, CSS variables, portal buttons) and support both Arabic (RTL) and English (LTR).
- **FR-006**: The Measurements tab MUST display a file activation prompt when accessed by a pure customer.
