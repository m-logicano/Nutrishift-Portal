# Feature Specification: 070-portal-booking-page

**Feature Branch**: `070-portal-booking-page`  
**Created**: 2026-11-15  
**Status**: In Planning  
**Input**: User request: "current http://localhost:3001/book is stupid orphan form with stange style while it should be a ppages in portal with portal styles /speckit-plan"

---

## 1. Executive Summary & Problem Statement

Currently, visiting `http://localhost:3001/book` renders `PublicBookingWizard` inside a bare, orphan `<main>` container with an unbranded, disconnected Tailwind slate-gradient background (`bg-gradient-to-b from-slate-50 via-white to-slate-100/60`). It lacks:
1. The NutriShift Portal Header navigation (brand identity, logo, tagline, language selector, authentication controls, and portal navigation).
2. The NutriShift Portal Footer (brand mission, clinical credentials, quick links, newsletter, and direct clinic hotline/WhatsApp access).
3. The Portal Design System styling (warm sand/cream background `#F9F8F6`, forest green `#1C3B2B`, warm gold `#C59B48`, Alexandria/Cairo typography, card elevation, and responsive mobile dock coordination).
4. Session awareness: authenticated patients visiting `/book` are treated as anonymous strangers and forced to manually re-type their personal contact details instead of benefiting from pre-filled profiles.

This feature transforms `/book` into a first-class, premier page within the NutriShift Portal layout and design system, delivering a cohesive, trustworthy, and seamless appointment booking experience for both public visitors and authenticated members.

---

## 2. User Scenarios & Testing *(mandatory)*

### User Story 1 - Public Guest Appointment Booking in Full Portal Shell (Priority: P1)
A prospective patient visits `http://localhost:3001/book` from a social media link, Google search, or printed QR code. They arrive at a beautifully styled, high-trust NutriShift Portal page featuring the official portal header and footer. They complete a 4-step guided booking journey (Doctor → Service → Date/Slot → Patient Details) with immediate validation, and receive an instant booking voucher with queue token, reference code, WhatsApp confirmation CTA, and patient intake assessment link.

**Why this priority**: Core value proposition. Eliminates the jarring, untrusted "orphan form" feel and establishes clinical brand authority from the first second of interaction.

**Independent Test**: Navigate directly to `http://localhost:3001/book` as an unauthenticated user, complete all 4 booking steps, and verify that the portal header, footer, brand typography, and styled confirmation receipt render flawlessly.

**Acceptance Scenarios**:
1. **Given** an unauthenticated visitor navigating to `http://localhost:3001/book`, **When** the page loads, **Then** the page renders the NutriShift Portal Header (with logo, locale switcher, and sign-in button), the booking wizard inside the portal container (`home-template gh-viewport`), and the Portal Footer.
2. **Given** a visitor progressing through steps (Doctor, Service, Slot, Patient Details), **When** selecting options, **Then** all cards, badges, date pickers, and slot grids match the portal color palette (emerald/teal/gold/forest `#1C3B2B` on `#F9F8F6`) and Arabic RTL typography.
3. **Given** valid booking submission, **When** server action succeeds, **Then** a high-fidelity confirmation card displays the queue number (`#X`), appointment ID, a pre-filled WhatsApp confirmation button, and direct access to the clinical assessment form.

---

### User Story 2 - Authenticated Patient Context & Profile Pre-fill (Priority: P1)
An existing clinic member or portal subscriber navigates to `/book`. The page detects their active session, recognizes their patient profile, and either pre-fills their details (Full Name, Phone, Email, Sex) or allows 1-click booking without redundant data entry.

**Why this priority**: Prevents friction and duplicate patient entries in ERPNext for registered users.

**Independent Test**: Log in as a patient and navigate to `/book`. Verify that step 4 automatically pre-populates patient information and reflects the user's logged-in status in the header.

**Acceptance Scenarios**:
1. **Given** a logged-in patient with existing profile (name, phone, email), **When** they reach Step 4 (Patient Details), **Then** their registered name, phone, and email are automatically populated and editable.
2. **Given** a logged-in patient, **When** viewing the header on `/book`, **Then** the user avatar, name, and profile badge display instead of the guest sign-in CTA.

---

### User Story 3 - URL Parameter Deep Linking & Pre-selection (Priority: P2)
A receptionist or automated WhatsApp campaign sends a direct booking link with specific doctor, service, or date parameters (e.g. `?doctor=PRAC-001&service=CONS-01&date=2026-11-20`). The page pre-selects the doctor and service and opens directly to the appropriate step.

**Why this priority**: Critical for receptionist share cards, social media ad campaigns, and automated WhatsApp follow-ups.

**Independent Test**: Navigate to `/book?doctor=dr-mahmoud-mostafa&service=consultation` and verify that the doctor and service are pre-selected and the wizard advances to slot selection.

**Acceptance Scenarios**:
1. **Given** URL parameters specifying a valid practitioner ID, **When** `/book` loads, **Then** that practitioner is selected by default.
2. **Given** URL parameters specifying a valid service catalog item ID, **When** `/book` loads, **Then** that service is selected and the wizard can jump forward to the calendar slot picker.

---

### User Story 4 - Seamless Portal Navigation & Mobile Dock Compatibility (Priority: P3)
On mobile devices (< 1080px), the user experiences full responsiveness with the NutriShift floating bottom dock and sliding navigation drawer, ensuring easy navigation between the booking page, clinic packages, and the patient dashboard.

**Why this priority**: Over 80% of booking visitors in Egypt and the GCC arrive on mobile smartphones.

**Independent Test**: Open `/book` in mobile viewport (375px width). Verify that the header mobile menu, step progress bar, slot grid, and bottom dock render cleanly without horizontal overflow or clipping.

**Acceptance Scenarios**:
1. **Given** a mobile viewport (< 768px), **When** viewing `/book`, **Then** the progress indicator is compact, inputs are touch-friendly (≥ 44px hit targets), and no horizontal scrollbar appears.
2. **Given** the mobile drawer, **When** opened, **Then** all portal links function and allow navigating between pages.

---

## 3. Edge Cases & Boundary Conditions

- **Inactive or Disabled Doctor**: If a doctor passed via `?doctor=...` is inactive or not found, fall back loud to the primary active practitioner without crashing.
- **Unavailable Slots on Selected Date**: If a date has zero available slots (holiday or fully booked), display a clear, helpful message with suggestion to pick the next available working day.
- **Slot Contention / Concurrency**: If two patients attempt to lease the same slot simultaneously, the second lease attempt fails gracefully with an explicit message: "هذا الموعد تم حجزه للتو من قِبل مراجع آخر، يرجى اختيار موعد بديل." (Fail Loud).
- **Network / ERPNext Timeout**: If ERPNext slot querying times out (> 8000ms), display a retry button and diagnostic note rather than an infinite spinner.
- **Unauthenticated Session Expiration**: If a patient was logged in and their session expired during booking, the submission handles it cleanly as a validated public booking without throwing an unhandled auth redirect error.

---

## 4. Requirements *(mandatory)*

### Functional Requirements
- **FR-001**: `/book` MUST render within the canonical NutriShift Portal layout, including `Header`, `Footer`, and `home-template gh-viewport` container classes.
- **FR-002**: `/book` MUST read the current user session (via `auth()`) and pass user profile information to the booking component for automatic field pre-filling.
- **FR-003**: The booking UI MUST strictly adopt NutriShift Portal visual styling: background color `#F9F8F6`, text color `#1C3B2B`, brand green buttons/accents (`#059669` / `#1C3B2B`), and warm border/card elevations.
- **FR-004**: All user-facing strings MUST be defined in centralized copy files (`src/copy/appointments.ts` / `src/copy/booking.ts`) supporting both Arabic (`ar`) and English (`en`) via `useLocale()`.
- **FR-005**: The booking page MUST support deep-linking query parameters (`doctor`, `service`, `date`) with strict validation against available practitioners and catalog services.
- **FR-006**: The booking confirmation screen MUST provide immediate actionable follow-ups: Queue Token `#X`, Appointment Code, WhatsApp Confirmation link with pre-composed text, and direct inline intake assessment CTA.
- **FR-007**: Reusable presentation widgets MUST remain in `src/components/`, while full-page views and layouts reside in `src/app/book` or feature view containers, adhering to Constitution Principle V.

---

## 5. Success Criteria *(mandatory)*

- **SC-001**: Visual consistency: Zero unstyled slate backgrounds; 100% of `/book` elements render within the portal design system and match the main portal home page aesthetics.
- **SC-002**: Verification gate pass: `pnpm lint`, `pnpm type-check`, `pnpm test`, and `pnpm build` pass with zero warnings or errors.
- **SC-003**: Mobile responsiveness: Tested down to 360px viewport with no horizontal overflow, legible typography (min 14px body text), and ≥ 44px tap targets.
- **SC-004**: Booking completion rate: Seamless 4-step flow completed in < 60 seconds with instant feedback.
