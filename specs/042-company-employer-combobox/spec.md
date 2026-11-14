# Feature Specification: Dynamic Multi-Locale Companies Catalog, Employer Combobox & Settings CRUD (Feature 042)

**Feature Branch**: `042-company-employer-combobox`  
**Created**: 2026-11-08  
**Status**: Ready for Implementation  
**Input**: User request: `want "جهة العمل / الشركة التابع لها" to have defult lis tof most ocoom comany, allow quick create from input liek we do with poatients, allwo free type oto fitler results and allwo custom add /speckit-plan, what about multi local and onlien if user is onlien subsritpioa nd comapnied in saudi, dyniac scalasnel archoiture for comapies, multinational multi branch, and also plan view in settign for mamanging CRUD compaonies /speckit-plan /speckit-tasks`

---

## Executive Summary
This feature establishes a dynamic, multi-locale, scalable corporate employer architecture for `Nutrishift-Portal`:
1. **Multi-Locale Regional Catalogs**: Curated employer catalogs for **Egypt (`EG`)**, **Saudi Arabia (`SA`)**, and **Multinational/Global (`GLOBAL`)**, automatically prioritizing the patient's country context (from phone dial code or selected country) during online subscription or clinic registration.
2. **Multinational & Multi-Branch Support**: Hierarchical modeling of parent groups, country subsidiaries, and operational branches/workplaces (e.g., *Vodafone Egypt - Smart Village*, *Saudi Aramco - Riyadh Branch*), persisting into `Patient.custom_job_company` without schema friction.
3. **Smart Employer Combobox (`JobCompanyCombobox`)**: Keyboard-accessible searchable combobox in `QuickPatientCreateDialog` and patient forms, supporting real-time Arabic normalization, free-type preservation, and instant inline quick-create (`+ إضافة "[query]" كجهة عمل جديدة`).
4. **Settings Administration View (`/admin/settings/companies`)**: Full CRUD management dashboard in Clinic Settings allowing administrators to browse, search, add, edit, and deactivate custom and corporate employers along with their branches.

---

## User Scenarios & Testing *(mandatory)*

### User Story 1 - Multi-Country Patient Intake & Dynamic Defaulting (Priority: P1)
As a clinic receptionist or online patient subscribing from Egypt or Saudi Arabia, when I focus "جهة العمل / الشركة التابع لها", I want the combobox to automatically display the top employers of my country (e.g. Aramco/STC in KSA, Vodafone/NBE in Egypt), while still letting me search across all regions and global companies.

**Why this priority**:
Supports both physical Egyptian clinics and online/regional subscribers (especially Saudi Arabia / Gulf), giving users relevant local employers first.

**Independent Test**:
In `QuickPatientCreateDialog`, set country to Saudi Arabia (`+966`), verify Aramco/SABIC/STC appear. Switch to Egypt (`+20`), verify Vodafone/Banque Misr/Petrojet appear.

**Acceptance Scenarios**:
1. **Given** a patient with Saudi phone number `+966...`, **When** the employer combobox is opened, **Then** Saudi employers (Aramco, SABIC, STC, Al Rajhi, Almarai, etc.) are displayed first.
2. **Given** a patient with Egyptian phone number `+20...`, **When** the employer combobox is opened, **Then** Egyptian employers (Vodafone, NBE, CIB, Petrojet, etc.) are displayed first.
3. **Given** any country context, **When** the user types an international brand (e.g. "Google", "Unilever"), **Then** matching multinational companies appear in results.

---

### User Story 2 - Real-Time Filtering & Arabic Normalization (Priority: P1)
As a front-desk operator, when I type an employer name in Arabic or English with varying hamzas or prefixes (e.g., "اهلي", "CIB", "ارامكو", "سابك"), I want the list to dynamically filter in real-time, matching regardless of diacritics or alef letter forms.

**Why this priority**:
Eliminates search frustration caused by Arabic alef variations (`أ / إ / آ / ا`) and taa marbuta (`ة / ه`).

**Independent Test**:
Type "ارامكو" without hamza; verify "أرامكو السعودية (Saudi Aramco)" is returned. Type "اهلي"; verify "البنك الأهلي المصري" or "البنك الأهلي السعودي" matches.

**Acceptance Scenarios**:
1. **Given** input "ارامكو", **When** filtered, **Then** "أرامكو السعودية" matches.
2. **Given** input "stc", **When** filtered, **Then** "شركة الاتصالات السعودية (STC)" matches.
3. **Given** keyboard navigation, **When** pressing Arrow keys and Enter, **Then** the highlighted company is selected.

---

### User Story 3 - Quick-Create from Input & Free-Type Tolerance (Priority: P1)
As a receptionist registering a patient from a new company not in the catalog, I want to quickly create that company directly from the input via a single click/Enter (`+ إضافة "[الاسم]" كجهة عمل جديدة`), or simply leave the field with my typed text preserved.

**Why this priority**:
Zero operational blockers; receptionists are never prevented from completing patient registration because a company is missing.

**Independent Test**:
Type "مستشفى الموسى التخصصي", click "+ إضافة 'مستشفى الموسى التخصصي' كجهة عمل جديدة", verify it is selected and saved to custom companies.

**Acceptance Scenarios**:
1. **Given** a non-matching query "شركة الشروق للتوزيع", **When** typed, **Then** an option `+ إضافة "شركة الشروق للتوزيع" كجهة عمل جديدة` appears.
2. **Given** the user clicks quick-create, **When** triggered, **Then** the company is selected and added to custom companies for immediate reuse.
3. **Given** the user types free text and blurs the input without clicking "+ إضافة", **When** blur occurs, **Then** the typed text is retained as the form's `jobCompany`.

---

### User Story 4 - Multinational & Multi-Branch Workplace Selection (Priority: P2)
As a receptionist registering an employee of a large multi-branch company (e.g., Vodafone Egypt or Saudi Aramco), I want to optionally select or specify their branch/workplace (e.g., "القرية الذكية", "المعادي", "الظهران", "الرياض"), so that corporate agreements and logistics can track work sites.

**Why this priority**:
Corporate wellness programs and corporate billing contracts frequently require branch-level tracking for billing and reporting.

**Independent Test**:
Select "فودافون مصر", select branch "القرية الذكية", and verify the combined value "فودافون مصر - القرية الذكية" is recorded.

**Acceptance Scenarios**:
1. **Given** a selected company with branches, **When** branches are available, **Then** optional branch pills/selector appear.
2. **Given** branch "القرية الذكية" is picked, **When** form saves, **Then** `Patient.custom_job_company` is stored as `"فودافون مصر - القرية الذكية"`.

---

### User Story 5 - Settings Administration CRUD View for Companies (Priority: P2)
As a clinic administrator or operations manager, I want a dedicated management page in Clinic Settings (`/admin/settings/companies`) to view all system presets and custom employers, search, add new corporate partners with branches, edit existing records, and deactivate old ones.

**Why this priority**:
Empowers clinic leadership to maintain their corporate employer partnerships, corporate discount agreements, and branch records without developer intervention.

**Independent Test**:
Navigate to `/admin/settings/companies`, view companies table with country and sector filters, add a new company with 2 branches, edit an existing company, and delete a custom company.

**Acceptance Scenarios**:
1. **Given** an admin visits `/admin/settings/companies`, **When** the page loads, **Then** a searchable, filterable table displays companies with columns: Name (Ar/En), Country, Sector, Type (Preset/Custom), Branches count, and Actions.
2. **Given** the admin clicks "إضافة جهة عمل جديدة", **When** submitting the form modal, **Then** the new company and its branches are saved and immediately reflected across the system.
3. **Given** an existing custom company, **When** the admin edits its details or deactivates it, **Then** updates are persisted and reflected in the intake combobox.

---

## Edge Cases

- **Mixed Country Selection**: If a clinic has an active Egyptian branch but a patient inputs a Saudi or UAE mobile number, the combobox adapts its priority default based on the patient's individual country code while maintaining access to all catalogs.
- **Accidental Duplicate Names**: When adding a company in Settings or quick-creating in the combobox, matching names trigger a confirmation prompt or highlight the existing record.
- **Branch Deletion Safeguard**: Deleting a branch does not corrupt existing patient records where the branch string was historically saved.
- **Offline / Session Resiliency**: If ERPNext is unreachable during quick intake, custom additions persist in client local storage so front-desk registration is never disrupted.

---

## Requirements *(mandatory)*

### Functional Requirements

- **FR-001**: System MUST organize company catalogs modularly in `src/config/companies/` supporting Egypt (`EG`), Saudi Arabia (`SA`), and Multinational (`GLOBAL`).
- **FR-002**: System MUST provide a Country-Aware Catalog Resolver that returns prioritized company lists matching a given `countryCode` (e.g. `'EG' | 'SA' | 'GLOBAL'`).
- **FR-003**: System MUST support hierarchical company modeling with optional branches (`CompanyBranch[]`) and parent groups (`parentCompanyId`).
- **FR-004**: System MUST provide `JobCompanyCombobox` supporting real-time Arabic and English search normalization.
- **FR-005**: Combobox MUST allow Quick-Create from input: `+ إضافة "[query]" كجهة عمل جديدة`.
- **FR-006**: Combobox MUST preserve free-typed text on blur and form submission.
- **FR-007**: System MUST provide a dedicated Settings nested route `/admin/settings/companies` with a `CompaniesManagementView` for full CRUD operations.
- **FR-008**: Settings view MUST allow filtering by country (`All`, `EG`, `SA`, `GLOBAL`) and sector, and searching across names and branches.
- **FR-009**: QuickPatientCreateDialog MUST integrate `JobCompanyCombobox` with automatic country detection from phone dial code and address.
- **FR-010**: All UI copy MUST be centralized in `src/copy/companies.ts` adhering to the No Hardcoded Values rule.