# Tasks: Fail-Loud Doctor Pricing, Duration Parity & Fallback Elimination

**Spec**: [spec.md](./spec.md)  
**Plan**: [plan.md](./plan.md)  
**Status**: Completed

---

## Phase 1: Setup & Prerequisite Verification

- [x] **T001**: Verify and clean test environment, ensure no unpermitted field queries exist in `appointment-desk.ts`.

---

## Phase 2: Core Implementation

- [x] **T002**: Sanitize ERPNext query in `src/modules/admin/appointment-desk.ts`: remove `custom_modality` and `custom_meeting_link` from query fields; eliminate silent fallback query dropping financial fields, and fail loud with error logging if query fails.
- [x] **T003**: Fix `paid_amount` double-counting in `src/modules/appointments/application/book-appointment.action.ts`: initialize `paid_amount: 0` for new bookings unless pre-paid online.
- [x] **T004**: Fix Unicode and Arabic practitioner key normalization in `src/modules/catalog/domain/practitioner-customization-resolver.ts`: preserve Arabic letters (`\p{L}`) so Arabic practitioner names like `د. محمود مصطفى` resolve doctor overrides accurately.
- [x] **T005**: Eliminate hardcoded `?? 500` fallbacks across:
  - `src/components/admin/AppointmentsDirectory.tsx`
  - `src/components/admin/PatientQuickCardModal.tsx`
  - `src/components/admin/QuickBookingForm.tsx`
  - `src/actions/admin.ts`
  Resolve gross fee from effective doctor overrides or base catalog rate, failing loud if unmapped.
- [x] **T006**: Ensure appointment duration displays the effective doctor customized duration (15 min) in `src/modules/admin/appointment-desk.ts` even if upstream ERPNext resets duration via `fetch_from`.

---

## Phase 3: Testing & Verification

- [x] **T007**: Add unit tests for Arabic practitioner key normalization and doctor customization resolution in `test/practitioner-customization-resolver.test.ts`.
- [x] **T008**: Run full verification gate: `pnpm lint && pnpm type-check && pnpm test && pnpm build`.

