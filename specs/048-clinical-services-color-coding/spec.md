# Feature Specification: 048-clinical-services-color-coding

**Feature Branch**: `048-clinical-services-color-coding`  
**Created**: 2026-11-11  
**Status**: Ready for Planning  
**Input**: User request:
> "نوع الخدمة ,, new_visit  
> isnt there desiply name loclaised of service an dfpacvges and so ?  
> 2- wanbt to create csericvea - كشف تغذية - متابعة تغذية اولى - متابعة تغذية ثانية  
> 3 - want to plan centalized color ocdign for servign and package for dispaly so when displayed in table view of appoitmnent and so it has speciic stylign"

---

## Background & Problem Statement

Currently in the Nutrishift Reception Desk, Appointment Directory, Calendar View, and Queue Cards:
1. **Raw Technical Item Codes in UI**: When an appointment is fetched or created, `billing_item` stores the raw ERPNext item code (e.g., `new_visit`, `1st_revisit`, `2nd_revisit`, or package codes like `prod_VGuLP2wWqCwfU4`). The UI renders this directly (`appt.billingItem || appt.appointmentType || 'كشف عيادة'`), resulting in raw internal technical identifiers such as `new_visit` appearing to receptionists, doctors, and staff instead of human-friendly, localized Arabic/English service names.
2. **Missing Canonical Nutrition Services**: Clinical nutrition practices require distinct clinical stages:
   - **كشف تغذية** (Nutrition Initial Consultation / Examination)
   - **متابعة تغذية أولى** (Nutrition Follow-up 1 / First Revisit)
   - **متابعة تغذية ثانية** (Nutrition Follow-up 2 / Second Revisit)  
   The system needs these three canonical services fully defined in the catalog, localized in Arabic and English, wired into doctor customization, and seeded into the ERPNext service item catalog.
3. **Lack of Centralized Visual Styling (Color Coding)**: Receptionists and clinicians scan high-volume appointment tables, calendars, and queues where all appointments look visually uniform. There is no centralized color-coding or badge registry distinguishing consultations from follow-ups, diagnostic scans (InBody), or comprehensive packages.

---

## User Scenarios & Acceptance Criteria

### User Story 1 - Localized Service & Package Display Resolution (Priority: P1)

As a receptionist or clinic administrator viewing appointments in the Appointment Directory (`AppointmentsDirectory.tsx`),  
I want raw codes like `new_visit` or `prod_...` to be automatically resolved to localized, human-friendly names (e.g., "كشف تغذية" in Arabic, "Nutrition Consultation" in English),  
So that reception staff see clean, professional medical terminology rather than database item codes.

**Why this priority**: Directly solves the user's primary observation where raw database codes (`new_visit`) bleed into the UI.

**Independent Test**:  
Render an appointment item with `billingItem: "new_visit"`. Verify that the rendered label is "كشف تغذية" (Arabic) or "Nutrition Consultation" (English), and never the raw string "new_visit".

**Acceptance Scenarios**:
1. **Given** an appointment has `billingItem: "new_visit"`, **When** rendered in Arabic locale, **Then** it displays "كشف تغذية".
2. **Given** an appointment has `billingItem: "new_visit"`, **When** rendered in English locale, **Then** it displays "Nutrition Consultation".
3. **Given** an appointment has `billingItem: "1st_revisit"`, **When** rendered in Arabic locale, **Then** it displays "متابعة تغذية أولى".
4. **Given** an appointment has `billingItem: "2nd_revisit"`, **When** rendered in Arabic locale, **Then** it displays "متابعة تغذية ثانية".
5. **Given** an appointment references a composite or online package (e.g. `prod_VGuLP2wWqCwfU4` or `pkg-basic`), **When** displayed, **Then** it resolves to the localized package title (e.g. "باقة VIP للمتابعة الشاملة").
6. **Given** an appointment has an unrecognized or custom item code, **When** rendered, **Then** it formats cleanly (replacing underscores/dashes and capitalizing) rather than exposing raw snake_case, while logging a diagnostic warning in development.

---

### User Story 2 - Centralized Color Coding & Badge Presentation (Priority: P1)

As a receptionist or clinic staff member scanning appointment tables, calendars, and patient queue cards,  
I want each service and package type to have a consistent, distinctive visual badge with semantic color coding,  
So that I can instantly distinguish consultations, first follow-ups, second follow-ups, InBody scans, and package sessions at a glance.

**Why this priority**: Dramatically improves reception ergonomics, reduces operational cognitive load, and visually organizes daily clinic workflows.

**Independent Test**:  
Pass different service codes (`new_visit`, `1st_revisit`, `2nd_revisit`, `inbody_scan`, package IDs) into `<ServicePresentationBadge />`. Verify distinct CSS classes, borders, backgrounds, and indicator colors for each category.

**Acceptance Scenarios**:
1. **Given** an appointment for `new_visit` (كشف تغذية), **When** rendered in the table view, **Then** it displays an Emerald badge (`bg-emerald-50 text-emerald-800 border-emerald-300 dark:bg-emerald-950/40 dark:text-emerald-300`).
2. **Given** an appointment for `1st_revisit` (متابعة تغذية أولى), **When** rendered, **Then** it displays a Sky/Teal badge (`bg-sky-50 text-sky-800 border-sky-300 dark:bg-sky-950/40 dark:text-sky-300`).
3. **Given** an appointment for `2nd_revisit` (متابعة تغذية ثانية), **When** rendered, **Then** it displays an Indigo/Violet badge (`bg-indigo-50 text-indigo-800 border-indigo-300 dark:bg-indigo-950/40 dark:text-indigo-300`).
4. **Given** an appointment for `inbody_scan` (فحص إنبودي), **When** rendered, **Then** it displays a Teal/Cyan diagnostic badge (`bg-teal-50 text-teal-800 border-teal-300`).
5. **Given** an appointment for a package session (`package_session` / `prod_...`), **When** rendered, **Then** it displays a Purple/Violet badge (`bg-purple-50 text-purple-800 border-purple-300`) with a package indicator icon.
6. **Given** the user switches between Arabic and English or light and dark mode, **When** badges are shown, **Then** text aligns correctly and colors adhere to accessible contrast guidelines (WCAG AA).

---

### User Story 3 - Definition of 3 Canonical Clinical Nutrition Services (Priority: P2)

As a clinical manager configuring doctor service offerings and clinic pricing,  
I want the catalog and seeders to formally define:
- `كشف تغذية` (Nutrition Consultation) [default: 30 min, 200 EGP]
- `متابعة تغذية أولى` (Nutrition Follow-up 1) [default: 20 min, 100 EGP]
- `متابعة تغذية ثانية` (Nutrition Follow-up 2) [default: 20 min, 100 EGP]  
So that doctor onboarding, booking duration calculations, and service customization treat them as first-class clinical entities.

**Why this priority**: Aligns the ERPNext and portal catalog with the clinic's actual business workflow and fee structure.

**Independent Test**:  
Verify `getCatalogItems()` returns the 3 services with their localized titles, standard durations, and correct `service_type` (`consultation` vs `follow_up`).

**Acceptance Scenarios**:
1. **Given** the service catalog is queried, **When** items are fetched, **Then** `new_visit` is titled "كشف تغذية", `1st_revisit` is titled "متابعة تغذية أولى", and `2nd_revisit` is titled "متابعة تغذية ثانية".
2. **Given** doctor customization resolver is executed, **When** selecting allowed services for a doctor, **Then** these three services are displayed with their Arabic clinical names and default durations.
3. **Given** the seeder CSV `02_service_items.csv` and onboarding templates, **When** inspected or executed, **Then** item names reflect "كشف تغذية", "متابعة تغذية أولى", and "متابعة تغذية ثانية".

---

### User Story 4 - Multi-View Visual Integration (Directory, Calendar, Queue) (Priority: P2)

As a receptionist or doctor using the Nutrishift Portal,  
I want the centralized service badges and localized names to appear across all views:
- Appointments Directory Table (`AppointmentsDirectory.tsx`)
- Appointments Calendar Event Popovers & Day View (`AppointmentsCalendarView.tsx`)
- Queue Patient Cards (`QueuePatientCard.tsx`, `QueueRowStripCard.tsx`, `QueueSplitTicketCard.tsx`)
- Fee Collection Modal (`FinancialPaymentControl.tsx`)  
So that there is visual continuity and unified UX across the entire portal.

**Why this priority**: Eliminates disparate presentation hacks and ensures 100% UI consistency.

**Independent Test**:  
Visit directory, calendar, and queue views; verify all render the same `<ServicePresentationBadge />` or use the centralized presentation utility.

---

## Non-Functional Requirements

- **Type Safety**: Strictly typed presentation tokens using Zod and TypeScript interfaces.
- **Fail Loud & Fallbacks**: If an unrecognized service code arrives, it must render safely with a clean fallback while logging a developer warning in development.
- **No Hardcoded Values**: All color schemes, badge classes, and localized copy must reside in `src/config/service-presentation.config.ts` and `src/copy/services.ts`.
- **Zero Regression**: Existing booking actions, slot hold logic, and doctor schedule validations must remain unaffected.
