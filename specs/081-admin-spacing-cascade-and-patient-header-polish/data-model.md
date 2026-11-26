# Data & Styling Architecture Model: Admin CSS Cascade & Patient Header Spacing

**Feature**: `081-admin-spacing-cascade-and-patient-header-polish`  
**Date**: 2026-11-18

---

## 1. Persistence & Domain Data Impact

- **Database Schema Changes**: None (zero migrations, zero ERPNext schema/custom-field changes).
- **API / Server Action Payloads**: Unchanged.
- **Localization Dictionaries**: Unchanged (`src/copy/patient-profile.*.ts`, `src/copy/diagnostics.*.ts` already provide all AR/EN labels).

---

## 2. CSS Cascade Layer Model (`src/app/globals.css`)

```text
Lowest Priority                                          Highest Priority
┌────────┐   ┌────────┐   ┌────────┐   ┌────────────┐   ┌───────────┐
│ theme  │ < │  base  │ < │ ghost  │ < │ components │ < │ utilities │
└────────┘   └────────┘   └────────┘   └────────────┘   └───────────┘
  Tailwind     Tailwind     screen.css   .admin-root      Tailwind
  CSS vars     Preflight    ghost-       heading base     space-y-*,
               (*{m:0,p:0}) portal.css   isolation        mt-*, p-*,
                                                          text-2xl, ...
```

### Invariants
1. `@layer theme, base, ghost, components, utilities;` MUST be declared on line 1 of `src/app/globals.css`, before `@import "tailwindcss";`.
2. `ghost` beats `base` → public Ghost templates retain their exact layout padding/margins.
3. `components` beats `ghost` → `.admin-root` headings/controls stay insulated from Ghost Casper element rules.
4. `utilities` beats both `ghost` and `components` → all Tailwind spacing, sizing, and typography utilities win cleanly without `!important` hacks.
5. `ghost-portal.css` public `!important` typography selectors MUST be scoped to `html:not(.is-admin) body:not(.is-admin)` so pre-hydration `html.is-admin` prevents SSR FOUC.

---

## 3. Component Spacing & Rhythm Tokens

| Surface | File | Spacing / Layout Spec |
|---|---|---|
| Shared Button | `src/components/ui/button.tsx` | Base `gap-2`, `size.sm` `gap-1.5` |
| Patient Hero Banner | `src/app/admin/patients/[id]/layout.tsx` | Container `px-6 py-7 lg:px-8 lg:py-9`; avatar+identity `sm:items-center gap-5`; identity stack `flex flex-col gap-3.5`; row 1 & row 2 `flex flex-wrap items-center gap-x-3 gap-y-2.5`; status/age/sex chips `py-1 px-2.5` (status `px-3`); standalone `•` dividers |
| Patient ID Chip & Actions | `src/components/admin/patients/PatientProfileHeaderActions.tsx` | `PatientIdCopyChip` `py-1 px-2.5`; actions container `gap-2.5`; quick action buttons `h-9 px-3.5` |
| Contact & Primary Care Strip | `src/app/admin/patients/[id]/layout.tsx` | Cell `px-5 py-4 gap-3`; text stack `min-w-0 space-y-1` |
| Workspace Shell | `src/views/admin/patients/PatientProfileWorkspace.tsx` | Root `space-y-6`; InBody stack `space-y-6`; section `<header>` `pt-1 space-y-1.5` |
| InBody Quick Capture Card | `src/components/admin/patients/PatientInBodyQuickCapture.tsx` | `CardHeader` `px-6 py-5 space-y-1.5 border-b border-slate-100`; `CardContent` `p-6 space-y-6`; mode tabs `flex flex-wrap gap-2.5`; LCD form `grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-x-4 gap-y-5 items-end`; field wrapper `space-y-2`; submit row `lg:col-span-5 sm:col-span-2 flex justify-end pt-2` |
| Dossier Accordion Card Header | `src/components/admin/patients/PatientDossierSectionCard.tsx` | Title/subtitle wrapper `min-w-0 space-y-0.5` |
