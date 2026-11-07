# Tasks: Public Booking Share Link & Card for Reception Desk

**Input**: Design documents from `/specs/033-public-booking-share-card/`  
**Prerequisites**: plan.md, spec.md, research.md, data-model.md, contracts/

## Phase 1: Setup & Route Configuration

**Purpose**: Centralize public booking route paths without magic strings

- [X] T001 [P] Configure `routes.publicBooking: '/book'` in `src/config/appointments.ts`

---

## Phase 2: Foundational Copy & Dictionaries (Blocking Prerequisites)

**Purpose**: Register bilingual copy dictionaries (Arabic and English) per Constitution Principle II

- [X] T002 Add `publicBookingShare` dictionary entries in Arabic (`ar`) in `src/copy/appointments.ts`
- [X] T003 Add `publicBookingShare` dictionary entries in English (`en`) in `src/copy/appointments.ts`

**Checkpoint**: Configuration and Copy dictionaries complete.

---

## Phase 3: User Story 1 - One-Click Link Copy with Clear Guidance for Staff (Priority: P1) 🎯 MVP

**Goal**: Staff can view the public booking link with an informative note and copy it with 1 click and 2-second visual feedback.

- [X] T004 [US1] Create unit test suite `test/components/PublicBookingShareCard.test.tsx` verifying card rendering and clipboard copy interaction
- [X] T005 [US1] Implement `src/components/admin/PublicBookingShareCard.tsx` with staff note, active URL display, and 1-click clipboard copy button with feedback (`Copied ✓` / `تم النسخ ✓`)

**Checkpoint**: User Story 1 functional and independently testable via unit tests.

---

## Phase 4: User Story 2 - Instant WhatsApp Sharing for Direct Patient Dispatch (Priority: P2)

**Goal**: Staff can click "Share via WhatsApp" to open WhatsApp with a pre-filled invitation template containing the booking URL.

- [X] T006 [US2] Extend `PublicBookingShareCard.tsx` with a direct WhatsApp share button generating `https://wa.me/?text=...` using the localized template
- [X] T007 [US2] Update test suite in `test/components/PublicBookingShareCard.test.tsx` to verify WhatsApp intent URL generation

**Checkpoint**: User Story 2 functional and independently testable.

---

## Phase 5: User Story 3 - Visual Preview & Responsive Collapsible Layout (Priority: P3)

**Goal**: Staff can preview the public booking page in a new tab, collapse the card to save vertical space, and access it directly in the Appointments Desk.

- [X] T008 [US3] Add "Open Booking Page" button with secure attributes (`rel="noopener noreferrer" target="_blank"`) and collapsible minimize/expand toggle in `PublicBookingShareCard.tsx`
- [X] T009 [US3] Integrate `<PublicBookingShareCard />` into `src/components/admin/AppointmentsDeskManager.tsx` beneath the executive reception header
- [X] T010 [US3] Verify responsive layout across mobile, tablet, and desktop viewports

---

## Phase 6: Polish & Quality Gate Verification

**Purpose**: Verify compliance with project constitution and verify zero build/test/type-check failures

- [X] T011 Run full test suite `pnpm test`
- [X] T012 Run full verification gate: `pnpm lint && pnpm type-check && pnpm test && pnpm build`
- [X] T013 Update `quickstart.md` with execution verification results
