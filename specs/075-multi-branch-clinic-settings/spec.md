# Feature Specification: Multi-Branch Clinic Settings Architecture

**Feature Identifier**: `075-multi-branch-clinic-settings`  
**Target Release**: Nutrishift Clinic Portal v1.2  
**Domain**: Administration / Settings & Operations  
**Date**: 2026-11-15  

---

## 1. Executive Summary & Problem Statement

Currently, Nutrishift Portal collapses clinic configuration into a single flat form (`ClinicProfileForm.tsx`) under `/admin/settings/general`. This form mixes **Organization-level** corporate data (Legal Name, Commercial Register, Tax ID, Currency) with a single string representing the clinic branch (`defaultClinicBranch: 'NutriShift Main Clinic'`) and global operating hours.

In clinical practice, a medical healthcare provider operates as **one single legal organization** (ERPNext `Company`) with **multiple physical clinic branches** (e.g., Maadi, Mohandessin, New Cairo). These branches:
1. Are **NOT** separate tenants and are **NOT** separate companies.
2. Share the master patient directory, catalog of services, official price lists, and clinical staff.
3. Require their own physical address, branch operating hours (doors open/close), examination rooms (`Healthcare Service Unit`), waiting room TV screens, and cashier shift drawers (`DailyShiftCloseout`).

This feature refactors the settings architecture to cleanly separate Organization settings from Branch settings, introduces a dedicated App Router nested sub-route `/admin/settings/branches`, and provides an interactive branch context switcher for clinic staff.

---

## 2. User Stories & Acceptance Criteria

### User Story 1 (US1): Corporate Organization Settings Isolation
**As an** Administrator or Clinic Owner,  
**I want** the `/admin/settings/general` page to focus purely on the legal, commercial, and brand identity of the headquarters organization,  
**So that** corporate governance is cleanly separated from local facility logistics.

- **Acceptance Criteria**:
  - `AC1.1`: `/admin/settings/general` displays fields strictly for Organization Identity: Legal Name, Commercial Register, Tax Card ID, Unified Hotline, Master WhatsApp, Support Email, Website, and Brand Assets (Logo, Favicon).
  - `AC1.2`: Removes misplaced branch-specific operating hours and single-branch text input from the general organization form.
  - `AC1.3`: Persists changes through `updateClinicProfileAction` and synchronizes non-destructively with ERPNext `Company` and `nutrishift_clinic_defaults` Note.

---

### User Story 2 (US2): Multi-Branch Management View (`/admin/settings/branches`)
**As a** Clinic Operations Manager,  
**I want** a dedicated `/admin/settings/branches` management view with full CRUD capabilities,  
**So that** I can configure and manage multiple clinic locations, their operating schedules, and examination rooms.

- **Acceptance Criteria**:
  - `AC2.1`: A new sub-route `/admin/settings/branches` is registered in `SettingsNavTabs.tsx` under the "إعدادات المنشأة والتشغيل" group.
  - `AC2.2`: Displays a responsive grid/list of all configured clinic branches, highlighting the Primary HQ branch, status badges (Active/Inactive), operating hours, address, and room count.
  - `AC2.3`: An interactive dialog (`BranchFormDialog`) allows adding or editing a branch with:
    - Branch Name (Arabic & English) and short alphanumeric code (e.g. `MDI`, `MHD`).
    - Physical Address, City, Governorate, Google Maps URL, and direct reception phone.
    - Operating schedule: Days open, doors opening time (e.g. `09:00`), and doors closing time (e.g. `21:00`).
    - List of examination rooms & InBody units (mapped to ERPNext `Healthcare Service Unit`).
    - Optional ERPNext Cost Center assignment (e.g. `Physical Clinic Operations - Maadi - NS`).
  - `AC2.4`: Admins can designate one branch as `isPrimary: true`, which automatically sets the fallback `defaultClinicBranch` for legacy consumers.

---

### User Story 3 (US3): Interactive Global Branch Switcher
**As a** Receptionist or Doctor moving between branches,  
**I want** to easily see and switch my active operating branch in the admin top bar,  
**So that** bookings, queue calls, and daily closeouts automatically default to the physical clinic I am currently working at.

- **Acceptance Criteria**:
  - `AC3.1`: The start pill in `AdminTopBarStartPills.tsx` (`الفرع: [اسم الفرع]`) becomes an interactive dropdown menu listing all active branches.
  - `AC3.2`: Selecting a branch updates the staff session/cookie context without requiring a full page re-authentication.
  - `AC3.3`: Desk-level views (`/admin/clinic-care/sessions`, `/admin/appointments`, and `/admin/financial/closeout`) immediately reflect the chosen branch.

---

## 3. Non-Functional Requirements (NFR)

- **NFR-001 (Fail Loud)**: All server actions for branch creation, update, and deletion must strictly return `{ success: true }` or an explicit error string. No silent rollbacks.
- **NFR-002 (Backward Compatibility)**: Existing consumers relying on `defaults.defaultClinicBranch` must continue to function without disruption by defaulting to the primary branch.
- **NFR-003 (Performance)**: Branch listings must be cached in Redis alongside `clinic:defaults` with sub-millisecond retrieval overhead.
- **NFR-004 (Accessibility & Localization)**: Full RTL support, high contrast badges, and 100% Arabic localization in `src/copy/settings.ts`.
