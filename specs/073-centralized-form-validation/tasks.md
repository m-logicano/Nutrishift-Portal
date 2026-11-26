# Tasks: Centralized Form Validation & Error Sanitization

**Input**: Design documents from `/specs/073-centralized-form-validation/` (`spec.md`, `plan.md`, `research.md`, `data-model.md`, `contracts/`, `quickstart.md`)  
**Prerequisites**: `plan.md` (required), `spec.md` (required), `research.md`, `data-model.md`, `contracts/`  
**Tests**: Unit tests included per Constitution Principle VII (Test-Driven Verification).  
**Organization**: Tasks are grouped by phase and user story to enable independent implementation, testing, and delivery.

---

## Phase 1: Setup & Foundational Utilities

**Purpose**: Create the centralized Zod error formatting helper and test harness.

- [X] T001 Create `src/lib/validation/zod-error.ts` providing `formatZodError(error: unknown): string` and `extractZodFieldErrors(error: unknown): Record<string, string>`
- [X] T002 Add unit tests for `formatZodError` and `extractZodFieldErrors` in `test/lib/validation/zod-error.test.ts`

---

## Phase 2: User Story 2 - Sanitized Server Action Validation

**Purpose**: Ensure `publicBookAppointmentAction` never leaks raw JSON debug strings.

- [X] T003 [US2] Update `publicBookAppointmentAction` in `src/actions/public-booking.ts` to use `PublicBookingInputSchema.safeParse()` and format validation errors using `formatZodError`
- [X] T004 [US2] Add unit test in `test/modules/appointments/public-booking.test.ts` asserting that invalid phone input (e.g. `01312345678`) yields user-friendly Arabic text and contains zero raw JSON (`[{`, `"origin"`, `"pattern"`)

---

## Phase 3: User Story 1 - Centralized Form Validation in UI (`/book`)

**Purpose**: Implement `react-hook-form` + `zodResolver(PublicBookingInputSchema)` with inline Arabic feedback.

- [X] T005 [US1] Refactor Step 4 in `src/views/portal/PortalBookingView.tsx` to use `useForm` + `zodResolver(PublicBookingInputSchema)`
- [X] T006 [US1] Add inline field error messages and red border highlights for `phone`, `patientName`, and `email`
- [X] T007 [US1] Update `handleToggleBookingForOther` to synchronize cleanly with `form.reset()` and handle pre-filled patient profile data

---

## Phase 4: Polish & Verification Gate

**Purpose**: Verify quickstart scenarios and pass the full quality gate.

- [X] T008 Run test suite and type check: `pnpm type-check && pnpm test test/lib/validation/zod-error.test.ts test/modules/appointments/public-booking.test.ts`
- [X] T009 Run full verification gate: `pnpm lint && pnpm type-check && pnpm test`
