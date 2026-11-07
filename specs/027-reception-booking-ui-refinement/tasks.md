# Tasks: Reception Desk & Quick Booking UI Refinement

**Feature Branch**: `027-reception-booking-ui-refinement`  
**Input**: [specs/027-reception-booking-ui-refinement/plan.md](specs/027-reception-booking-ui-refinement/plan.md)  
**Status**: Completed  

---

## Phase 1: Setup & Localization Copy

- [X] **T001**: Add Arabic copy keys for Add-ons accordion, search bar, empty state, and percentage presets in `src/copy/appointments.ts`.

---

## Phase 2: Tests First (TDD)

- [X] **T002**: Create unit tests in `test/components/admin/financial-payment-presets.test.ts` testing 100%, 75%, 50%, 25%, and 0% calculation boundaries and rounding.

---

## Phase 3: Core Implementation

- [X] **T003**: Remove redundant desk subtitle `"متابعة حضور ومواعيد النهاردة، والبحث، وحجز المواعيد الفورية لفرع NutriShift Main Clinic"` from `src/components/admin/AppointmentsDeskManager.tsx` and adjust title vertical alignment.
- [X] **T004**: Remove redundant booking card subtitle `"تسجيل حضور فوري أو كشوفات أولى أو استشارات لفرع NutriShift Main Clinic"` from `src/components/admin/QuickBookingForm.tsx` and balance title row padding.
- [X] **T005**: Refactor Multi-Service Add-ons in `src/components/admin/QuickBookingForm.tsx` into a collapsible accordion (default closed) with prominent header, counter badges, duration/cost preview, and a 2-column layout (Column 1: search + category filters + catalog items; Column 2: selected add-ons list + remove buttons + summary).
- [X] **T006**: Update `src/components/admin/FinancialPaymentControl.tsx` to add 25% and 75% presets, and arrange the 5 preset buttons horizontally in the same row before/with the stepper amount input.

---

## Phase 4: Visual Review & Verification

- [X] **T007**: Review title spacing, step header padding, and layout in the browser using Chrome DevTools MCP. Capture screenshot for verification.
- [X] **T008**: Run verification gate (`pnpm type-check && pnpm test`).

---

## Phase 5: Primary Service Catalog 2-Row Clamping & Pagination

- [X] **T009**: Implement pure pagination and clamping domain helper `paginateCatalogServices` with unit tests in `test/modules/appointments/service-catalog-pagination.test.ts`.
- [X] **T010**: Centralize Arabic and English copy keys for pagination (`pageIndicator`, `prevPage`, `nextPage`, `showMore`, `showLess`) in `src/copy/appointments.ts`.
- [X] **T011**: Clamp primary service catalog in `src/components/admin/QuickBookingForm.tsx` to 2 rows by default (6 items), add centered arrow expand/collapse button, and add pagination controls when filtered services exceed 12 items.
- [X] **T012**: Verify behavior in live browser (expand/collapse toggle, page switching, category filter resets) and confirm verification gate passing (`pnpm type-check && pnpm test`).
