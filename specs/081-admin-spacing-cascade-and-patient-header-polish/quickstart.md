# Quickstart Validation Guide: Admin CSS Cascade & Patient Header Spacing

**Feature**: `081-admin-spacing-cascade-and-patient-header-polish`

---

## Prerequisites

- Node.js 20+ and `pnpm`
- Local dev server running on port `3001` (`pnpm dev`) for visual verification
- Valid admin session and an existing patient record (e.g., `PAT-2026-00008`)

---

## Scenario 1: Automated CSS Cascade & Typography Regression Suite

Run the typography & CSS cascade verification suite:

```bash
pnpm test test/admin-typography.test.ts
```

**Expected Outcome**:
- Verifies `@layer theme, base, ghost, components, utilities;` appears before `@import "tailwindcss";` in `src/app/globals.css`.
- Verifies `.admin-root h1..h6` resets are enclosed in `@layer components` without unlayered `font-size: inherit` or `color: inherit !important` overrides.
- Verifies `src/app/ghost-portal.css` guards public body/heading rules with `html:not(.is-admin)`.

---

## Scenario 2: Full Verification Quality Gate

```bash
pnpm lint && pnpm type-check && pnpm test && pnpm build
```

**Expected Outcome**:
- Zero ESLint warnings/errors
- Zero TypeScript strict errors
- 100% Vitest pass (including existing patient routes & InBody trends tests)
- Clean production Next.js + Tailwind v4 Turbopack build

---

## Scenario 3: Live Visual Verification (Admin & Public Non-Regression)

1. Open `/admin/patients/PAT-2026-00008?section=inbody` in Arabic (`rtl`) and English (`ltr`):
   - **Hero Header**: Patient name (`cre vira`) renders at `text-2xl` (`24px`); clear `14px` vertical gap between Row 1 (`cre vira`, tier badge, active status pill) and Row 2 (`PAT-2026-00008`, age/sex chips, customer code, registration date); zero touching pill borders or glued bullet separators.
   - **Contact Strip**: Phone, Email, Country, and Blood/Practitioner cells show clear label-to-value vertical spacing.
   - **Workspace & InBody Cards**: Clear vertical gaps between the 8-tab bar, section heading (`text-lg`), Quick Capture card, Latest Trends card, and Historical Ledger card.
   - **InBody Quick Capture Form**: Icons inside mode buttons have clear spacing from text; generous vertical gap between mode switcher and form labels; labels sit clearly above inputs; submit button sits cleanly below the grid.
2. Switch to the **البيانات (Data)** tab (`/admin/patients/PAT-2026-00008`):
   - Confirm dossier accordion card headers have clean title/subtitle spacing and non-touching field tiles.
3. Open a public/patient portal route (`/`) to verify Ghost Casper styling (`.gh-*`, footer, typography) remains intact with zero regressions.
