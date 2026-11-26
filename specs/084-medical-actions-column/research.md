# Phase 0: Technical Research & Architectural Decisions

**Feature**: `084-medical-actions-column`  
**Date**: 2026-11-19  
**Status**: Completed  

---

## 1. Research Overview

This feature addresses the user requirement:
> *"in sectiosns of البيانات الطبية i want to add column 25% in each card to show proposed actiosn for based on data on each section"*

To implement this with clinical precision, five technical architectural questions were researched and resolved.

---

## 2. Architectural Decisions & Trade-Offs

### Decision 1: Internal 75% / 25% Column Division Mechanism
- **Decision**: Use a 4-column CSS Grid inside `PatientDossierSectionCard`'s content slot:
  ```html
  <div class="grid grid-cols-1 lg:grid-cols-4 gap-6 items-start">
    <div class="lg:col-span-3 min-w-0">{children}</div>
    <aside class="lg:col-span-1 border-t lg:border-t-0 lg:border-s border-slate-200/90 pt-4 lg:pt-0 lg:ps-5 min-w-0">
      {actionsColumn}
    </aside>
  </div>
  ```
- **Rationale**:
  - `lg:col-span-3` out of 4 columns represents mathematically exactly 75% width.
  - `lg:col-span-1` out of 4 columns represents mathematically exactly 25% width.
  - `items-start` prevents action cards from being unnaturally stretched to match the height of long clinical tables.
  - Logical Tailwind utilities `border-s` (`border-inline-start`) and `ps-5` (`padding-inline-start`) automatically adapt to Arabic RTL (`dir="rtl"`) and English LTR without hardcoded directional CSS.
  - On smaller viewports (`< lg`), it collapses into a natural stacked vertical flow (clinical fields first, proposed actions second with a top divider).
- **Alternatives Considered**:
  - *Flexbox (`w-3/4` and `w-1/4`)*: Rejected because flexbox children can shift or break column proportions when inner pre-formatted tables or long strings overflow.
  - *Nested Table Layout*: Rejected due to poor responsiveness and accessibility limitations.

---

### Decision 2: Outer Card Container Stacking for "البيانات الطبية"
- **Decision**: In `PatientFullDossierCards.tsx`, render the cards in `activeSubTab === 'medical'` as a full-width vertical stack (`space-y-5`), while preserving the compact 2-column grid (`lg:grid-cols-2`) for `activeSubTab === 'identity'`.
- **Rationale**:
  - In a 2-column outer grid, each card only has ~450px–480px of horizontal width. Splitting that into 75% and 25% would leave the actions column with a meager ~110px–120px width. In 120px, Arabic protocol names (e.g. "بروتوكول الشبع الحجمي") and severity badges wrap onto multiple disjointed lines, making clinical guidance unreadable.
  - By rendering medical cards at full container width (~1000px on desktop), the 75% data area receives ~750px (accommodating a comfortable 2-column field grid) and the 25% actions sidebar receives ~250px (ideal for elegant, readable clinical action cards).
- **Alternatives Considered**:
  - *Keeping `lg:grid-cols-2` outer container*: Rejected because the 25% inner column becomes severely compressed and visually broken.
  - *Full-width cards across both tabs*: Rejected because the Identity tab does not have action columns and renders cleanly in 2 columns.

---

### Decision 3: Contextual Section-to-Action Mapping & Pure Filtering
- **Decision**: Introduce a strongly-typed `MedicalDossierSectionKey` union and a pure deterministic mapper:
  ```typescript
  export const MEDICAL_DOSSIER_SECTIONS = [
    'clinical',
    'eatingBehavior',
    'dietaryPreferences',
    'weightHistory',
    'lifestyleActivity',
    'familyHistory',
  ] as const;
  export type MedicalDossierSectionKey = (typeof MEDICAL_DOSSIER_SECTIONS)[number];
  ```
  And implement `resolveTargetSection(rule: ClinicalActionRule): MedicalDossierSectionKey` and `filterActionsForSection(actions: ProposedClinicalAction[], section: MedicalDossierSectionKey): ProposedClinicalAction[]`.
- **Rationale**:
  - All clinical rules evaluate against the patient's unified clinical profile once in a centralized memoized hook or server service (`evaluateClinicalActions`).
  - By resolving `targetSection` during evaluation (inspecting condition field prefixes first, e.g. `eatingBehavior.*` $\rightarrow$ `eatingBehavior`, then category fallback), each section card can filter its slice of actions with $O(N)$ efficiency ($N \le 20$ rules).
  - Open/Closed Principle: Admin-configured rules added in MariaDB `clinical_action_rules` will automatically route to the appropriate section card without modifying UI components.
- **Alternatives Considered**:
  - *Re-evaluating rules 6 separate times with filtered rule sets*: Rejected because it duplicates evaluation logic and risks divergent clinical state.
  - *Hardcoding rule IDs inside each card*: Rejected because it tightly couples presentation to rule IDs and prevents dynamic rule additions.

---

### Decision 4: Backward-Compatible Card Integration
- **Decision**: Add an optional `actionsColumn?: React.ReactNode` slot to `PatientDossierSectionCardProps`.
- **Rationale**:
  - When `actionsColumn` is omitted (as in the Identity child tab: Personal info, Insurance, Subscription), the card renders its `children` at 100% width with zero wrapper divs or layout changes.
  - Prevents regressions in all existing consumers of `PatientDossierSectionCard`.
- **Alternatives Considered**:
  - *Creating a duplicate card component `MedicalDossierSectionCard`*: Rejected because it violates DRY and splits maintenance of the accordion behavior, header tones, and accessibility attributes.

---

### Decision 5: Centralized Copy & Zero Hardcoded Labels
- **Decision**: Define all copy in `src/copy/patient-profile.ar.ts` and `src/copy/patient-profile.en.ts` under `dossier.sectionActions`.
- **Rationale**:
  - Complies strictly with Constitution Principle II and `engineering-principles.md §2`.
  - Enables flawless bilingual switching (Arabic default, English secondary) for column headers, active count badges, condition labels, empty states, and severity indicators.
