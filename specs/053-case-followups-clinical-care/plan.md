# Implementation Plan: Clinical Case Follow-ups & Multi-Channel Care Hub (متابعة الحالات)

**Branch**: `053-case-followups-clinical-care` | **Date**: 2026-11-11 | **Spec**: [specs/053-case-followups-clinical-care/spec.md](spec.md)

**Input**: Feature specification from `specs/053-case-followups-clinical-care/spec.md`

---

## Summary

Decouple clinical case follow-up (`متابعة الحالات`) from front-desk reception operations (`dailyOps`) into a dedicated, first-class clinical workspace in the NutriShift Admin Portal. Standardize on the descriptive modality definitions `'online-care'` and `'physical-clinic'`, adopting **Option A (Modular Top-Level Hubs)**:
1. **Online Care Hub (`/admin/online-care`)**: Dedicated workspace for remote video sessions, Fillout assessment audits, and due nutrition plans for remote subscribers.
2. **Physical Clinic Care Hub (`/admin/clinic-care`)**: Dedicated workspace for on-site clinic consultations, in-clinic patient assessments, and clinic meal plan adjustments with multi-branch and doctor filtering.
3. **Vitals & Measurements Ledger (`/admin/vitals`)**: Centralized cross-facility biometric stream, InBody report review, cardiovascular/visceral risk indicators (WHO BMI, WHtR), and quick-entry drawer.
4. **Clean Code & SOLID Overhaul**: Purge all occurrences of obsolete terminology (`Telehealth`), remove fake mock objects from server actions, enforce strict Fail-Loud error reporting, and validate all boundaries via Zod.

---

## Technical Context

**Language/Version**: TypeScript 5.x (`strict: true`, zero `any`)  
**Primary Dependencies**: Next.js 16 (App Router), React 19, Zod 3.x, Tailwind CSS, Lucide React, shadcn/ui  
**Storage**: ERPNext Healthcare v15 (MariaDB 10.6+), Redis 6379 (caching, tag-based revalidation)  
**Testing**: Vitest, React Testing Library (`pnpm test`)  
**Target Platform**: Web Browser (Mobile responsive & Desktop multi-monitor layout)  
**Project Type**: Full-Stack Web Application (App Router Server Components + Client Islands)  
**Performance Goals**: < 200ms initial server response via RSC streaming with Suspense; zero client-side waterfall queries  
**Constraints**: 
- MariaDB datetime strings formatted as `YYYY-MM-DD HH:mm:ss` (Cairo timezone).
- Zero silent fallbacks or dummy mock arrays.
- Zero hardcoded magic strings or inline Arabic strings (use `src/config/care.ts` and `src/copy/care.ts`).  
**Scale/Scope**: Multi-channel (online & physical), multi-branch clinic facilities, cross-patient vitals ledger  

---

## Constitution Check

*GATE: Must pass before Phase 0 research. Re-checked after Phase 1 design.*

| Principle | Requirement | Plan Compliance | Status |
|---|---|---|---|
| **I. Fail Loud** | Never silent fallbacks, no dummy mock data, real audit logging | All mock arrays in `online-care.ts` removed. Server actions return typed errors and log full context. | **PASS** |
| **II. No Hardcoded Values** | All strings in `src/copy/`, all configs in `src/config/` | Created `src/config/care.ts` and `src/copy/care.ts`. Removed hardcoded alert dialogues. | **PASS** |
| **III. Plan Before Act** | Documented spec, research, data model, contracts before code | Complete Spec, Research, Data Model, Contracts, and Quickstart created. | **PASS** |
| **IV. Non-Destructive External Integration** | Do not mutate ERPNext core doctypes; use adapters | Adapter translates `'online-care'` $\leftrightarrow$ `'Telehealth'` and `'physical-clinic'` $\leftrightarrow$ `'In-Clinic'` seamlessly. | **PASS** |
| **V. SOLID & View Separation** | Single responsibility, DIP, nested routes over query tabs | Reusable widgets in `src/components/admin/care/`; full pages as Server Components in `src/app/admin/`. | **PASS** |
| **VI. Strict Type Safety** | Zero `any`, Zod validation at all external boundaries | Discriminated union `CareSessionSchema = OnlineCareSession \| ClinicCareSession` via Zod. | **PASS** |
| **VII. Test-Driven Verification** | Pass all automated verification commands | Verification gate: `pnpm lint && pnpm type-check && pnpm test && pnpm build`. | **PASS** |

---

## Project Structure

### Documentation (this feature)

```text
specs/053-case-followups-clinical-care/
├── spec.md              # Feature specification
├── plan.md              # This implementation plan
├── research.md          # Architectural decisions & research
├── data-model.md        # Entities, relationships, and validation rules
├── quickstart.md        # Verification and testing scenarios
└── contracts/           # TypeScript & Zod interface contracts
    ├── care-session.contract.ts
    ├── vitals.contract.ts
    └── care-gateway.contract.ts
```

### Source Code (repository layout)

```text
src/
├── config/
│   └── care.ts                                # Modalities, routes, SLAs, and constants
├── copy/
│   └── care.ts                                # English & Arabic UI copy dictionary
├── lib/i18n/
│   └── dictionaries.ts                        # Added caseFollowups group & nav keys
│
├── modules/care/                              # Domain & Data Access Layer
│   ├── domain/
│   │   ├── care-session.types.ts              # Discriminated union & Zod schemas
│   │   ├── vitals.types.ts                    # Vitals & InBody schemas
│   │   └── care-gateway.interface.ts          # Repository/Gateway abstraction
│   └── infrastructure/
│       └── erpnext-care.gateway.ts            # Concrete ERPNext MariaDB queries & mutations
│
├── actions/
│   ├── care.ts                                # Server actions for online/clinic sessions & vitals
│   └── online-care.ts                         # Backward-compatible wrapper delegating to care.ts
│
├── components/admin/
│   ├── AdminSidebar.tsx                       # Added 'متابعة الحالات' top-level group
│   ├── MobileNavDrawer.tsx                    # Mobile drawer synchronization
│   └── care/                                  # REUSABLE UI WIDGETS
│       ├── CareSessionCard.tsx                # Session card with modality badge & action buttons
│       ├── CareAssessmentAuditRow.tsx         # Assessment audit row with biometric badges
│       ├── NutritionPlanTaskCard.tsx          # Due plan card with countdown SLA
│       ├── VitalsMetricsCard.tsx              # Biometric risk visualization
│       └── QuickVitalsEntryDrawer.tsx         # In-consultation fast vitals capture
│
└── app/admin/
    ├── online-care/                           # Online Hub (Option A)
    │   ├── layout.tsx                         # Sub-nav (Sessions, Assessments, Plans)
    │   ├── sessions/page.tsx                  # RSC: Today's Online video sessions
    │   ├── assessments/page.tsx               # RSC: Fillout online intake audits (light theme)
    │   └── plans/page.tsx                     # RSC: Remote due meal plans taskboard
    │
    ├── clinic-care/                           # Physical Clinic Hub (Option A)
    │   ├── layout.tsx                         # Sub-nav + Clinic Branch Selector
    │   ├── sessions/page.tsx                  # RSC: Scheduled In-Person Consultations
    │   ├── assessments/page.tsx               # RSC: On-site Clinical Assessments
    │   └── plans/page.tsx                     # RSC: In-Clinic Due Nutrition Plans
    │
    └── vitals/                                # Vitals & Measurements Ledger (Option A)
        └── page.tsx                           # RSC: Centralized biometric stream & InBody ledger
```

---

## Complexity Tracking

*No constitution violations or unjustified patterns required. Pure standard App Router and SOLID principles.*
