# Implementation Plan: Public Booking Share Link & Card for Reception Desk

**Branch**: `033-public-booking-share-card` | **Date**: 2026-11-06 | **Spec**: [spec.md](./spec.md)

**Input**: Feature specification from `/specs/033-public-booking-share-card/spec.md`

---

## Summary

Provide receptionists and clinic administrators with immediate access to the public booking link (`/book`) directly from the Appointments Desk (`/admin/appointments`). The feature introduces a dedicated `PublicBookingShareCard` component complete with an explanatory staff note, one-click clipboard copy with feedback, direct WhatsApp sharing with pre-formatted bilingual invitation text, and a preview link to the public booking wizard, strictly conforming to Constitution Principles II, V, and VII.

---

## Technical Context

**Language/Version**: TypeScript 5.x / Next.js 16 (App Router) / React 19  
**Primary Dependencies**: `@radix-ui/react-tooltip`, `lucide-react`, `tailwindcss`  
**Storage**: N/A (Client-side presentation & clipboard interaction)  
**Testing**: `vitest` / React Testing Library (`test/components/PublicBookingShareCard.test.tsx`)  
**Target Platform**: Modern desktop, tablet, and mobile web browsers  
**Project Type**: Web application component & copy configuration  
**Performance Goals**: Instant (<10ms) UI interaction, zero network overhead on copy  
**Constraints**: Zero hardcoded strings or URLs (Constitution Principle II)  
**Scale/Scope**: 1 new component, 2 config/copy updates, 1 reception view integration  

---

## Constitution Check

*GATE: Must pass before Phase 0 research. Re-checked after Phase 1 design.*

- [x] **I. Fail Loud**: Clipboard failure or invalid environment surfaces explicit alert/toast rather than failing silently.
- [x] **II. No Hardcoded Values**: All strings, button texts, WhatsApp message templates, and routes reside strictly in `src/copy/appointments.ts` and `src/config/appointments.ts`.
- [x] **III. Plan Before Act**: Implementation is fully planned and bounded across documented artifacts.
- [x] **IV. Non-Destructive External Integration**: No alterations to ERPNext or database schemas; purely additive UI.
- [x] **V. SOLID Architecture & View Separation**: UI isolated in `PublicBookingShareCard.tsx`; `AppointmentsDeskManager.tsx` only handles layout placement.
- [x] **VI. Strict Type Safety**: Full TypeScript typing, strict null checks, no `any`.
- [x] **VII. Test-Driven Verification**: Automated unit test verifies rendering, copy action, and WhatsApp URL generation.

---

## Project Structure

### Documentation (this feature)

```text
specs/033-public-booking-share-card/
├── plan.md              # Implementation plan
├── research.md          # Technical research & decisions
├── data-model.md        # Component state & schema models
├── quickstart.md        # Runnable verification guide
└── contracts/
    └── public-booking-share.contract.ts  # Component & copy interface contracts
```

### Source Code

```text
src/
├── config/
│   └── appointments.ts               # Add publicBooking route config
├── copy/
│   └── appointments.ts               # Add bilingual copy dictionary for share card
└── components/
    └── admin/
        ├── PublicBookingShareCard.tsx   # New isolated share card component
        └── AppointmentsDeskManager.tsx  # Integrate card into reception desk header

test/
└── components/
    └── PublicBookingShareCard.test.tsx # Unit tests for share card functionality
```

---

## Implementation Steps

### Step 1: Configuration & Copy Extension
1. Update `src/config/appointments.ts` to include `routes: { publicBooking: '/book' }`.
2. Update `src/copy/appointments.ts` in both `ar` and `en` to include `publicBookingShare` dictionary entries.

### Step 2: Component Creation
1. Create `src/components/admin/PublicBookingShareCard.tsx`:
   - Responsive card styling with subtle emerald/slate accents.
   - Informative note badge and body text.
   - 1-click clipboard copy button with 2-second timeout and check icon.
   - WhatsApp share button with encoded message.
   - Preview link button opening `/book` in `_blank`.
   - Collapsible toggle to optimize vertical space.

### Step 3: Desk Integration
1. Import and render `<PublicBookingShareCard />` in `src/components/admin/AppointmentsDeskManager.tsx` directly beneath the reception header.

### Step 4: Automated Testing & Verification
1. Create unit test `test/components/PublicBookingShareCard.test.tsx`.
2. Run full verification gate: `pnpm lint && pnpm type-check && pnpm test && pnpm build`.
