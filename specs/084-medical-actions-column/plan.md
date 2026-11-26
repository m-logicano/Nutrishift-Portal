# Implementation Plan: 25% Proposed Actions Column in Medical Data Cards (البيانات الطبية)

**Branch**: `084-medical-actions-column` | **Date**: 2026-11-19 | **Spec**: [specs/084-medical-actions-column/spec.md](spec.md)

---

## Summary

In the Patient Profile Dossier (`PatientFullDossierCards.tsx`), decompose the internal layout of each card in the **"البيانات الطبية" (Medical Data)** child tab into a 75% / 25% responsive split. The main area (75%) presents the patient's recorded clinical parameters and history, while the newly introduced sidebar column (25%) presents contextually evaluated proposed clinical actions and dietary protocols derived directly from that section's data.

The cards in "البيانات الطبية" will render in a full-width vertical stack (`space-y-5`) to provide generous horizontal space (~250-300px) for the actions column, while "البيانات التعريفية" retains its compact 2-column grid.

---

## Technical Context

**Language/Version**: TypeScript 5.x, Node.js 20+  
**Primary Dependencies**: Next.js 16 (App Router), React 19, Lucide React, Tailwind CSS 4, Zod 3.x  
**Storage**: ERPNext Marley HMS (PatientDoc), MariaDB (`clinical_action_rules`)  
**Testing**: Vitest (`pnpm test`), `@testing-library/react`  
**Target Platform**: Web (Responsive Desktop, Tablet, Mobile)  
**Project Type**: Healthcare Clinical EHR / Portal  
**Performance Goals**: Instant client-side tab switching (< 16ms), memoized pure rule filtering (< 1ms)  
**Constraints**: Fully compliant with RTL Arabic default and LTR English; strict adherence to centralized copy (zero hardcoded strings)  
**Scale/Scope**: 6 medical dossier cards in patient profile view  

---

## Constitution Check

*GATE: All core principles from `.specify/memory/constitution.md` evaluated.*

| Principle | Status | Analysis & Compliance Plan |
|---|---|---|
| **I. Fail Loud** | ✅ PASS | Rule evaluation and section resolution will validate input structures and log full context upon unexpected data formats. |
| **II. No Hardcoded Values** | ✅ PASS | All UI strings, labels, badges, severities, empty states, and subtitles reside in `src/copy/patient-profile.ar.ts` and `src/copy/patient-profile.en.ts`. |
| **III. Plan Before Act** | ✅ PASS | Comprehensive specification (`spec.md`), research (`research.md`), data model (`data-model.md`), contracts (`contracts/`), and quickstart (`quickstart.md`) created before writing implementation code. |
| **IV. Non-Destructive External Integration** | ✅ PASS | Reads from standard ERPNext `Patient` and Marley custom fields without mutating vendor schemas or introducing double storage. |
| **V. SOLID & View-Component Separation** | ✅ PASS | Card layout slot (`actionsColumn`) cleanly decoupled in `PatientDossierSectionCard`; dedicated single-responsibility presenter `SectionProposedActionsColumn.tsx`. |
| **VI. Strict Type Safety** | ✅ PASS | `MedicalDossierSectionKey` union, Zod schema enrichment in domain types, strict TypeScript with zero `any`. |
| **VII. Test-Driven Verification** | ✅ PASS | Unit and integration tests co-located under `__tests__/` verifying active actions, empty states, and responsive layout. |

---

## Project Structure

### Documentation (this feature)

```text
specs/084-medical-actions-column/
├── spec.md              # Feature specification & acceptance criteria
├── plan.md              # This file (Architectural plan)
├── research.md          # Technical research & design trade-offs
├── data-model.md        # Data models, schemas & mapping matrix
├── quickstart.md        # Manual & automated validation guide
└── contracts/
    └── medical-actions-column.contract.ts # Component & domain interfaces
```

### Source Code Changes

```text
src/
├── config/
│   └── clinical-actions.ts                 # Category definitions
├── copy/
│   ├── patient-profile.ar.ts               # Arabic section actions copy
│   └── patient-profile.en.ts               # English section actions copy
├── modules/clinical-actions/
│   ├── domain/
│   │   └── clinical-action.types.ts        # MedicalDossierSectionKey & enriched ProposedClinicalAction
│   └── application/
│       ├── evaluate-clinical-actions.service.ts # resolveTargetSection & filterActionsForSection
│       └── __tests__/
│           └── evaluate-clinical-actions.service.test.ts # Mapping unit tests
└── components/admin/patients/
    ├── PatientDossierSectionCard.tsx       # Add actionsColumn slot with lg:grid-cols-4
    ├── SectionProposedActionsColumn.tsx     # [NEW] 25% column presenter component
    ├── PatientFullDossierCards.tsx         # Medical tab full-width stack & per-section actionsColumn
    └── __tests__/
        ├── PatientFullDossierCards.test.tsx      # Integration tests
        └── SectionProposedActionsColumn.test.tsx # [NEW] Presenter tests
```

---

## Implementation Steps

### Phase 1: Domain & Application Filtering
1. **Update Domain Types** (`src/modules/clinical-actions/domain/clinical-action.types.ts`):
   - Define `MEDICAL_DOSSIER_SECTIONS` and `MedicalDossierSectionKey`.
   - Add optional `targetSection` to `ProposedClinicalActionSchema`.
2. **Implement Resolution & Filtering** (`src/modules/clinical-actions/application/evaluate-clinical-actions.service.ts`):
   - Add `resolveTargetSection(rule: ClinicalActionRule): MedicalDossierSectionKey`.
   - Update `evaluateClinicalActions` to assign `targetSection`.
   - Add and export `filterActionsForSection(actions, section)`.
   - Add unit tests in `evaluate-clinical-actions.service.test.ts`.

### Phase 2: Centralized Localization & Copy
1. **Update Arabic Copy** (`src/copy/patient-profile.ar.ts`):
   - Add `dossier.sectionActions` containing title, subtitle, empty state, badge count formatter, condition prefix, and severities.
2. **Update English Copy** (`src/copy/patient-profile.en.ts`):
   - Add matching English mirror dictionary.

### Phase 3: Card Slot & Actions Column UI Components
1. **Update Section Card Slot** (`src/components/admin/patients/PatientDossierSectionCard.tsx`):
   - Add `actionsColumn?: React.ReactNode` prop.
   - When present, render interior using `grid grid-cols-1 lg:grid-cols-4 gap-6 items-start`.
   - Put `children` in `lg:col-span-3 min-w-0` and `actionsColumn` in `aside.lg:col-span-1 border-t lg:border-t-0 lg:border-s border-slate-200/90 pt-4 lg:pt-0 lg:ps-5 min-w-0`.
2. **Create Presenter Component** (`src/components/admin/patients/SectionProposedActionsColumn.tsx`):
   - Header with `Sparkles` icon, title, and count badge.
   - Active state: render compact action cards tinted by severity with badges, title, description, matched condition code, and dietary tags.
   - Empty state: render dashed subtle box with emerald `CheckCircle2`, "لا توجد إجراءات مطلوبة", and "بيانات هذا القسم ضمن النطاق الطبيعي".
3. **Write Unit Tests** (`src/components/admin/patients/__tests__/SectionProposedActionsColumn.test.tsx`).

### Phase 4: Integration in Patient Dossier
1. **Update Medical Tab Layout** (`src/components/admin/patients/PatientFullDossierCards.tsx`):
   - Filter `computedActions` into 6 section slices (`clinicalActions`, `eatingActions`, `dietaryActions`, `weightActions`, `lifestyleActions`, `familyActions`).
   - For `activeSubTab === 'medical'`, layout the 6 cards in a full-width stack (`space-y-5`).
   - Pass `actionsColumn={<SectionProposedActionsColumn ... />}` to each card.
2. **Update Integration Tests** (`src/components/admin/patients/__tests__/PatientFullDossierCards.test.tsx`):
   - Verify 75% / 25% column layout structure.
   - Verify section-specific actions (e.g. Volumetric Protocol in Eating Behavior card, Allergen Exclusion in Clinical Background card).
   - Verify empty state in cards with no active triggers.

---

## Verification Plan

```bash
pnpm test PatientFullDossierCards
pnpm test SectionProposedActionsColumn
pnpm test evaluate-clinical-actions
pnpm type-check
pnpm lint
```
