# Research & Architectural Review: Multi-Branch Settings Architecture

**Feature Identifier**: `075-multi-branch-clinic-settings`  
**Date**: 2026-11-15  
**Author**: Antigravity Assistant  

---

## 1. Architectural Decisions & Trade-Offs

### Decision 1: App Router Nested Sub-Route (`/admin/settings/branches`) vs In-Page Tabs
- **Options Evaluated**:
  1. *Option A (In-Page Tabs within `/admin/settings/general`)*: Adding tabs inside the general settings view for "Organization" and "Branches".
  2. *Option B (Nested Sub-Route `/admin/settings/branches`)*: Creating a standalone first-class App Router nested route alongside `/admin/settings/general`.
- **Decision**: **Option B**.
- **Rationale**:
  - Strictly mandated by Repository Rule: `🔴 Nested Routes Over Query Tabs for Independent Views` and Constitution Principle V.
  - Organization data and Branch data represent two distinct business domains.
  - Separate sub-routes allow direct deep linking (e.g. sharing `/admin/settings/branches` with a facilities manager), independent Server Component streaming, and zero overfetching.

---

### Decision 2: Multi-Branch Data Modeling in `ClinicDefaults` vs Standalone MariaDB Table
- **Options Evaluated**:
  1. *Option A (Direct MariaDB Table `clinic_branches`)*: Creating a new SQL migration table for physical branches.
  2. *Option B (Embedded `branches` in `ClinicDefaultsSchema` persisted in ERPNext `Note` + Redis)*: Expanding the existing centralized clinic defaults JSON schema stored in ERPNext Note `nutrishift_clinic_defaults` and cached in Redis.
- **Decision**: **Option B** (with optional ERPNext `Healthcare Service Unit` synchronization).
- **Rationale**:
  - Clinic branches for a single medical organization rarely exceed 5–20 facilities.
  - The portal already has a robust 4-tier caching and persistence pipeline for `ClinicDefaults` (Redis <1ms -> Next.js cache -> ERPNext REST Note -> Auto bootstrap).
  - Storing branches in `ClinicDefaults.branches` eliminates unnecessary database migrations while keeping settings synchronized across distributed server instances.
  - Examination rooms within branches link non-destructively to ERPNext `Healthcare Service Unit` records.

---

### Decision 3: Backward Compatibility with Legacy `defaultClinicBranch`
- **Options Evaluated**:
  1. *Option A (Immediate Breaking Replacement)*: Remove `defaultClinicBranch` and require all consumers to query `branches`.
  2. *Option B (Virtual Derived Property / Dual-Write)*: Maintain `defaultClinicBranch` in `ClinicDefaultsSchema` as the name of the `isPrimary: true` branch.
- **Decision**: **Option B**.
- **Rationale**:
  - Multiple existing views (`AppointmentsCalendarView.tsx`, `AdminTopBarContextPills.tsx`, `QuickAppointmentDialog.tsx`, `closeout/page.tsx`) consume `defaultClinicBranch`.
  - Violating non-negotiable rule `🔴 No Backward Compatibility Without Authorization`: Any breaking change requires written authorization.
  - By synchronizing `defaultClinicBranch = primaryBranch.nameAr`, legacy consumers work without disruption while modern views consume the full `branches: ClinicBranch[]` catalog.

---

### Decision 4: Interactive Branch Context Switcher in the Admin Shell
- **Options Evaluated**:
  1. *Option A (Cookie-Based Workspace Context)*: The top-bar pill displays an interactive Radix Dropdown. Selecting a branch sets a lightweight HTTP-only cookie (`nutrishift_active_branch_id`).
  2. *Option B (URL Query Param `?branch=...` on Every Link)*: Appending `?branch=...` to all admin URLs.
- **Decision**: **Option A** with cookie + server action `setActiveBranchAction`.
- **Rationale**:
  - Seamless navigation across pages without ugly URL pollution.
  - Works transparently with Next.js Server Components via `cookies().get('nutrishift_active_branch_id')`.
  - Defaults to the Primary branch if no cookie is set.
