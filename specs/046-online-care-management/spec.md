# Feature Specification: Online Care Management & Telehealth Decoupling (المتابعات الأونلاين)

**Feature Branch**: `046-online-care-management`  
**Feature Number**: `046`  
**Created**: 2026-11-10  
**Status**: Ready for Planning & Implementation  

---

## 1. Executive Summary & Problem Statement

Nutrishift operates two distinct operational engines:
1. **Physical Brick-and-Mortar Clinics**: Walk-in patients, reception desk, physical waiting room queue (`/admin/queue`), TV waiting signage, and cash/POS drawers.
2. **Global Online Nutrition Programs**: Remote coaching subscriptions across Egypt, Saudi Arabia, UAE, and worldwide, delivered via 1-on-1 video consultations, continuous WhatsApp support, personalized meal plan deliverables, and periodic Fillout health assessments.

### Problems Resolved:
1. **Queue Contamination**: Online patients cannot physically "check in" at the clinic door and must never pollute `/admin/queue` or appear on waiting room TV screens.
2. **Service Modality Confusion**: Schedulers and booking wizards previously treated all appointments as in-clinic examinations with uniform durations.
3. **Assessment Disconnection**: Patient intake surveys (Fillout form `evu5SnvQzaus`) live in silos without automatic ingestion into ERPNext medical records or secondary backup bookkeeping.
4. **Payment Channel Decoupling**: Egyptian clients pay via InstaPay / Vodafone Cash, while international clients pay via Stripe / PayPal.

This feature establishes a dedicated **Online Care Management Hub** (`/admin/online-care` / `المتابعات الأونلاين`), decouples in-clinic and telehealth appointment modalities, structures the 4 real subscription packages and atomic services, and automates dual-write assessment ingestion.

---

## 2. User Scenarios & Testing *(mandatory)*

### User Story 1 - Dedicated Online Care Station (`/admin/online-care`) (Priority: P1) 🎯 MVP

As a clinical dietitian or physician managing remote patients,  
I want a dedicated online care workspace at `/admin/online-care` completely decoupled from the physical waiting room queue,  
So that I can conduct today's scheduled video calls and manage asynchronous meal plans and assessment audits in one organized place.

**Why this priority**: Solves the core operational confusion where remote patients had no place to be managed without cluttering the physical clinic queue.

**Independent Test**: Navigate to `/admin/online-care`. Verify:
1. No physical clinic tickets (`A-01`, etc.) or check-in buttons appear.
2. Shows today's scheduled telehealth video sessions with Google Meet launch links.
3. Shows asynchronous follow-up task counts (Pending Assessments, Meal Plans Due).

**Acceptance Scenarios**:
1. **Given** an appointment with `custom_modality = 'Telehealth'`, **When** viewing `/admin/queue`, **Then** the appointment does NOT appear in the physical waiting room queue.
2. **Given** a doctor viewing `/admin/online-care/sessions`, **When** a video call is scheduled for 18:00, **Then** the card displays patient name, subscription tier (e.g. VIP), a countdown timer, and a one-click button to launch Google Meet.
3. **Given** the doctor is on a call, **When** clicking "View Medical Assessment", **Then** a drawer slides out displaying the patient's latest Fillout assessment answers alongside the video session.

---

### User Story 2 - Catalog Service & Package Decomposition (Priority: P1)

As a clinic administrator and customer,  
I want the catalog to feature the 5 atomic remote care services and 4 official Nutrishift subscription tiers (`basic`, `comprehensive`, `intensive`, `vip`),  
So that remote care packages grant exact quotas for video sessions, meal plans, form audits, and WhatsApp support.

**Why this priority**: Replaces obsolete hospital dummy seeders with Nutrishift's real business packages matching `Nutrishift-Business-Website`.

**Independent Test**: Fetch catalog packages via `getCompositePackagesFromCache()`. Verify `basic`, `comprehensive`, `intensive`, and `vip` packages exist with exact item quotas.

**Acceptance Scenarios**:
1. **Given** a patient with active `PKG-COMPREHENSIVE-1M`, **When** booking a video follow-up, **Then** the entitlement engine decrements `SRV-TELE-CONSULT` quota and applies 0 EGP copay.
2. **Given** `basic` subscription (باقة الأساس), **When** viewing included services, **Then** `SRV-TELE-CONSULT` is 0, while meal plan and monthly audit quotas equal 1.

---

### User Story 3 - Dual-Write Assessment Ingestion Pipeline (Priority: P1)

As a clinical care team, when a patient submits the Primary Assessment Survey on Fillout (`https://nutrishift.fillout.com/t/evu5SnvQzaus`),  
I want the submission to automatically match the patient, upsert an ERPNext `Patient Assessment` and `Vital Signs`, and append a backup copy to Google Sheets,  
So that patient medical history is instantly available in the portal and preserved if the primary ERP is down.

**Why this priority**: Eliminates manual copy-pasting of 40+ questionnaire answers into medical files and ensures bulletproof bookkeeping.

**Independent Test**: Send simulated Fillout webhook payload to `/api/webhooks/assessments`. Verify:
1. Matches patient by `phone` or `patient_id`.
2. Creates `Patient Assessment` in ERPNext with full JSON payload in `form_response_json`.
3. Auto-extracts weight, height, and age into ERPNext `Vital Signs`.
4. Appends a row to the Google Sheets audit archive.

**Acceptance Scenarios**:
1. **Given** a submission with `weight = 85` and `height = 175`, **When** processed, **Then** BMI is calculated as 27.76 and saved in ERPNext `Vital Signs`.
2. **Given** ERPNext is temporarily slow or unreachable, **When** webhook arrives, **Then** the submission is saved to Google Sheets, returns HTTP 200 to Fillout, and enqueues a retry for ERPNext.

---

### User Story 4 - Booking Modality Separation & Payment Routing (Priority: P2)

As a prospective or returning patient booking online at `/book`,  
I want to choose between `كشف بالعيادة (In-Clinic)` and `متابعة أونلاين (Online Telehealth)`,  
And see appropriate local payment methods (InstaPay/Vodafone Cash in Egypt vs Stripe/PayPal internationally),  
So that my booking is confirmed with the right venue and payment flow.

**Why this priority**: Prevents patients from booking an in-clinic visit when they intended to receive remote coaching from abroad.

**Acceptance Scenarios**:
1. **Given** an Egyptian visitor selecting `متابعة أونلاين`, **When** proceeding to checkout, **Then** the system presents InstaPay handle and Vodafone Cash wallet details with receipt upload.
2. **Given** a Saudi or Global visitor selecting `متابعة أونلاين`, **When** proceeding to checkout, **Then** the system presents Stripe Card / Apple Pay / Mada checkout.

---

## 3. Requirements

### Functional Requirements

- **FR-001**: Add `'online_nutrition_program'` to `ServiceTypeEnum` in `src/modules/catalog/domain/catalog.types.ts`.
- **FR-002**: Add `custom_modality: z.enum(['In-Clinic', 'Telehealth']).default('In-Clinic')` to `BookAppointmentInputSchema` and ERPNext appointment adapter.
- **FR-003**: Implement `/admin/online-care` route with nested views:
  - `/admin/online-care/sessions`: Today's telehealth video call cockpit.
  - `/admin/online-care/assessments`: Queue of incoming Fillout assessments requiring clinical audit.
  - `/admin/online-care/plans`: Taskboard of meal plans due for generation or revision.
- **FR-004**: Exclude `custom_modality === 'Telehealth'` appointments from physical queue views (`LiveQueueBoard.tsx`, `/admin/queue`).
- **FR-005**: Create `/api/webhooks/assessments/route.ts` accepting Fillout webhook payloads, with HMAC/secret verification, patient resolution, ERPNext upsert, and Google Sheets dual-write.
- **FR-006**: Update seeders and catalog cache to include the 4 real Nutrishift tiers (`basic`, `comprehensive`, `intensive`, `vip`) with their atomic service quotas.

### Non-Functional Requirements

- **NFR-001 (Constitution Compliance)**: Zero silent fallbacks (`Fail Loud`). All errors in webhook ingestion or appointment booking must surface with complete context.
- **NFR-002 (Non-Destructive ERPNext)**: All ERPNext extensions must use standard custom fields (`custom_modality`, `custom_meeting_link`) or custom DocType `Patient Assessment`. Core DocTypes remain unmonkey-patched.
- **NFR-003 (Localization)**: Full Arabic (`المتابعات الأونلاين`, `الاستشارات المرئية`, `تدقيق الاستبيانات`) and English support via `src/copy/`.
- **NFR-004 (Quality Gate)**: `pnpm lint && pnpm type-check && pnpm test && pnpm build` must pass with zero errors.
