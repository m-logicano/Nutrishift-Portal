# Feature Specification: Admin CSS Cascade Restoration, Card/Form Spacing & Patient Profile Header Polish

**Feature Branch**: `081-admin-spacing-cascade-and-patient-header-polish`  
**Created**: 2026-11-18  
**Status**: Planned  
**Input**: User design review of `/admin/patients/[id]?section=inbody`:
1. Cards, labels, buttons, and form fields touch each other with insufficient vertical and horizontal spacing.
2. Patient profile hero header metadata (`C`, `cre vira`, `مجاني`, `نشط بالعيادة`, `PAT-2026-00008`, `أنثى`, `• كود العميل`, `• مسجل منذ`) lacks vertical breathing room and shapes/pills touch each other.

---

## User Scenarios & Testing *(mandatory)*

### User Story 1 - Restore Global Tailwind Spacing & Heading Utilities Across Admin Console (Priority: P1)

When staff opens any admin page (especially `/admin/patients/[id]` and its InBody, Dossier, Appointments, and Billing tabs), all Tailwind spacing utilities (`space-y-*`, `mt-*`, `mb-*`, `mx-*`) and heading typography utilities (`text-2xl`, `text-lg`, `leading-tight`, `text-white`, `text-slate-900`) render with their exact authored values instead of being silently zeroed out by Ghost Casper's `*{margin:0}` rule or clobbered by unlayered `.admin-root h1..h6` overrides.

**Why this priority**: The CSS cascade layer inversion (`layer(ghost)` declared after `@import "tailwindcss"`) is the root cause behind collapsed vertical gaps between cards, tabs, headings, mode switchers, and form labels across the entire admin console.

**Independent Test**:
- Inspect compiled/authored `src/app/globals.css` layer order: `@layer theme, base, ghost, components, utilities;` appears before `@import "tailwindcss";`.
- Verify `.admin-root` heading resets live inside `@layer components` without `!important` on `color`/`font-size`/`line-height`/`letter-spacing`.
- Verify public Ghost portal styles (`html:not(.is-admin) body:not(.is-admin)`) remain guarded on SSR first paint without FOUC in admin pages and without regressing public `.gh-*`/`.kg-*` styling.

**Acceptance Scenarios**:
1. **Given** `src/app/globals.css` imports Tailwind v4 and Ghost stylesheets (`screen.css`, `ghost-portal.css`), **When** CSS cascade layers are evaluated, **Then** layer precedence is strictly `theme < base < ghost < components < utilities`, so Tailwind margin/spacing utilities always override `screen.css`'s `*{margin:0}` while Ghost styles still override Tailwind `base` preflight.
2. **Given** an admin heading uses Tailwind utilities (e.g., `<h1 className="text-2xl font-black text-white">`), **When** rendered inside `.admin-root`, **Then** the computed font size is `1.5rem` (`24px`) and color is `#ffffff` rather than inherited `14px`.
3. **Given** an admin route renders on initial SSR before React hydration attaches `body.is-admin`, **When** `html.is-admin` is applied by the pre-hydration script, **Then** `ghost-portal.css` public heading/body `!important` rules do not match admin headings.

---

### User Story 2 - Airy, Non-Touching Patient Profile Hero Header & Contact Strip (Priority: P1)

When staff opens `/admin/patients/[id]`, the dark forest-green clinical hero header displays the patient monogram avatar, patient name (`text-2xl`), subscription badge, clinic status pill, copyable Patient ID chip, age/sex chips, customer code, and registration date with generous top/bottom padding, clear separation between Row 1 and Row 2, consistent pill heights, and non-touching horizontal/wrapped spacing. Below the hero, each Contact & Primary Care strip item separates its label from its value cleanly.

**Why this priority**: Directly resolves the user's #2 visual defect where pills, chips, and metadata text in the patient hero touch vertically and horizontally.

**Independent Test**:
- Render `/admin/patients/PAT-2026-00008` in both Arabic (`rtl`) and English (`ltr`).
- Verify vertical separation (`gap-3.5`) between Row 1 and Row 2 of the hero identity block, horizontal/wrap separation (`gap-x-3 gap-y-2.5`) inside both rows, uniform chip/pill vertical padding (`py-1`), explicit spaced `•` divider elements, and `space-y-1` inside each contact strip cell.

**Acceptance Scenarios**:
1. **Given** a patient profile renders in RTL (Arabic) or LTR (English), **When** viewing the hero banner, **Then** Row 1 (`name`, `SubscriptionStatusBadge`, clinic status pill) and Row 2 (`PatientIdCopyChip`, age, sex, customer code, registration date) have at least `14px` vertical separation and zero touching borders/shapes.
2. **Given** the hero banner wraps onto narrower viewports, **When** pills or metadata items wrap to a second line, **Then** `gap-y-2.5` maintains clear vertical breathing room between wrapped items.
3. **Given** the white Contact & Primary Care strip renders below the hero, **When** viewing phone, email, country, and blood/practitioner cells, **Then** labels and values have clear vertical spacing (`space-y-1`) and comfortable vertical cell padding (`py-4`).

---

### User Story 3 - Sufficient Card, Button Icon, and Form Field Spacing Across Patient Workspace (Priority: P1)

When staff views the InBody workspace (`?section=inbody`) and sibling tabs (Dossier, Appointments, etc.), cards are clearly separated, section headers breathe above cards, mode-switcher buttons separate their icons from Arabic/English labels, form labels have clear vertical separation from inputs, input columns have comfortable horizontal and vertical gutters, and primary submit buttons sit clearly below the input grid.

**Why this priority**: Directly resolves the user's #1 visual defect where cards, button icons, form labels, and fields touch each other.

**Independent Test**:
- Render `PatientInBodyQuickCapture`, `PatientDossierSectionCard`, `PatientProfileWorkspace`, and shared `Button`.
- Verify `Button` provides default icon-to-label `gap` (`gap-2` base, `gap-1.5` sm).
- Verify `PatientInBodyQuickCapture` provides `p-6 space-y-6` card content, `gap-2.5` mode switcher, `gap-x-4 gap-y-5` form grid, `space-y-2` label-to-input spacing, and `pt-2` above the submit action.

**Acceptance Scenarios**:
1. **Given** `PatientInBodyQuickCapture` renders in LCD, Upload, or Manual mode, **When** viewing the card, **Then** mode buttons sit clearly separated from form labels (`space-y-6`), icons inside buttons never touch text (`gap-1.5` / `gap-2`), labels sit clearly above inputs (`space-y-2`), and the submit button has clear top breathing room (`pt-2`).
2. **Given** `PatientProfileWorkspace` renders the InBody section, **When** viewing the 8-tab bar, section header, Quick Capture card, Trends card, and History table, **Then** each vertical block has clear spacing (`space-y-5` / `space-y-6`) with zero touching borders or text.
3. **Given** `PatientDossierSectionCard` renders title and subtitle in Arabic or English, **When** viewing the card header, **Then** `space-y-0.5` separates title and subtitle cleanly.

---

### Edge Cases

- **Public Ghost / Patient Portal Routes (`/`, `/dashboard`, articles)**: Moving `layer(ghost)` before `components`/`utilities` MUST keep `ghost` after `base` (Tailwind Preflight) so Ghost classes (`.gh-outer`, `.gh-card`, `.gh-content`, `.gh-ns-footer`) retain their authored padding, margins, and typography.
- **Narrow / Tablet Admin Viewports (`sm` / `md`)**: In `PatientInBodyQuickCapture`, switching the 5-column form grid from `sm:grid-cols-5` (which squashes 5 inputs on `640px` screens) to `grid-cols-1 sm:grid-cols-2 lg:grid-cols-5` prevents label wrapping collisions on mid-width screens.
- **TV Display & Auth Modal Isolation**: `.tv-display-root` and `.ns-auth-root` rules in `globals.css` must remain intact and unaffected.

---

## Requirements *(mandatory)*

### Functional Requirements

- **FR-001**: `src/app/globals.css` MUST declare `@layer theme, base, ghost, components, utilities;` prior to `@import "tailwindcss";` and `@import "./screen.css" layer(ghost);` / `@import "./ghost-portal.css" layer(ghost);`.
- **FR-002**: `.admin-root` heading base resets in `src/app/globals.css` MUST reside in `@layer components` without `!important` on `color`, `font-size`, `line-height`, or `letter-spacing` so Tailwind `@layer utilities` always take precedence.
- **FR-003**: `src/app/ghost-portal.css` public body/heading rules MUST exclude `html.is-admin` (`html:not(.is-admin) body:not(.is-admin)`) to prevent pre-hydration FOUC in admin routes.
- **FR-004**: `src/components/ui/button.tsx` MUST include default flex gaps (`gap-2` on base, `gap-1.5` on `size.sm`) so icon + label buttons never collide.
- **FR-005**: `src/app/admin/patients/[id]/layout.tsx` and `src/components/admin/patients/PatientProfileHeaderActions.tsx` MUST provide generous hero padding, `gap-3.5` vertical row spacing, `gap-x-3 gap-y-2.5` item spacing, consistent `py-1` chip padding, standalone `•` separators, and `space-y-1` contact cell spacing.
- **FR-006**: `src/components/admin/patients/PatientInBodyQuickCapture.tsx`, `src/components/admin/patients/PatientDossierSectionCard.tsx`, and `src/views/admin/patients/PatientProfileWorkspace.tsx` MUST enforce clear spacing between cards, headers, controls, labels, inputs, and submit actions.
- **FR-007**: Automated Vitest regression tests in `test/admin-typography.test.ts` MUST assert the CSS `@layer` declaration order, layered `.admin-root` heading resets, and non-FOUC `ghost-portal.css` admin guard.
