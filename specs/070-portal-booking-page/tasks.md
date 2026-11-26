# Tasks: 070-portal-booking-page

**Input**: Design documents from `specs/070-portal-booking-page/`  
**Prerequisites**: `spec.md`, `plan.md`, `research.md`, `data-model.md`, `contracts/`, `quickstart.md`

## Format: `[ID] [P?] [Story] Description`
- **[P]**: Can run in parallel
- **[Story]**: Mapped user story from `spec.md`

---

## Phase 1: Setup & Foundation

- [X] T001 [P] [US1] Verify contracts and Zod schemas in `specs/070-portal-booking-page/contracts/portal-booking.contract.ts` and add any necessary export bindings.
- [X] T002 [P] [US1] Enrich localized copy dictionary in `src/copy/appointments.ts` with portal booking hero titles, badges, pre-fill indicators, and confirmation copy in Arabic and English.

---

## Phase 2: User Story 1 - Public Guest Appointment Booking in Portal Shell (Priority: P1) 🎯 MVP

**Goal**: Deliver a premier, fully-branded portal booking page at `/book` with Header, Footer, warm sand background, and high-fidelity 4-step wizard.

- [X] T003 [US1] Implement `src/views/portal/PortalBookingView.tsx` with portal design tokens (`#1C3B2B`, `#C59B48`, `#F9F8F6`, `#059669`), Alexandria/Cairo typography, responsive step indicator, doctor cards, service cards, date & slot picker via `ReceptionSlotGrid`, patient intake form, and confirmation voucher with WhatsApp & Assessment CTAs.
- [X] T004 [US1] Refactor `src/app/book/page.tsx` into a Server Component wrapped inside the portal shell (`home-template gh-viewport min-h-screen flex flex-col justify-between`), integrating `Header` and `Footer`.

---

## Phase 3: User Story 2 - Authenticated Patient Context & Profile Pre-fill (Priority: P1)

**Goal**: Seamlessly detect active portal session and pre-fill patient intake in Step 4.

- [X] T005 [US2] Pass `sessionUser` and patient profile details from `src/app/book/page.tsx` to `PortalBookingView.tsx`, auto-populating patient name, phone, and email in Step 4 with a verified patient badge and a toggle for "حجز لشخص آخر" (booking for a family member).

---

## Phase 4: User Story 3 - URL Parameter Deep Linking (Priority: P2)

**Goal**: Allow incoming links (`?doctor=...&service=...&date=...`) to pre-select options and auto-advance the wizard.

- [X] T006 [US3] Parse and validate query parameters in `src/app/book/page.tsx`, passing validated initials into `PortalBookingView.tsx` to pre-select doctor/service and advance directly to step 3.

---

## Phase 5: User Story 4 - Seamless Portal Navigation & Mobile Dock Compatibility (Priority: P3)

**Goal**: Guarantee flawless header/footer navigation between `/book` and portal tabs (`/#tab-hub`, etc.) and responsive mobile dock rendering.

- [X] T007 [US4] Update navigation handlers in `src/components/layout/Header.tsx` and `src/components/layout/Footer.tsx` so clicking tabs from standalone pages routes to `/#tab-[id]` smoothly.

---

## Phase 6: Polish, Test Suite & Verification Gate

**Goal**: Full test coverage, clean code adherence, and verification gate passing.

- [X] T008 [P] Implement unit tests in `src/views/portal/__tests__/PortalBookingView.test.tsx` verifying step transitions, validation, and session pre-fill.
- [X] T009 Run full verification gate: `pnpm lint && pnpm type-check && pnpm test && pnpm build`.
