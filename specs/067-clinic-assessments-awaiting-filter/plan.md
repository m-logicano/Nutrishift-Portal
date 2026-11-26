# Implementation Plan: Clinic Care Assessments Awaiting Filling Filter & Review Workflow

**Branch**: `067-clinic-assessments-awaiting-filter` | **Date**: 2026-11-14 | **Spec**: [spec.md](file:///c:/wamp64/www/Nutrishift-Portal/specs/067-clinic-assessments-awaiting-filter/spec.md)

---

## Summary

This feature resolves the operational blindspot on `/admin/clinic-care/assessments` where doctors and clinic staff could not see which clinic patients have received assessment questionnaire links and are still filling them out. It introduces:
1. A dedicated **"مرسل وبانتظار التعبئة" (Sent & Awaiting Filling)** filter tab in `AssessmentsQueueView` backed by `appointment_assessment_dispatches` (where `submitted_assessment_id IS NULL`).
2. Rich row actions on unsubmitted rows: **Copy URL**, **Open Form**, and **WhatsApp Resend**.
3. Clarification and UI polish for the **Stage 2: Doctor Review & Approval** workflow, enabling clinicians to audit, add clinical notes, and approve submitted intake assessments with instant sync to ERPNext and immutable audit logging.

---

## Technical Context

- **Framework / Runtime**: Next.js 16 (App Router), React 19, TypeScript 5.x.
- **Backend / Storage**: MariaDB (`appointment_assessment_dispatches`, `patient_assessments`, `audit_logs`), ERPNext v15 REST API (`Patient Assessment`, `Vital Signs`).
- **State & Communication**: Server Actions with authenticated staff guards (`requireStaff('admin', 'dietitian')`), React Transitions, WhatsApp integration.
- **Testing**: Vitest (`pnpm test`), ESLint (`pnpm lint`), TypeScript Compiler (`pnpm type-check`).
- **Performance Goals**: Load awaiting dispatches in <150ms using indexed `submitted_assessment_id IS NULL` query.
- **Constitution Constraints**: Fail Loud (Principle I), No Hardcoded Values (Principle II), Plan Before Act (Principle III), Non-Destructive Integration (Principle IV).

---

## Constitution Check

*GATE: Pre-implementation verification against Constitution v1.0.1*

| Principle | Status | Architecture Alignment |
|---|---|---|
| **I. Fail Loud** | ✅ PASS | All database and ERPNext errors surface explicitly; no silent empty fallbacks. |
| **II. No Hardcoded Values** | ✅ PASS | All Arabic and English labels, filter keys, and tooltips are centralized in `src/copy/assessments.ar.ts` and `src/copy/care.ts`. |
| **III. Plan Before Act** | ✅ PASS | Plan documented in `plan.md`, `spec.md`, `data-model.md`, and `quickstart.md`. |
| **IV. Non-Destructive Integration** | ✅ PASS | Uses existing MariaDB `appointment_assessment_dispatches` table; zero alterations to native ERPNext DocTypes. |
| **V. SOLID & View Separation** | ✅ PASS | Reuses `AssessmentsQueueView` component; data fetching isolated in `careGateway` and `assessmentDispatchRepository`. |
| **VI. Strict Type Safety** | ✅ PASS | Typed contracts in `CareAssessmentListItem`, strict runtime Zod schemas. |
| **VII. Quality Gate** | ✅ PASS | Unit tests for dispatch queries and queue view; full `pnpm lint && pnpm type-check && pnpm test && pnpm build` verification. |

---

## Project Structure

### Documentation (this feature)
```text
specs/067-clinic-assessments-awaiting-filter/
├── spec.md              # Feature specification
├── plan.md              # This implementation plan
├── research.md          # Architectural decisions & research
├── data-model.md        # Entities, schema extensions & state machine
├── contracts/
│   └── care-assessments.contract.ts # Typed Zod schemas for queue items
└── quickstart.md        # Step-by-step verification guide
```

### Source Code Touched
```text
src/
├── modules/
│   ├── assessments/
│   │   ├── infrastructure/
│   │   │   └── repositories/
│   │   │       └── assessment-dispatch.repo.ts # Add listAwaitingDispatches()
│   ├── care/
│   │   ├── domain/
│   │   │   └── care-gateway.interface.ts      # Extend CareAssessmentListItem
│   │   └── infrastructure/
│   │       └── erpnext-care.gateway.ts        # Query awaiting dispatches in getFilteredAssessments()
├── components/
│   └── admin/
│       └── care/
│           └── AssessmentsQueueView.tsx       # Add Sent_Awaiting pill & row actions
└── copy/
    ├── assessments.ar.ts                      # Arabic UI copy for new filter tab
    └── care.ts                                # Centralized copy updates
```

---

## Planned Phases

### Phase 1: Repository & Gateway Implementation
- Add `listAwaitingDispatches({ appointmentIds })` in `MariaDbAssessmentDispatchRepository`.
- Extend `CareAssessmentListItem` in `care-gateway.interface.ts`.
- In `ERPNextCareGateway.getFilteredAssessments()`, query unsubmitted clinic dispatches when status is `'all'` or `'Sent_Awaiting'`.

### Phase 2: UI Presentation & Row Actions
- Update `AssessmentsQueueView.tsx`:
  - Add filter pill for `Sent_Awaiting` with count badge.
  - Render copy link, open form, and WhatsApp button for awaiting rows.
  - Maintain "عرض التقييم" (View Assessment) for submitted rows.

### Phase 3: Tests & Quality Gate
- Unit tests for `listAwaitingDispatches` in repository test suite.
- Component tests for `AssessmentsQueueView` rendering awaiting filter and actions.
- Verification Gate: `pnpm lint && pnpm type-check && pnpm test && pnpm build`.
