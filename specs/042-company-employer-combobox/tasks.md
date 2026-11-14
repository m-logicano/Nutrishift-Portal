# Tasks: Dynamic Multi-Locale Companies, Employer Combobox & Settings CRUD (Feature 042)

**Input**: Design documents from `specs/042-company-employer-combobox/` (`spec.md`, `plan.md`, `research.md`, `data-model.md`, `contracts/company-combobox.contract.ts`, `quickstart.md`)  
**Prerequisites**: `spec.md`, `plan.md`, `data-model.md`, `contracts/company-combobox.contract.ts`

---

## Format: `- [ ] [TaskID] [P?] [Story?] Description with exact file path`

- **[P]**: Can run in parallel (independent files, no blocking dependencies)
- **[Story]**: User story identifier mapping to `spec.md` ([US1], [US2], [US3], [US4], [US5])

---

## Phase 1: Setup (Shared Infrastructure)

**Purpose**: Project initialization, types, and localization copy catalogs.

- [X] T001 Define core TypeScript interfaces and types (`CompanyDefinition`, `CompanyBranch`, `CountryCode`, `CompanySector`) in `src/config/companies/types.ts`
- [X] T002 [P] Create comprehensive localized Arabic & English copy dictionaries in `src/copy/companies.ts` (labels, search placeholders, sector names, quick-create prompts, validation messages)
- [X] T003 [P] Create Zod schemas for boundary validation (`CompanyDefinitionSchema`, `CompanyBranchSchema`, `JobCompanyInputSchema`) in `src/lib/companies/schemas.ts`

---

## Phase 2: Foundational (Blocking Prerequisites)

**Purpose**: Regional company catalogs, normalization engine, and storage gateway that ALL user stories depend on.

- [X] T004 Implement Curated Top 45+ Egyptian Companies Catalog in `src/config/companies/egypt.ts` (Telecom, Banking, Oil & Gas, Construction, Pharma, FMCG, Syndicates)
- [X] T005 [P] Implement Curated Top 35+ Saudi Arabian Companies Catalog in `src/config/companies/saudi.ts` (Aramco, SABIC, STC, Al Rajhi, Almarai, SNB, Dr. Sulaiman Al Habib, NEOM, etc.)
- [X] T006 [P] Implement Multinational Global Conglomerates Catalog in `src/config/companies/multinational.ts` (Google, Amazon, Unilever, P&G, Vodafone Group, Teleperformance)
- [X] T007 Implement Country-Aware Catalog Resolver & Registry in `src/config/companies/index.ts` (aggregating EG, SA, GLOBAL catalogs with priority fallback by `countryCode`)
- [X] T008 [P] Implement Arabic & English search normalization utility in `src/lib/companies/company-normalizer.ts` (stripping diacritics, normalizing `[أإآ]` -> `ا`, `ة` -> `ه`, `ى` -> `ي`, case-insensitive trimming)
- [X] T009 [P] Implement browser storage gateway for custom and quick-added companies in `src/lib/companies/custom-companies-storage.ts` (`nutrishift:custom_employers:v2`)

**Checkpoint**: Core catalogs, normalizer, and storage ready. User stories can proceed.

---

## Phase 3: User Story 1 - Multi-Country Patient Intake & Dynamic Defaulting (Priority: P1) 🎯 MVP

**Goal**: Automatically display the most relevant local employers (Saudi vs Egyptian) based on the patient's phone country / dial code or address when focusing "جهة العمل / الشركة التابع لها", while still providing access to global brands.

**Independent Test**: Focus combobox with `countryCode: 'SA'` -> displays Saudi employers. Change `countryCode` to `'EG'` -> displays Egyptian employers.

### Tests for User Story 1
- [X] T010 [P] [US1] Unit test for country-aware catalog resolver in `test/company-resolver.test.ts` (verifying correct priority ordering for EG, SA, and GLOBAL)

### Implementation for User Story 1
- [X] T011 [US1] Implement country detection helper in `src/lib/companies/country-detector.ts` (extracting ISO country code from phone dial codes or address governorate)
- [X] T012 [US1] Create foundational `JobCompanyCombobox` component in `src/components/admin/JobCompanyCombobox.tsx` rendering localized employer list based on `countryCode`
- [X] T013 [US1] Integrate `JobCompanyCombobox` into `src/components/admin/QuickPatientCreateDialog.tsx` passing patient `phoneCountry` / `countryCode` and binding `value={jobCompany}`

**Checkpoint**: Receptionists see relevant Egyptian or Saudi employers automatically based on the patient's phone country.

---

## Phase 4: User Story 2 - Real-Time Filtering & Arabic Normalization (Priority: P1)

**Goal**: Provide instant client-side search filtering across Arabic and English company names, aliases, and tickers, tolerating missing hamzas, varying alefs, and taa marbuta discrepancies.

**Independent Test**: Type "اهلي" -> matches "البنك الأهلي المصري" / "البنك الأهلي السعودي". Type "stc" -> matches "الاتصالات السعودية". Use keyboard arrows and Enter to select.

### Tests for User Story 2
- [X] T014 [P] [US2] Unit test for search normalization and filtering in `test/company-normalizer.test.ts` (testing alef variations, taa marbuta, English case-insensitivity, and aliases)

### Implementation for User Story 2
- [X] T015 [US2] Implement `filterCompanies` function in `src/lib/companies/company-normalizer.ts` with multi-field search and ranking
- [X] T016 [US2] Add real-time query filtering, highlight styling, and sector badges in `src/components/admin/JobCompanyCombobox.tsx`
- [X] T017 [US2] Add keyboard navigation (`ArrowDown`, `ArrowUp`, `Enter`, `Escape`) and accessible ARIA attributes in `src/components/admin/JobCompanyCombobox.tsx`
- [X] T018 [US2] Add clear (X) button action to wipe selection and reset combobox state in `src/components/admin/JobCompanyCombobox.tsx`

**Checkpoint**: Search filtering is fast (<10ms), keyboard-friendly, and handles all Arabic variations.

---

## Phase 5: User Story 3 - Quick-Create from Input & Free-Type Tolerance (Priority: P1)

**Goal**: Allow receptionists to quick-create a new custom company directly from the typed query (`+ إضافة "[query]" كجهة عمل جديدة`), or freely type any employer name and blur without blocking submission.

**Independent Test**: Type "شركة الرياض للتقنية", click "+ إضافة ... كجهة عمل جديدة", verify company is selected, saved to custom storage, and saved to `Patient.custom_job_company`.

### Tests for User Story 3
- [X] T019 [P] [US3] Unit test for quick-create and custom storage in `test/company-storage.test.ts` (verifying addition, deduplication, and persistence)

### Implementation for User Story 3
- [X] T020 [US3] Implement Quick-Create action item (`+ إضافة "[query]" كجهة عمل جديدة`) in `src/components/admin/JobCompanyCombobox.tsx`
- [X] T021 [US3] Wire Quick-Create action to `saveCustomCompany` in `src/lib/companies/custom-companies-storage.ts`, prepending to active list and firing `onChange`
- [X] T022 [US3] Add blur handler to `JobCompanyCombobox` in `src/components/admin/JobCompanyCombobox.tsx` preserving raw typed strings into `onChange(query)` if not explicitly selected from dropdown
- [X] T023 [US3] Verify seamless saving of custom employer in `src/actions/admin.ts` (`custom_job_company: validated.jobCompany`)

**Checkpoint**: Custom companies can be added in 1 click or typed freely with zero intake obstruction.

---

## Phase 6: User Story 4 - Multinational & Multi-Branch Workplace Selection (Priority: P2)

**Goal**: For companies with multiple branches (e.g., Vodafone Egypt: Smart Village vs Maadi, Aramco: Dhahran vs Riyadh), allow operators to optionally pick or tag the specific branch, formatting cleanly as `"Company - Branch"` for ERPNext storage.

**Independent Test**: Select "فودافون مصر", click branch pill "القرية الذكية", verify value updates to "فودافون مصر - القرية الذكية".

### Tests for User Story 4
- [X] T024 [P] [US4] Unit test for branch string formatting and parsing in `test/company-normalizer.test.ts`

### Implementation for User Story 4
- [X] T025 [US4] Add predefined branches to major employers in `src/config/companies/egypt.ts` and `src/config/companies/saudi.ts` (Smart Village, Maadi, Alexandria, Dhahran, Riyadh, Jeddah)
- [X] T026 [US4] Add contextual branch chips/selector in `src/components/admin/JobCompanyCombobox.tsx` that appears upon selecting a multi-branch company
- [X] T027 [US4] Implement clean formatting helper in `src/lib/companies/company-normalizer.ts` (`formatCompanyWithBranch(companyName, branchName)`)

**Checkpoint**: Multi-branch corporate tracking works seamlessly without database schema changes.

---

## Phase 7: User Story 5 - Settings Administration CRUD View for Companies (Priority: P2)

**Goal**: Dedicated management interface under Clinic Settings (`/admin/settings/companies`) enabling administrators to view all companies (presets + custom), filter by country/sector, create new partners with branches, edit, and deactivate entries.

**Independent Test**: Navigate to `/admin/settings/companies`, create a company with 2 branches, edit an existing custom company, filter by country "Saudi Arabia", and verify updates reflect in patient intake.

### Tests for User Story 5
- [X] T028 [P] [US5] Integration test for company CRUD server actions in `test/company-actions.test.ts`

### Implementation for User Story 5
- [X] T029 [US5] Implement Server Actions for company CRUD in `src/actions/companies.ts` (`getCompaniesAction`, `saveCompanyAction`, `deleteCompanyAction`)
- [X] T030 [US5] Create company create/edit dialog component in `src/app/admin/settings/companies/views/CompanyFormDialog.tsx` (supporting bilingual names, country, sector, and dynamic branch list)
- [X] T031 [US5] Implement main table and filter view in `src/app/admin/settings/companies/views/CompaniesManagementView.tsx` (search bar, country tabs: All/EG/SA/Global, sector filter, branch counts, action menu)
- [X] T032 [US5] Create Settings route page in `src/app/admin/settings/companies/page.tsx` rendering `CompaniesManagementView`
- [X] T033 [US5] Register "الشركات وجهات العمل" navigation item in `src/components/admin/settings/SettingsNavTabs.tsx` under the `facility` settings domain group

**Checkpoint**: Administrators have full self-service CRUD control over corporate employers in Settings.

---

## Phase 8: Polish & Cross-Cutting Concerns

**Purpose**: Quality gate verification, end-to-end testing, and documentation.

- [X] T034 [P] End-to-end integration test in `test/company-combobox.test.ts` covering intake dropdown, quick-create, country toggle, and ERPNext payload sync
- [X] T035 [P] Update Quick Patient Dialog helper tests in `test/quick-patient-dialog-helpers.test.ts` to include `JobCompanyCombobox`
- [X] T036 Run quickstart validation scenarios from `specs/042-company-employer-combobox/quickstart.md`
- [X] T037 Execute full verification gate (`pnpm lint && pnpm type-check && pnpm test && pnpm build`)

---

## Dependencies & Execution Order

### Phase Dependencies
- **Phase 1 (Setup)**: Completed.
- **Phase 2 (Foundational)**: Completed.
- **Phase 3 (User Story 1 - Intake & Country Defaulting)**: Completed.
- **Phase 4 (User Story 2 - Normalization & Search)**: Completed.
- **Phase 5 (User Story 3 - Quick-Create & Free-Type)**: Completed.
- **Phase 6 (User Story 4 - Multi-Branch Hierarchy)**: Completed.
- **Phase 7 (User Story 5 - Settings CRUD View)**: Completed.
- **Phase 8 (Polish & Gates)**: Completed.

---

## Parallel Execution Examples

### User Story 1 & Foundational
```bash
# Parallel Catalogs:
Task T004: "Curated Egyptian Companies in src/config/companies/egypt.ts"
Task T005: "Curated Saudi Companies in src/config/companies/saudi.ts"
Task T006: "Curated Multinational Companies in src/config/companies/multinational.ts"

# Parallel Tests & Infrastructure:
Task T008: "Arabic search normalizer in src/lib/companies/company-normalizer.ts"
Task T009: "Storage gateway in src/lib/companies/custom-companies-storage.ts"
```

### User Story 5 (Settings CRUD) & User Story 4 (Branches)
```bash
# Developer A on Settings CRUD:
Task T029: "Server actions in src/actions/companies.ts"
Task T030: "CompanyFormDialog in src/app/admin/settings/companies/views/CompanyFormDialog.tsx"

# Developer B on Branch Selection:
Task T025: "Predefined branches in src/config/companies/"
Task T026: "Branch chips in src/components/admin/JobCompanyCombobox.tsx"
```

---

## Implementation Strategy

### MVP Milestone (Phase 1, 2, 3)
1. Complete Setup and Foundational catalogs (`egypt.ts`, `saudi.ts`, `multinational.ts`).
2. Implement basic `JobCompanyCombobox` with automatic country detection.
3. Integrate into `QuickPatientCreateDialog`.
4. **Validate**: Receptionist opens dialog, types Egyptian or Saudi employer, and saves patient successfully.

### Incremental Feature Delivery
- **Increment 2**: Add Arabic hamza tolerance & real-time search (US2).
- **Increment 3**: Add 1-click Quick-Create and free typing preservation (US3).
- **Increment 4**: Add multi-branch selector chips (US4).
- **Increment 5**: Launch `/admin/settings/companies` CRUD management view (US5).
