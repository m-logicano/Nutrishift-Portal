# Research & Technical Decisions: Patient Profile Data Tab Separation & Instant Navigation

**Feature**: `078-patient-profile-data-tab-instant-nav`  
**Date**: 2026-11-18  
**Spec**: [spec.md](spec.md)

---

## Research Summary

Verified directly against bundled Next.js 16.4.3 documentation inside `node_modules/next/dist/docs/`:
- `01-app/03-api-reference/05-config/01-next-config-js/staleTimes.md`
- `01-app/03-api-reference/02-components/link.md`
- `01-app/03-api-reference/04-functions/use-link-status.md`

---

## Decision Log

### 1. Separating `البيانات` (Tab 1) and `المواعيد` (Tab 2)

- **Decision**: Make `/admin/patients/[id]` (`page.tsx`) exclusively the **`البيانات`** (Patient Data) view rendering `PatientFullDossierCards` in a balanced 2-column grid, and move Appointments + Visit KPIs to a dedicated nested route `/admin/patients/[id]/appointments` (`appointments/page.tsx`) as Tab 2 (**`المواعيد`**).
- **Rationale**:
  - Directly satisfies user requirement ("patient data should be first tab separated from current appointment tab — البيانات").
  - Strictly strengthens Architectural Error #001 compliance: `/admin/patients/[id]` now fetches **only** `getPatientProfile(patientId)` (already cached & deduplicated with `layout.tsx`), eliminating both `getPatientAppointments` and `assessmentDispatchRepository.findSummariesByAppointmentIds` from the initial profile landing path.
  - Gives both views full-width breathing room (2-column dossier grid on `البيانات`, full-width KPI strip + visit timeline on `المواعيد`).
- **Alternatives Considered**:
  - *In-page client tabs (`?tab=data` / `?tab=appointments`) on `/admin/patients/[id]`*: Rejected — violates Architectural Error #001 Rule 1 (`PatientDoc` and `AppointmentDoc` are distinct domain entities/ledgers) and would still overfetch appointments whenever staff only wants patient data.

---

### 2. Instant Nested-Route Navigation Strategy (Next.js 16)

- **Decision**: Combine three official Next.js 16 mechanisms:
  1. **Route-level `loading.tsx`** (`src/app/admin/patients/[id]/loading.tsx`): Allows Next.js to perform an immediate client-side transition on click without blocking on the outgoing segment.
  2. **Full RSC Prefetching (`prefetch={true}`) + `scroll={false}`** on all 8 `<Link>` entries in `PatientProfileNav.tsx`: Per Next.js 16 `staleTimes.md`, setting `prefetch={true}` prefetches the full dynamic RSC payload (not just the loading shell) and caches it in the Client Router Cache for the `static` period (180s), making tab clicks genuinely 0ms instant once prefetched, while `scroll={false}` preserves the user's vertical scroll position below the executive header.
  3. **`experimental.staleTimes: { dynamic: 30, static: 180 }`** in `next.config.ts`: Overrides Next.js 15/16's `dynamic: 0` default so navigating back and forth between already-visited tabs reuses the cached client segment immediately without re-running ERPNext queries on every toggle.
- **Rationale**:
  - Keeps 100% of App Router nested-route benefits (bookmarkable URLs, middle-click multi-window workflows, Server Component streaming, isolated data fetching) while delivering client-tab-like responsiveness.
  - Mutations via Server Actions (`revalidateTag` / `revalidatePath`) and `router.refresh()` continue to bust the Client Router Cache immediately.
- **Alternatives Considered**:
  - *Collapsing all 8 sections into a monolithic client tab shell fetching all 7 ledgers upfront*: Rejected — explicitly prohibited by Architectural Error #001 (causes heavy ERPNext/DB waterfalls, huge client bundle, breaks bookmarking/side-by-side windows, and slows initial open by 5–7x).
  - *`prefetch={false}` with only `useLinkStatus` spinner*: Rejected — per `use-link-status.md`, Next.js itself states: *"Prefer route-level fallbacks with `loading.js`, and prefetching for instant transitions."*

---

### 3. `PatientFullDossierCards` Layout Flexibility

- **Decision**: Add an optional `layout?: 'grid' | 'stack'` prop (defaulting to `'grid'`) on `PatientFullDossierCards.tsx` rendering `grid grid-cols-1 lg:grid-cols-2 gap-5 items-start` for `'grid'` and `space-y-5` for `'stack'`.
- **Rationale**:
  - On the dedicated `البيانات` full-width page, a 2×2 grid displays Personal & Demographics + Clinical Background in the top row and Insurance Coverage + Subscription & Family Account in the bottom row — eliminating excessive vertical scrolling and filling the 1440px admin workspace cleanly.
  - Preserves existing `PatientFullDossierCards.test.tsx` compatibility with zero breaking changes.
