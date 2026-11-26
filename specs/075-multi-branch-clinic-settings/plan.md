# Implementation Plan: Multi-Branch Clinic Settings Architecture

**Feature Identifier**: `075-multi-branch-clinic-settings`  
**Target Release**: Nutrishift Clinic Portal v1.2  
**Date**: 2026-11-15  
**Domain**: Administration / Settings & Operations  

---

## Technical Context

- **Framework**: Next.js 16 (App Router, Server Actions, PPR, `use cache`)
- **Language**: TypeScript 5.x (`strict: true`)
- **Backend / Integration**: ERPNext Healthcare v15 REST API (`/api/resource/Note`, `/api/resource/Healthcare Service Unit`, `/api/resource/Company`)
- **Cache**: Redis 6379 (`clinic:defaults`)
- **UI Library**: Tailwind CSS 4, shadcn/ui (Radix primitives, Lucide icons)
- **State / Forms**: React Hook Form, Zod v3

---

## Constitution Check

- [x] **Principle I: Fail Loud**: All server actions for branch CRUD validate with Zod and return explicit `{ success: false, error: string }` if validation fails or ERPNext is unreachable.
- [x] **Principle II: No Hardcoded Values**: All copy strings, titles, tooltips, and badges are stored in `src/copy/settings.ts`.
- [x] **Principle III: Plan Before Act**: Stating explicit plan before modifying or creating files.
- [x] **Principle IV: Non-Destructive External Integration**: Branches map non-destructively to ERPNext `Healthcare Service Unit` and `Cost Center` without altering ERPNext core schemas.
- [x] **Principle V: SOLID & Route Separation**: Dedicated App Router sub-route `/admin/settings/branches` created rather than stuffing query tabs into `/admin/settings/general`.
- [x] **Principle VI: Strict Type Safety**: Full Zod schema validation across boundary payloads (`SaveClinicBranchPayloadSchema`).
- [x] **Principle VII: Test-Driven Verification**: Automated tests for schema parsing, action execution, and top-bar switcher rendering.

---

## Affected Files

| Action | File Path | Purpose |
|---|---|---|
| **Modify** | `src/modules/admin/clinic-settings.ts` | Add `ClinicBranchSchema`, `ExaminationRoomSchema`, extend `ClinicDefaultsSchema` with `branches` array. |
| **Modify** | `src/copy/settings.ts` | Add localization copy for branches management, modal fields, room types, and switcher tooltips. |
| **Modify** | `src/components/admin/settings/SettingsNavTabs.tsx` | Register `/admin/settings/branches` under `facility` group nav items. |
| **Modify** | `src/components/admin/settings/ClinicProfileForm.tsx` | Refactor to focus purely on organization/corporate identity; remove misplaced branch fields. |
| **Create** | `src/app/admin/settings/branches/page.tsx` | Server Component route shell for branches management. |
| **Create** | `src/app/admin/settings/branches/views/BranchesManagementView.tsx` | Client view with branches grid, status indicators, room badges, and Add/Edit trigger. |
| **Create** | `src/app/admin/settings/branches/views/BranchFormDialog.tsx` | Radix Dialog for creating/editing branch details, operating schedule, and rooms. |
| **Create** | `src/actions/branches.ts` | Server actions: `saveClinicBranchAction`, `deleteClinicBranchAction`, `setActiveBranchAction`. |
| **Modify** | `src/components/admin/AdminTopBarContextPills.tsx` | Convert static branch badge into an interactive branch switcher dropdown. |
| **Create** | `src/modules/admin/__tests__/clinic-branches.test.ts` | Unit tests for branch validation, room assignment, and primary fallback resolution. |

---

## Step-by-Step Implementation Sequence

### Phase 1: Domain Schemas & Localization
1. In `src/modules/admin/clinic-settings.ts`:
   - Define `ExaminationRoomSchema` and `ClinicBranchSchema`.
   - Update `ClinicDefaultsSchema` to include `branches: z.array(ClinicBranchSchema)`.
   - Maintain dual-write logic in `updateClinicDefaults` ensuring `defaultClinicBranch` matches the `isPrimary` branch.
2. In `src/copy/settings.ts`:
   - Add `branches` to `SETTINGS_COPY.tabs` (`فروع ومقرات المنشأة`).
   - Add localized headers, modal labels, error messages, and room types.

### Phase 2: Navigation & Organization Profile Decoupling
1. In `src/components/admin/settings/SettingsNavTabs.tsx`:
   - Insert `/admin/settings/branches` into the `facility` group nav item list.
2. In `src/components/admin/settings/ClinicProfileForm.tsx`:
   - Clean up the form to contain solely Organization Legal & Identity fields (Commercial Registry, Tax ID, Corporate Legal Name, Hotline, WhatsApp, Support Email, Website, Logo).
   - Remove misplaced branch operating hours and single branch name text input.

### Phase 3: Multi-Branch Management View & Actions
1. In `src/actions/branches.ts`:
   - Implement `saveClinicBranchAction`: Validates branch payload, updates the branches list in `ClinicDefaults`, persists to ERPNext Note + Redis, and revalidates cached tags.
   - Implement `deleteClinicBranchAction`: Removes branch (guarding against deleting the primary branch).
   - Implement `setActiveBranchAction`: Sets active branch cookie for operator session.
2. In `src/app/admin/settings/branches/`:
   - Create `page.tsx` with permission check `requirePermission('admin:settings:general')`.
   - Create `BranchesManagementView.tsx` to render the branch cards grid.
   - Create `BranchFormDialog.tsx` for branch creation/editing.

### Phase 4: Interactive TopBar Branch Switcher
1. In `src/components/admin/AdminTopBarContextPills.tsx`:
   - Enhance `AdminTopBarStartPills` with a Radix DropdownMenu displaying all active branches.
   - When clicked, invokes `setActiveBranchAction` and refreshes current view context.

### Phase 5: Verification & Testing
1. Run automated test suite: `pnpm test clinic-branches`.
2. Run full quality gate: `pnpm lint && pnpm type-check && pnpm test && pnpm build`.
