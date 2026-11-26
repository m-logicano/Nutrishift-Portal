# Phase 0 Research: CSS Cascade Layers, Admin Heading Isolation & Spacing Hierarchy

**Feature**: `081-admin-spacing-cascade-and-patient-header-polish`  
**Date**: 2026-11-18

---

## Research Item 1: Why Tailwind `space-y-*`, `mt-*`, `mb-*`, and `mx-*` Collapsed to `0px`

- **Observation**:
  - `node_modules/tailwindcss/index.css` line 1 declares:
    ```css
    @layer theme, base, components, utilities;
    ```
  - `src/app/globals.css` lines 1–7 currently declare:
    ```css
    @import "tailwindcss";
    @source "../components/**/*.{ts,tsx}";
    @source "../views/**/*.{ts,tsx}";
    @source "../modules/**/*.{ts,tsx}";
    @source "../app/**/*.{ts,tsx}";
    @import "./screen.css" layer(ghost);
    @import "./ghost-portal.css" layer(ghost);
    ```
  - Under CSS Cascading & Inheritance Level 5, a layer first introduced *after* `@layer theme, base, components, utilities;` is appended at the **highest priority** position: `theme < base < components < utilities < ghost`.
  - `src/app/screen.css` line 1 contains `*{margin:0}`, `h1,h2,h3,h4,h5,h6{line-height:1.2}`, and `a{color:var(--color-darker-gray)}`. Because those rules reside in `layer(ghost)` (above `utilities`), `*{margin:0}` overrides every Tailwind margin utility (`space-y-*`, `mt-*`, `mb-*`, `mx-*`, `me-*`, `ms-*`) across the entire app.
- **Decision**: Declare `@layer theme, base, ghost, components, utilities;` as line 1 of `src/app/globals.css` before `@import "tailwindcss";`.
- **Rationale**:
  - Keeping `ghost` **after** `base` ensures Ghost Casper classes (`.gh-outer`, `.gh-card`, `.gh-content`, `.gh-ns-footer`) continue to beat Tailwind Preflight (`@layer base { * { margin: 0; padding: 0; } }`) on public portal routes.
  - Placing `ghost` **before** `components` and `utilities` restores 100% of Tailwind spacing, margin, link-color, and line-height utilities across the application.
  - Per CSS Cascade Level 5, `@layer` statement rules are valid before `@import` rules, and the first declaration of a layer fixes its order permanently.
- **Alternatives Considered**:
  - *Placing `ghost` before `base` (`@layer ghost, theme, base, components, utilities;`)* — Rejected because Tailwind Preflight's `* { margin: 0; padding: 0; }` in `@layer base` would outrank non-`!important` padding/margin rules in `screen.css` and break public Ghost layouts.
  - *Adding `!important` to every margin/spacing class in components* — Rejected; fragile workaround that violates clean architecture and leaves the rest of the portal broken.
  - *Removing `screen.css` globally* — Rejected; public Ghost blog/portal pages still depend on `.gh-*` / `.kg-*` classes in `screen.css`.

---

## Research Item 2: Why Admin Headings (`h1`, `h2`) Rendered at 14px Instead of `text-2xl` / `text-lg`

- **Observation**:
  - `src/app/globals.css` lines 111–184 declare **unlayered** rules:
    ```css
    .admin-root,
    .admin-root h1, ..., .admin-root h6 {
      color: inherit !important;
      font-family: 'Alexandria', 'Cairo', 'Zain', system-ui, sans-serif !important;
      letter-spacing: normal !important;
      line-height: inherit;
    }
    .admin-root h1 { font-size: inherit; }
    .admin-root h2 { font-size: inherit; }
    ```
  - Unlayered styles always beat `@layer utilities`. Thus `.admin-root h1 { font-size: inherit; }` overrode `.text-2xl`, shrinking the patient hero name (`cre vira`) from `24px` to `14px`, and `.admin-root h2 { font-size: inherit; }` shrank `سجل قياسات InBody ومكونات الجسم` from `18px` to `14px`.
- **Decision**: Move `.admin-root` heading base resets into `@layer components` without `!important` on `color`, `font-size`, `line-height`, and `letter-spacing`, while keeping font-family inheritance clean.
- **Rationale**: `@layer components` sits strictly above `@layer ghost` (blocking `screen.css` heading styles) and strictly below `@layer utilities` (allowing Tailwind `text-2xl`, `text-lg`, `text-white`, `text-slate-900`, `leading-tight`, `tracking-tight` to win cleanly).
- **Alternatives Considered**:
  - *Leaving heading resets unlayered and adding `!text-2xl` on each heading* — Rejected; forces `!` prefixes across every admin view and hides the architectural defect.

---

## Research Item 3: Pre-Hydration FOUC Risk from `ghost-portal.css` `!important` Heading Rules

- **Observation**:
  - `src/app/ghost-portal.css` lines 19–49 define:
    - `body:not(.is-admin) { font-size: 15.5px !important; ... }`
    - `body:not(.is-admin) h1 { font-size: clamp(25px, 2.8vw, 35px) !important; ... }`
  - In `src/app/layout.tsx` lines 53–57, the synchronous `beforeInteractive` script adds `.is-admin` to `document.documentElement` (`html.is-admin`), while `body.is-admin` is added asynchronously in React `useEffect` (`src/components/admin/AdminBodyClass.tsx`).
  - Under CSS Cascade Layers, `!important` declarations in an earlier layer (`ghost`) outrank normal declarations in later layers (`utilities`), meaning admin headings could flash at Ghost sizes on SSR first paint until `AdminBodyClass` runs.
- **Decision**: Tighten `src/app/ghost-portal.css` lines 19 and 33–49 from `body:not(.is-admin)` to `html:not(.is-admin) body:not(.is-admin)` (matching `html.is-admin` immediately pre-hydration).
- **Rationale**: Zero-FOUC admin isolation on SSR first paint while keeping 100% identical behavior on all public/portal routes where `html.is-admin` is absent.
- **Alternatives Considered**:
  - *Removing `!important` from `ghost-portal.css`* — Rejected; higher risk of unintended visual shifts across legacy Ghost portal templates.

---

## Research Item 4: Shared `Button` Icon Spacing & Patient Workspace Component Ergonomics

- **Observation**:
  - `src/components/ui/button.tsx` line 7 sets `inline-flex items-center justify-center` with **no `gap-*`**, causing icons and text to touch in every button that omits a manual `gap-*` class (visible in `PatientInBodyQuickCapture` mode buttons).
  - `src/app/admin/patients/[id]/layout.tsx` uses tight `space-y-2` between hero rows, unspaced `•` prefixes inside metadata `<span>`s, inconsistent pill vertical padding (`py-0.5` vs `py-1`), and zero label-to-value gap inside contact strip cells.
  - `src/components/admin/patients/PatientInBodyQuickCapture.tsx` uses `sm:grid-cols-5` (cramped at 640px–1023px), `gap-3`, and `space-y-1` between labels and inputs.
  - `src/components/admin/patients/PatientDossierSectionCard.tsx` has zero spacing between card title and subtitle.
- **Decision**:
  - Add `gap-2` to `buttonVariants` base and `gap-1.5` to `size.sm`.
  - Upgrade hero metadata stack to `flex flex-col gap-3.5`, row gaps to `gap-x-3 gap-y-2.5`, uniform `py-1` chip/pill padding, explicit `aria-hidden` bullet separators, hero padding `py-7 lg:py-9`, and contact strip `py-4` + `space-y-1`.
  - Upgrade `PatientInBodyQuickCapture` to `p-6 space-y-6`, `gap-2.5` mode switcher, `grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-x-4 gap-y-5`, `space-y-2` per field, and `pt-2` submit row.
  - Add `space-y-0.5` to `PatientDossierSectionCard` header text stack.
- **Rationale**: Fixes both the systemic cause and every micro-spacing tension so the UI reads with clinical clarity in both Arabic (RTL) and English (LTR).
