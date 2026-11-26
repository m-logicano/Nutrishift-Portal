# Implementation Plan: 073-centralized-form-validation

**Branch**: `073-centralized-form-validation` | **Date**: 2026-11-15 | **Spec**: [specs/073-centralized-form-validation/spec.md](spec.md)

**Input**: Feature specification from `/specs/073-centralized-form-validation/spec.md`

## Summary

Eliminate the raw JSON Zod error dump (`[ { "origin": "string", "code": "invalid_format", ... } ]`) and prevent form validation code duplication by establishing centralized form validation for the online booking flow (`/book`) and the server action boundary. This integrates `react-hook-form` + `@hookform/resolvers/zod` with the canonical `PublicBookingInputSchema`, implements inline Arabic field error indicators, and provides a centralized server-side Zod error formatter (`formatZodError`) to ensure zero technical JSON leaks to users.

## Technical Context

**Language/Version**: TypeScript 5.x, Node.js 20+  
**Primary Dependencies**: `react-hook-form` (7.91.0), `@hookform/resolvers/zod` (6.0.1), `zod` (4.6.7), `lucide-react`  
**Storage**: ERPNext Healthcare MariaDB (read/write patient and appointment), Redis (slot locks)  
**Testing**: Vitest (`pnpm test`)  
**Target Platform**: Next.js 16 (App Router), React 19 Client & Server Components  
**Project Type**: Full-stack web application (Healthcare Portal)  
**Performance Goals**: Instant client-side validation (<10ms), server action response <500ms  
**Constraints**: Zero raw JSON leak, full RTL Arabic support, strict type safety (`strict: true`, no `any`)  
**Scale/Scope**: 1 server action (`src/actions/public-booking.ts`), 1 client view (`src/views/portal/PortalBookingView.tsx`), 1 new utility (`src/lib/validation/zod-error.ts`), test suites  

## Constitution Check

*GATE: Must pass before Phase 0 research. Re-check after Phase 1 design.*

| Principle | Status | Evaluation |
|---|---|---|
| **I. Fail Loud** | **PASS** | Errors are not swallowed or suppressed. Invalid inputs immediately trigger explicit Arabic field errors on the client and formatted errors on the server. |
| **II. No Hardcoded Values** | **PASS** | Error strings are derived from canonical schema definitions (`PublicBookingInputSchema`) and `src/copy/appointments.ts`. |
| **III. Plan Before Act** | **PASS** | Complete implementation plan, spec, research, and quickstart artifacts created before editing code. |
| **IV. Non-Destructive External Integration** | **PASS** | No changes to ERPNext core DocTypes or vendor enums. Only client form UX and server validation sanitization. |
| **V. SOLID Architecture** | **PASS** | Single Responsibility: Error formatting extracted to `src/lib/validation/zod-error.ts`; Form state managed via `react-hook-form`. |
| **VI. Strict Type Safety** | **PASS** | Strict TypeScript with typed schemas (`z.infer<typeof PublicBookingInputSchema>`), zero `any`. |
| **VII. Test-Driven Verification** | **PASS** | Unit tests cover `formatZodError`, schema validation, and server action error rejection. Full verification gate will be run. |

## Project Structure

### Documentation (this feature)

```text
specs/073-centralized-form-validation/
├── plan.md              # This file
├── research.md          # Technical research & decisions
├── data-model.md        # Canonical schema & action result types
├── quickstart.md        # Run & test validation scenarios
├── contracts/
│   └── booking-form.contract.ts
└── checklists/
    └── requirements.md
```

### Source Code

```text
src/
├── actions/
│   └── public-booking.ts                  # Server action: use formatZodError & safeParse
├── lib/
│   └── validation/
│       └── zod-error.ts                   # Centralized formatZodError utility
├── modules/
│   └── appointments/
│       └── domain/
│           └── public-booking.validator.ts # Canonical Zod schema
└── views/
    └── portal/
        └── PortalBookingView.tsx          # Wire react-hook-form + zodResolver
test/
├── lib/
│   └── validation/
│       └── zod-error.test.ts              # Unit tests for formatZodError
└── modules/
    └── appointments/
        └── public-booking.test.ts         # Tests for schema & action formatting
```

## Structure Decision

Follows the project's standard architecture:
- Reusable validation utilities placed in `src/lib/validation/`.
- Domain validation schemas co-located in `src/modules/appointments/domain/`.
- Page views in `src/views/portal/`.
- Server actions in `src/actions/`.

## Complexity Tracking

*No constitutional violations. Clean adherence to `.agents/rules/code-patterns.md § Form Pattern`.*
