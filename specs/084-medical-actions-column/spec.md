# Feature Specification: 084-medical-actions-column

**Feature Branch**: `084-medical-actions-column`  
**Feature Number**: `084`  
**Created**: 2026-11-19  
**Status**: Ready for Planning  
**Input**: "in sectiosns of البيانات الطبية i want to add column 25% in each card to show proposed actiosn for based on data on each section"

---

## 1. Executive Summary & Problem Statement

In the Nutrishift Patient Profile Dossier (`PatientFullDossierCards.tsx`), the **"البيانات الطبية" (Medical Data)** child tab displays 6 clinical accordion cards:
1. **السجل الطبي والإكلينيكي العام** (General Clinical Background, Blood Group, Allergies, Medical History, Medications, Condition Tags)
2. **سلوكيات ونمط تناول الطعام** (Eating Behavior, Early Hunger, Meals per Day, Water, Caffeine, Fast Food, Sweets/Savory, Emotional Eating)
3. **التفضيلات والرغبات الغذائية** (Dietary Preferences, Breadless Feasibility, Disliked Foods, Protein/Vegetable/Dairy Preferences)
4. **تاريخ وتجارب الدايت والوزن** (Weight History & Anthropometry, Childhood Trend, Past Diet Attempts, Weight Lost, Diet Method)
5. **النشاط البدني ونمط الحياة** (Lifestyle & Activity, Exercise Regularity/Frequency, Work Nature, Sleep, Stress)
6. **التاريخ العائلي والأمراض الوراثية** (Family Clinical History, Chronic Diseases, Disease Nature, Family Weight Trend)

### The Problem:
Currently, evaluated clinical guidance rules are displayed only in an executive banner at the very top of the tab (`PatientClinicalGuidancePanel`). Each individual medical card displays only raw recorded data fields without contextual clinical recommendations. When a clinician reviews a specific section (such as eating habits or allergies), they must mentally correlate the data with the top banner rather than seeing immediate actionable protocols embedded beside the triggering metrics.

### The Solution:
This feature splits the internal layout of every card in "البيانات الطبية" into:
- **75% Column (Data Fields)**: Patient clinical records, metrics, and dossier field rows.
- **25% Column (Proposed Actions Sidebar)**: Contextual proposed clinical actions and dietary protocols specifically matching that section's data.

---

## 2. User Scenarios & Acceptance Criteria *(mandatory)*

### User Story 1 — 75% / 25% Responsive Split in Medical Dossier Cards (Priority: P1) 🎯 MVP
**As an** attending clinical nutritionist or physician,  
**I want** each medical card in "البيانات الطبية" to feature a 25% sidebar dedicated to proposed actions derived from that section's data alongside the 75% data fields,  
**So that** I can review clinical guidelines and action items in direct visual proximity to the recorded facts that triggered them.

#### Acceptance Scenarios:
1. **Given** any card in the "البيانات الطبية" child tab, **When** expanded, **Then** its content area is split into a 4-column layout (`lg:grid-cols-4`):
   - 3 columns (`lg:col-span-3`, 75% width) contain the section's clinical data fields.
   - 1 column (`lg:col-span-1`, 25% width) contains the section's proposed actions sidebar.
2. **Given** large desktop screens, **When** rendered, **Then** the actions column is visually separated by an inline start border (`border-s border-slate-200/90 ps-5` in RTL/LTR).
3. **Given** mobile or tablet viewport sizes (`< lg`), **When** viewed, **Then** the layout gracefully stacks vertically (section data fields first, proposed actions second with a top border divider).
4. **Given** cards in the "البيانات التعريفية" (Identity) child tab, **When** rendered, **Then** they omit the actions column and span 100% of their card content without layout regression.

---

### User Story 2 — Section-Specific Action Resolution & Filtering (Priority: P1) 🎯 MVP
**As a** clinical rules engine,  
**I want** proposed clinical actions to be mapped deterministically to their corresponding medical dossier section,  
**So that** each card displays only the actions relevant to its domain.

#### Acceptance Scenarios:
1. **Given** a patient with early postprandial hunger (`< 2h`) or emotional eating, **When** viewing Card 2 (سلوكيات ونمط تناول الطعام), **Then** the 25% column displays the High-Volume Volumetric Protocol and/or Behavioral Nutrition Protocol.
2. **Given** a patient with active allergies or IBS, **When** viewing Card 1 (السجل الطبي والإكلينيكي العام), **Then** the 25% column displays the Strict Allergen Exclusion and/or Low-FODMAP Diet protocol.
3. **Given** a patient with sedentary lifestyle (`خامل`), **When** viewing Card 5 (النشاط البدني ونمط الحياة), **Then** the 25% column displays the NEAT Elevation Protocol.
4. **Given** a patient with underweight BMI (`< 18.5`), **When** viewing Card 4 (تاريخ وتجارب الدايت والوزن), **Then** the 25% column displays the High-Caloric-Density Protocol.
5. **Given** actions targeting dietary preferences or family clinical history, **When** evaluated, **Then** they map respectively to Card 3 (التفضيلات والرغبات الغذائية) and Card 6 (التاريخ العائلي والأمراض الوراثية).

---

### User Story 3 — Visual Action Cards & Reassuring Normal State (Priority: P2)
**As a** clinician conducting a consultation,  
**I want** active recommendations to show clear severity cues and sections without active triggers to display a reassuring empty state,  
**So that** I immediately know whether an intervention is required or if the section's metrics are within normal parameters.

#### Acceptance Scenarios:
1. **Given** an action with `critical` severity (e.g. active allergies), **When** rendered in the 25% column, **Then** it displays a rose-tinted border/card, a `ShieldAlert` icon, and a "حرج / Critical" badge.
2. **Given** an action with `important` severity (e.g. volumetric hunger protocol, low-FODMAP), **When** rendered, **Then** it displays an amber-tinted border/card, an `AlertCircle` icon, and a "هام / Important" badge.
3. **Given** an action with `advisory` severity, **When** rendered, **Then** it displays an emerald/gold border/card with a `Sparkles` icon.
4. **Given** a section with zero active matching actions, **When** rendered, **Then** the 25% column displays a subtle dashed box with an emerald checkmark, stating "لا توجد إجراءات مطلوبة" (No action required) and "بيانات هذا القسم ضمن النطاق الطبيعي" (Parameters within expected limits).

---

### User Story 4 — Full-Width Card Stacking in Medical Tab (Priority: P2)
**As an** attending clinician,  
**I want** cards in the "البيانات الطبية" tab to span full container width in a vertical stack (`space-y-5`),  
**So that** the 75% data area and the 25% action column have generous horizontal room (~250-300px for actions) without cramping clinical text.

#### Acceptance Scenarios:
1. **Given** the "البيانات الطبية" child tab is active, **When** rendered, **Then** the 6 medical cards stack vertically (`space-y-5`), each occupying full container width.
2. **Given** the "البيانات التعريفية" child tab is active, **When** rendered, **Then** it retains its compact 2-column grid (`lg:grid-cols-2`).

---

## 3. Data Requirements & UI Models

### Section Key Union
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

### Deterministic Resolution Logic
- **`eatingBehavior`**: Rule conditions inspecting `eatingBehavior.*` or `earlyHungerFlag`, or category `eating_behavior`.
- **`dietaryPreferences`**: Rule conditions inspecting `dietaryPreferences.*`, or category `dietary_preference`.
- **`weightHistory`**: Rule conditions inspecting `weightHistory.*`, `latestVitals.*`, `targetWeightKg`, or category `anthropometry`.
- **`lifestyleActivity`**: Rule conditions inspecting `lifestyleActivity.*`, or category `lifestyle`.
- **`familyHistory`**: Rule conditions inspecting `familyHistory.*`, or category `family_history`.
- **`clinical`**: Rule conditions inspecting `medicalHistory`, `allergies`, `medications`, `surgicalHistory`, `clinicalConditionTags`, or categories `allergy`, `medical_condition`.

---

## 4. Non-Functional Requirements & Governance

1. **Fail Loud**: Any failure in rule resolution or action rendering must log with file, function, and input context and throw/surface cleanly. No silent swallows.
2. **No Hardcoded Values**: All labels (titles, badges, empty states, condition prefix, severities) must reside in `src/copy/patient-profile.ar.ts` and `src/copy/patient-profile.en.ts`.
3. **Clean Code & SOLID**: Strict TypeScript, functions $\le 20$ lines, zero `any`, decoupled presentation components (`SectionProposedActionsColumn.tsx`).
4. **Verification Gate**: `pnpm lint && pnpm type-check && pnpm test && pnpm build` must pass with zero errors.
