# InBody Report View Modal & Table Action Split — Short Design

**Size:** Small change  
**Date:** 2026-11-26  

## Intent & Why
In `PatientInBodyHistoryTable`, clicking **View Report** (`عرض التقرير` / `View Report`) currently navigates straight to `/admin/services/reports/[reportId]/review`, which is the full verification/edit workspace (`DocumentExtractionReview`). Clinicians inspecting a patient's longitudinal InBody ledger need a fast, read-only view modal by default, with an explicit **Edit** action kept separate.

## Goals, Non-Goals & Anti-Goals
- **Goals:**
  - Clicking the **View** icon (`Eye`) in `PatientInBodyHistoryTable` opens a read-only **InBody Report View Modal** showing categorized clinical metrics.
  - Table row actions provide a compact **View** (`Eye` icon) button and a separate **Edit** (`Pencil` icon) link to `/admin/services/reports/[reportId]/review`, each showing its full localized label on hover.
  - Inside the View Modal, provide an **Edit** button/link to `/admin/services/reports/[reportId]/review`, a **Print Report** trigger (reusing `InBodyReportPrintDialog`), and a link/preview trigger if a source document (`documentId`) is attached.
- **Non-Goals:**
  - No changes to the clinic-wide `/admin/services/reports` verification queue (`Review / Verify` remains the primary action there).
  - No inline editing inside the View Modal and no backend schema or API changes.
- **Anti-Goals:**
  - Do not duplicate metric grouping, reference-range tooltips, or print-layout logic; reuse `groupAndSortFieldsByCategory`, `BilingualFieldLabel`, `INBODY_H30_BASIC_TEMPLATE` / `INBODY_H40_BASIC_TEMPLATE`, and `InBodyReportPrintDialog`.
  - Do not hardcode English/Arabic UI strings or use dark modal themes; follow Nutrishift's light clinical theme (`#1C3B2B` / `#C59B48` / `bg-white`) and `src/copy/diagnostics.{en,ar}.ts`.

## Constraints
- Preserve `PatientInBodyHistoryTable` backward compatibility for callers/tests that only pass `assessments` and `locale` (patient demographics passed as optional props).
- Keep the `/admin/services/reports/[reportId]/review` link present in `PatientInBodyHistoryTable` for the Edit action (also relied upon by existing tests).
- Icon-only View/Edit actions must remain accessible (`aria-label`, `title`, and Radix `HoverCard` tooltip via portal so table `overflow-x-auto` never clips the hover text).

## Approaches Considered
1. **Approach A — Categorized Clinical Metrics Modal + Edit links to `/review` (Chosen):** Reuses `groupAndSortFieldsByCategory`, `METRIC_CATEGORY_STYLES`, `BilingualFieldLabel` (with clinical reference-range hover cards), `InBodyReportPrintDialog`, and links Edit to `/admin/services/reports/[reportId]/review`. Best clinical readability with zero duplicated edit/sync logic.
2. **Approach B — Printable Sheet Preview inside Modal:** Embeds `InBodyPrintableDocument` directly inside the modal. Rejected because it loses categorized color-coded metric cards, reference-range hover interpretations, and source scan access.

## Key Design Decisions (User-Confirmed)
- **Table Row Actions:** `Eye` icon button (opens View Modal) + `Pencil` icon link (opens `/admin/services/reports/[reportId]/review`), both revealing full localized labels on hover, alongside existing Pin/Unpin baseline controls.
- **View Modal Content:** Read-only categorized metrics cards (core + extended H40 metrics merged from `PatientInBodyAssessmentRecord` and `extendedMetricsJson`, with human-readable symmetry labels), capture/device/verifier header metadata, optional source document link (`documentId`), Print button, and Edit button inside the modal.

## Left to the Builder
- Exact JSX layout and spacing within the Nutrishift light clinical modal standard, helper decomposition (`<= 20` lines per function, `strict: true`, no `any`), bilingual copy keys in `diagnostics.en.ts` / `diagnostics.ar.ts`, and unit/render tests.
