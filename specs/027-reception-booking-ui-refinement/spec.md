# Feature Specification: Reception Desk & Quick Booking UI Refinements

**Feature Directory**: `specs/027-reception-booking-ui-refinement`  
**Created**: 2026-11-06  
**Status**: Ready for Planning  
**Target Views**:  
- `src/components/admin/AppointmentsDeskManager.tsx`
- `src/components/admin/QuickBookingForm.tsx`
- `src/components/admin/FinancialPaymentControl.tsx`

---

## 1. Executive Summary & Problem Statement

The clinical reception desk (`/admin/appointments`) and its embedded booking workflow (`QuickBookingForm`) are used continuously by receptionists and clinic coordinators to handle patient walk-ins, phone bookings, and immediate payments. Recent operator feedback identified four usability bottlenecks and redundant visual clutter:

1. **Redundant Header Clutter**:
   - The desk view contains a redundant multi-line description: `"متابعة حضور ومواعيد النهاردة، والبحث، وحجز المواعيد الفورية لفرع NutriShift Main Clinic"` beneath the main title `"المواعيد و الحجوزات"`.
   - The booking form card contains a redundant subtitle: `"تسجيل حضور فوري أو كشوفات أولى أو استشارات لفرع NutriShift Main Clinic"`.
   - Both descriptions take up vertical real estate on small and standard laptop screens without adding operational value.

2. **Add-ons Visual Clutter & Flat Dump**:
   - The multi-service add-ons section in `QuickBookingForm` was placed as a flat list of 14+ tag buttons dumped directly underneath Step 2.
   - This forced unnecessary scrolling, had no search mechanism, had no category filtering, and lacked a dedicated area to inspect or manage already-selected add-ons.
   - The operator needs this section to be an **accordion with a prominent header, default closed**, expanding into a **2-column layout** (1/3 for search/filter and catalog selection card/menu, and 2/3 for selected items list with removal controls and duration/fee summary).

3. **Incomplete Payment Quick Presets & Misaligned Stepper**:
   - In `FinancialPaymentControl`, receptionists frequently collect fractional payments (such as 25% booking deposits or 75% installment balances). The existing presets only supported 100% (`كامل المبلغ`), 50% (`النصف`), and 0 (`تصفير`).
   - The preset buttons were placed below the stepper amount input on a separate row rather than being integrated smoothly in the same row before/with the amount field.

4. **Title Spacing & Visual Hierarchy Audit**:
   - Spacing and padding around titles, step indicator badges, and section dividers need visual calibration and live screenshot verification to guarantee an executive, clean clinical presentation.

---

## 2. User Scenarios & Acceptance Criteria

### User Story 1 - Header & Subtitle De-cluttering (Priority: P1)
**As a** clinic receptionist,  
**I want** clean and concise page and card headers without redundant descriptive sentences,  
**So that** more clinical content is visible above the fold without unnecessary scrolling.

- **Acceptance Scenarios**:
  1. **Given** the Appointments Desk (`AppointmentsDeskManager`),  
     **When** rendered,  
     **Then** the subtitle string `"متابعة حضور ومواعيد النهاردة..."` is removed, and the header displays only the title icon, title heading `"المواعيد و الحجوزات"`, branch badge/pill, and view switcher cleanly aligned.
  2. **Given** the Quick Booking Form (`QuickBookingForm`),  
     **When** rendered,  
     **Then** the subtitle string `"تسجيل حضور فوري أو كشوفات أولى..."` is removed, and the card header displays the icon, title `"حجز موعد جديد في العيادة"`, and total duration badge cleanly aligned.

---

### User Story 2 - Accordion & 2-Column Layout for Multi-Service Add-ons (Priority: P1)
**As a** receptionist booking an appointment,  
**I want** add-on services tucked into a collapsed accordion by default, and when opened, structured into search/catalog and selected items columns,  
**So that** standard appointments stay fast and compact while complex multi-service visits are effortless to search and review.

- **Acceptance Scenarios**:
  1. **Given** `QuickBookingForm` Step 2 (Practitioner & Services),  
     **When** the form loads,  
     **Then** the Add-ons section is collapsed by default. The prominent header displays:
     - Clear title: `"إضافة خدمات إضافية أو مساعدة (Add-ons)"`
     - Status indicator / badge: showing count of selected add-ons if any (e.g., `(2 مختارة)` or `(لا يوجد)`)
     - Chevron toggle button indicating expand/collapse state.
  2. **Given** the Add-ons accordion is expanded,  
     **When** the user views the content,  
     **Then** it renders a 2-column layout:
     - **Column 1 (approx 1/3 width)**:
       - Top search input with placeholder `"بحث في الخدمات الإضافية..."`.
       - Category filter tabs or dropdown (All, Consultations, Follow-ups, Packages, Other).
       - Scrollable list / card of available add-ons with click-to-select checkboxes or badges.
     - **Column 2 (approx 2/3 width)**:
       - Dedicated card displaying all currently selected add-ons with their duration, standard price, and a quick remove button (`✕`).
       - If empty, displays an informative placeholder: `"لم يتم تحديد خدمات إضافية بعد"`.
       - Shows aggregated duration (+X دقيقة) and cost impact (+Y ج.م).

---

### User Story 3 - Financial Payment Quick Presets & Row Alignment (Priority: P1)
**As a** clinic cashier or receptionist collecting fees,  
**I want** quick preset buttons for 100%, 75%, 50%, 25%, and 0% positioned in the same row before/with the amount stepper input,  
**So that** I can apply standard clinic deposit percentages in one click without manual keyboard entry.

- **Acceptance Scenarios**:
  1. **Given** `FinancialPaymentControl`,  
     **When** viewing the payment amount collection section,  
     **Then** five quick presets are provided:
     - `كامل المبلغ (100%)`: sets amount to `netAmount`
     - `75%`: sets amount to `Math.round(netAmount * 0.75)`
     - `النصف (50%)`: sets amount to `Math.round(netAmount * 0.5)`
     - `25%`: sets amount to `Math.round(netAmount * 0.25)`
     - `تصفير (0 ج.م)`: sets amount to `0`
  2. **Given** the preset buttons and the amount stepper input,  
     **When** rendered on standard viewports,  
     **Then** they are arranged horizontally in the same row before the amount input (RTL aligned) or integrated cleanly without vertical disjointedness.

---

### User Story 4 - Spacing, Padding & Visual Review (Priority: P2)
**As a** clinic design reviewer,  
**I want** consistent vertical rhythm, balanced title padding, and verified screenshot evidence,  
**So that** the clinical UI maintains high visual polish across all viewports.

- **Acceptance Scenarios**:
  1. All title rows (`CardTitle`, `h1`, step headers) have balanced padding (`py-2`, `pb-3`) without orphaned borders or excessive empty spacing.
  2. Live screenshot captures confirm visual elegance, correct RTL layout, and zero truncation.
