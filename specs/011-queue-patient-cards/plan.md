# Implementation Plan: Modern Elegant Patient Queue Cards

**Branch**: `011-queue-patient-cards` | **Date**: 2026-11-04 | **Spec**: [specs/011-queue-patient-cards/spec.md](specs/011-queue-patient-cards/spec.md)

**Input**: Feature specification from `/specs/011-queue-patient-cards/spec.md` — Modern elegant patient/client cards in `http://localhost:3001/admin/queue` displaying complete queue telemetry including waiting time, delay, original slot, updated slot, slot after delay, payment settlement, and tactile actions.

---

## Summary

This feature re-architects and modernizes the patient cards rendered on the live queue board (`http://localhost:3001/admin/queue`).
1. **Timing & Delay Intelligence**: Implement a pure domain calculator `queue-card-timing.ts` that dynamically computes:
   - Original Slot (`11:00 ص`)
   - Schedule Delay in minutes and classification (`في الموعد` / `+15 د تأخير`)
   - Updated / Projected Slot after delays (`11:15 ص`)
   - Physical Elapsed Waiting Time in clinic (`انتظار: 25 دقيقة`)
   - Estimated Remaining Wait (`~10 دقائق متبقية` or `جاهز للدخول`)
   - Active Consultation Timer for in-exam patients.
2. **Visual & Structural Design**: Extract the inline `QueueCard` from the 65KB `LiveQueueBoard.tsx` into a modular, testable `QueuePatientCard.tsx` and `QueueTimingStrip.tsx` with high-end medical SaaS styling (Tailwind CSS 4, subtle gradients, high-contrast badges, glowing Up Next amber accents, emerald consultation theme, tactile action buttons).
3. **Operational Context**: Display financial status (`مسدد بالكامل` / `غير مسدد`), appointment service type, assigned doctor chip, and instant confirmation toggles.

---

## Technical Context

**Language/Version**: TypeScript 5.x (`strict: true` — non-negotiable)  
**Primary Dependencies**: Next.js 16 (App Router), Tailwind CSS 4, Lucide React (icons), Zod  
**Storage**: ERPNext REST API (data source for appointments), Redis cache for real-time reads  
**Testing**: Vitest (`pnpm test`) for pure domain timing calculations and component unit behavior  
**Target Platform**: Responsive Web (Desktop, Tablet, Reception Desk Displays)  
**Project Type**: Healthcare/Clinical SaaS Web Application  
**Performance Goals**: <5ms pure in-memory calculation per card; zero layout shift; instantaneous optimistic UI transitions  
**Constraints**:
- Africa/Cairo timezone (`CLINIC_TIMEZONE`) for all time computations.
- Localized 12-hour format with Arabic periods (`ص` / `م`) and Latin numerals via `@/lib/formatters/time`.
- Zero silent fallbacks (Rule §1: Fail Loud).
- Maintain existing ERPNext dual-field status semantics (`status` + `custom_clinical_status`).  
**Scale/Scope**: ~100–300 appointments per clinic day across multiple practitioners.

---

## Constitution Check

*GATE: Must pass before Phase 0 research. Re-check after Phase 1 design.*

| Principle / Rule | Requirement | Status | Evidence |
|---|---|---|---|
| **Rule §1: Fail Loud** | Errors must surface visibly; no silent rollbacks | **PASS** | Any transition failure raises visible toast notification with exact message. |
| **Rule §2: No Hardcoded Values** | Strings and thresholds in config / copy | **PASS** | Arabic labels and format strings centralized with clean copy helpers. |
| **Rule §4: No Breaking Changes** | Backward compatible API and data structures | **PASS** | `QueuePatientCard` consumes existing `TodayAppointmentItem` without breaking external callers. |
| **Rule §5: SOLID Principles** | Single Responsibility, pure domain logic isolated from UI | **PASS** | Timing calculation isolated in `queue-card-timing.ts`; card presentation in `QueuePatientCard.tsx`. |
| **Rule §6: Clean Code** | `strict: true`, functions <= 20 lines, no `any` | **PASS** | Strict TypeScript schemas and focused modular sub-components. |
| **Rule §8: Components vs Views** | Reusable UI widgets in `components/`, no page views | **PASS** | `QueuePatientCard` placed in `src/components/admin/queue/` as a pure widget. |

---

## Project Structure

### Documentation (this feature)

```text
specs/011-queue-patient-cards/
├── spec.md              # Feature specification & user stories
├── plan.md              # This file (/speckit-plan output)
├── research.md          # Phase 0 research & mathematical formulas
├── data-model.md        # Phase 1 data entities, types, and schemas
├── contracts/           # Phase 1 interface contracts
│   └── queue-card-timing.contract.ts
└── quickstart.md        # Phase 1 validation & run guide
```

### Source Code (repository root)

```text
src/
├── components/admin/
│   ├── queue/
│   │   ├── QueuePatientCard.tsx      # Modern, elegant queue patient card widget
│   │   ├── QueueTimingStrip.tsx      # 4-metric timing strip (Original, Delay, Updated, Wait)
│   │   └── QueueFinancialBadge.tsx   # Payment settlement chip
│   └── LiveQueueBoard.tsx            # Integrated board consuming modular QueuePatientCard
└── modules/appointments/
    └── domain/
        ├── queue-card-timing.ts      # Pure domain timing calculation engine
        └── queue-card-timing.test.ts # Unit tests for delay, slot, and wait calculations
```

**Structure Decision**:
- Extract `QueuePatientCard` out of `LiveQueueBoard.tsx` into a dedicated folder `src/components/admin/queue/`.
- Keep mathematical queue calculations inside `src/modules/appointments/domain/` to guarantee testability and adherence to domain-driven design.

---

## Complexity Tracking

| Component / Pattern | Why Needed | Simpler Alternative Rejected Because |
|---|---|---|
| Pure `queue-card-timing.ts` domain module | Real-time delay and cascaded slot calculations require deterministic math across queue items | Inlining math into JSX makes the component unreadable, untestable, and prone to edge-case bugs. |
| Dedicated `QueueTimingStrip` widget | Clear 4-box telemetry bar requested by user (Original Slot, Delay, Updated Slot, Elapsed Wait) | Freeform text strings lack visual structure and cannot be scanned quickly across the room. |

---

## Phase Execution Checklist

### Phase 0: Outline & Research
- [x] Analyze current `QueueCard` in `LiveQueueBoard.tsx`
- [x] Formulate mathematical models for delay, cascaded projected slots, and elapsed waiting time
- [x] Document decisions and rationale in `research.md`

### Phase 1: Design & Contracts
- [x] Define entities and schemas in `data-model.md`
- [x] Define interface contracts in `contracts/queue-card-timing.contract.ts`
- [x] Define end-to-end validation scenarios in `quickstart.md`
- [x] Re-evaluate Constitution Check (All gates PASS)

---

## Implementation Ready Gate

All Phase 0 research and Phase 1 design artifacts are generated, cross-referenced, and ready. Next step is creating `tasks.md` via `/speckit-tasks` or executing implementation.
