# Feature Specification: Reorganization of General Clinic Settings into Domain-Driven Nested Views & Detection of Missing Settings Views

**Feature ID**: 029  
**Feature Branch**: `029-clinic-settings-reorg`  
**Created**: 2026-11-06  
**Status**: In Planning  
**Target Surfaces**:
- `src/app/admin/settings/` (Next.js App Router Nested Routes)
  - `layout.tsx` (Sub-navigation header with categorized domain groups)
  - `page.tsx` → Redirects or serves `/admin/settings/general` (Clinic Profile & Facility)
  - `general/` (Clinic Profile, Branding, Legal, Contact, Operating Hours)
  - `queue-display/` (Queue Timing, Adaptive Delay Telemetry, TV Signage & Marquee Announcements)
  - `currencies/` (Currencies, FX Rates, Rounding & Financial Policies)
  - `booking-policies/` (Intake Defaults, Online Booking Rules, Cancellation Windows)
  - `privileges/` (Roles & Permissions Matrix - existing)
  - `staff/` (Staff Accounts & Roles - existing)
  - `holidays/` (Official Holidays - existing)
  - `audit/` (Security Audit Log - existing)
  - `integrations/` (External Services, ERPNext, Redis, Gateways Health)
  - `system/` (JSON Config Viewer, Cache Eviction, ERPNext Note Diagnostics)
- `src/components/admin/settings/` (Domain-focused, decoupled UI components)
- `src/components/admin/AdminSidebar.tsx` (Structured settings navigation groups)
- `src/modules/admin/clinic-settings.ts` (Extended schemas for clinic profile & policies)
- `src/copy/settings.ts` (Bilingual Arabic/English localization strings)

---

## 1. Executive Summary & Problem Statement

### 1.1 The Problem
In the Nutrishift Admin Portal, the **"الإعدادات العامة للعيادة" (General Clinic Settings)** had become an overloaded, monolithic surface:
1. **Unrelated Concerns Dumped on a Single Page**:
   - `ClinicSettingsForm` combined branch name and facility doors open/close hours with complex queue timing algorithms (e.g., adaptive pacing multipliers, 4th-in-queue projection ranks), alongside a modal trigger for TV display notes.
   - `CatalogConfigPanel` (allowed/excluded item groups, subscription packages) and `PractitionerCommissionPanel` (doctor commission contracts) were dumped at the bottom of the general settings page, despite the existence of dedicated Catalog (`/admin/catalog/*`) and Financial Hub (`/admin/financial/*`) sections.
   - A raw JSON schema inspector was hardcoded at the bottom of the page, cluttering the view for clinic managers.
2. **Missing Essential Settings Views**:
   Comparing Nutrishift with full-fledged healthcare platforms (including the reference codebase `mdiprove-local`), key operational settings views were missing:
   - **Clinic Profile & Branding**: Clinic logo, favicon, legal company name, commercial registration/tax ID, phone, WhatsApp, official email, physical address, and GPS coordinates.
   - **Waiting Room & Digital Signage Management**: A dedicated full-screen manager for TV marquee text, ticker speed, announcements CRUD with categories (urgent, guideline, medical, schedule), and chime sound preferences.
   - **Currencies & Multi-Currency FX Rates**: Centralized management of accepted currencies (EGP, USD, SAR, AED, EUR), exchange rates, and decimal precision.
   - **Booking & Appointment Policies**: Clear rules for online booking cancellation cut-off, rescheduling horizons, slot hold durations, and auto-confirmation behavior.
   - **System Integrations & Diagnostics**: Centralized visibility into ERPNext REST connection, Redis cache/locks, Payment gateways, and Communication providers.
3. **Flat and Confusing Navigation**:
   The tab bar in `SettingsNavTabs.tsx` only presented 5 flat items without visual hierarchy, and the sidebar listed all settings under a single flat dropdown.

### 1.2 The Goal
1. **Decompose the monolithic `/admin/settings`** into clean, domain-driven nested sub-routes adhering to the Non-Negotiable rule: **Nested Routes Over Query Tabs for Independent Views**.
2. **Reorganize into 4 logical settings categories**:
   - **الهوية والتشغيل (Identity & Facility Operations)**: Profile, Working Hours, Booking Policies.
   - **صالة الانتظار والشاشات (Wait Room & Digital Signage)**: Queue Timing, Telemetry, TV Marquee Announcements.
   - **المالية والعملات (Finance & Currencies)**: Base currency, Supported currencies, FX exchange rates, Financial closeout rules.
   - **الطاقم والصلاحيات (Staff & Access Control)**: Privileges matrix, Staff directory, Holidays calendar.
   - **الأمان والتكاملات (Security & Integrations)**: Audit trail, Gateways health, System diagnostics.
3. **Build the missing views** and relocate out-of-place panels (such as Catalog filtering and Doctor commissions) to their proper domains or dedicated sub-views.

---

## 2. User Scenarios & Acceptance Criteria

### User Story 1 - Clinic Profile & Facility Identity (Priority: P1)
**As a** Clinic Operations Director,  
**I want** a dedicated "الملف التعريفي للعيادة" view (`/admin/settings/general` or `/admin/settings/profile`),  
**So that** I can manage clinic branding (logo, favicon), legal names, tax IDs, official contact numbers, physical address, and facility doors opening/closing hours in one place without seeing queue algorithms or raw JSON code.

#### Acceptance Scenarios:
1. **Given** an admin navigates to `/admin/settings/general`, **When** the page loads, **Then** they see organized sections: Clinic Profile (Name, English Name, Legal Name, Commercial Reg), Contact Details (Phone, WhatsApp, Email, Address, Maps Link), and Facility Operating Schedule (Working Days, Doors Open/Close).
2. **Given** the admin updates the clinic contact phone and address, **When** clicking "Save Profile", **Then** the updates are validated via Zod, persisted non-destructively to the ERPNext Note/Company record, cached in Redis, and an audit log entry is recorded.
3. **Given** invalid phone format or missing required fields, **When** attempting to save, **Then** field-level validation errors are displayed immediately (Fail Loud).

---

### User Story 2 - Dedicated Waiting Room & TV Digital Signage Studio (Priority: P1)
**As a** Reception Supervisor,  
**I want** a dedicated "صالة الانتظار والشاشات" view (`/admin/settings/queue-display`),  
**So that** I can configure queue pacing algorithms, doctor delay alert thresholds, and manage live TV marquee announcements directly in a structured table (add, edit, toggle active, reorder, delete) without opening nested modals or leaving the settings hub.

#### Acceptance Scenarios:
1. **Given** an admin visits `/admin/settings/queue-display`, **When** the view renders, **Then** it displays:
   - Queue Timing & Adaptive Doctor Delay Telemetry (projection window rank, delay threshold, turnaround buffer, adaptive pacing factor toggle).
   - Marquee Ticker Settings (title, scroll speed in seconds).
   - Announcements Management Table with active toggle, priority, category badge (guideline, medical, schedule, urgent), and direct Edit/Delete actions.
   - Waiting room instructions (`publicViewNotes`).
2. **Given** an admin adds a new urgent announcement for patients, **When** submitting, **Then** it immediately validates, saves to Redis and ERPNext, and updates the live TV display ticker.
3. **Given** an admin clicks "Open TV Display", **When** clicked, **Then** it opens `/display/queue` in a new tab.

---

### User Story 3 - Currencies & FX Rates Management (Priority: P2)
**As an** Accountant / Clinic Financial Officer,  
**I want** a dedicated "العملات وأسعار الصرف" view (`/admin/settings/currencies`),  
**So that** I can manage clinic base currency, active transaction currencies (EGP, USD, SAR, AED, EUR), update exchange rates (EGP to USD, EGP to SAR), and set decimal rounding policies without searching through catalog item groups.

#### Acceptance Scenarios:
1. **Given** an admin navigates to `/admin/settings/currencies`, **When** the page loads, **Then** they see the organization base currency (synced from ERPNext Company), a table of active currencies with symbols, and an editable FX exchange rates matrix.
2. **Given** an admin updates the EGP/USD rate, **When** saving, **Then** the new rate is validated (must be positive), persisted, and invalidates the cached conversion rate used in billing calculations.

---

### User Story 4 - Booking & Appointment Policies (Priority: P2)
**As a** Head of Reception,  
**I want** a dedicated "سياسات وقواعد الحجز" view (`/admin/settings/booking-policies`),  
**So that** I can define appointment intake presets (default gender, nationality, customer group), default consultation duration, slot intervals, advance booking horizons, and patient cancellation cut-off rules.

#### Acceptance Scenarios:
1. **Given** an admin opens `/admin/settings/booking-policies`, **When** viewing the parameters, **Then** they can configure:
   - Default service duration (minutes) & slot intervals (minutes).
   - Patient intake defaults (Sex, Country, Customer Group).
   - Cancellation & rescheduling cut-off window (hours before appointment).
   - Redis temporary slot hold timeout (minutes).
2. **Given** a receptionist tries to set a negative duration or invalid timeout, **When** submitting, **Then** strict Zod validation rejects it and highlights the field.

---

### User Story 5 - System Integrations, Gateways & Health Diagnostics (Priority: P3)
**As a** System Administrator / Technical Lead,  
**I want** dedicated views for "بوابات الربط والتكاملات" (`/admin/settings/integrations`) and "التشخيص وملف التكوين" (`/admin/settings/system`),  
**So that** I can verify external service health (ERPNext REST API, Redis cluster, payment gateways, WhatsApp/Twilio providers) and inspect the raw JSON schema / purge Redis caches without cluttering the daily operational views.

#### Acceptance Scenarios:
1. **Given** an admin opens `/admin/settings/integrations`, **When** the page renders, **Then** it shows live status indicators for ERPNext API, Redis, and provides quick navigation pills to Communications Providers (`/admin/communications/providers`) and Payment Gateways.
2. **Given** an admin opens `/admin/settings/system`, **When** viewing the page, **Then** it renders the read-only JSON config viewer with a "Re-sync from ERPNext" action button and cache flush controls.

---

### User Story 6 - Redesigned Categorized Navigation (Priority: P1)
**As any** Admin Portal user,  
**I want** the settings navigation tabs (`SettingsNavTabs`) and sidebar (`AdminSidebar`) to present a clear, two-level categorized hierarchy,  
**So that** I can quickly find the exact settings view I need without cognitive overload.

#### Acceptance Scenarios:
1. **Given** an admin is inside any `/admin/settings/*` route, **When** looking at the top navigation, **Then** tabs are cleanly grouped or pill-badged by domain:
   - **عام**: هوية العيادة (`/general`), سياسات الحجز (`/booking-policies`), صالة الانتظار (`/queue-display`), العملات (`/currencies`).
   - **الطاقم والصلاحيات**: الصلاحيات (`/privileges`), الطاقم (`/staff`), العطلات (`/holidays`).
   - **النظام والأمان**: سجل الأمان (`/audit`), بوابات الربط (`/integrations`), ملف التكوين (`/system`).
2. **Given** the current URL matches an active sub-route, **When** rendered, **Then** that tab is distinctly highlighted with active state styling.

---

## 3. Architecture & Separation of Concerns

### 3.1 Route Hierarchy
```text
src/app/admin/settings/
├── layout.tsx                    # Top-level settings layout with domain-grouped nav pills
├── page.tsx                      # Server redirect to /admin/settings/general
├── general/
│   └── page.tsx                  # Clinic Profile, Branding, Legal, Operating Hours
├── queue-display/
│   └── page.tsx                  # Queue Timing, Telemetry, TV Announcements CRUD
├── currencies/
│   └── page.tsx                  # Base Currency, Multi-Currencies, FX Rates
├── booking-policies/
│   └── page.tsx                  # Intake presets, slot rules, cancellation horizons
├── privileges/
│   └── page.tsx                  # Existing Dynamic Roles & Privileges Matrix
├── staff/
│   └── page.tsx                  # Existing Staff Accounts & Role Manager
├── holidays/
│   └── page.tsx                  # Existing Official Holidays Calendar
├── audit/
│   └── page.tsx                  # Existing Security Audit Viewer
├── integrations/
│   └── page.tsx                  # External Gateways & Service Health Status
└── system/
    └── page.tsx                  # Raw JSON Schema, ERPNext Note Cache Re-sync
```

### 3.2 Non-Negotiable Rules Adherence
- **Fail Loud**: Strict Zod boundary validation on all updates; server actions return `{ success: false, error: '...' }` with complete error context.
- **No Hardcoded Values**: All strings, labels, and copy reside in `src/copy/settings.ts`; default bounds in `src/config/`.
- **Nested Routes Over Query Tabs**: Every distinct settings domain gets its own Next.js route URL (`/admin/settings/queue-display`, etc.) allowing direct bookmarking and independent Server Component data fetching.
- **Components vs Views Separation**: Page files in `app/admin/settings/*/page.tsx` compose domain view components, keeping reusable inputs/cards in `src/components/ui/` and feature forms in `src/components/admin/settings/`.
