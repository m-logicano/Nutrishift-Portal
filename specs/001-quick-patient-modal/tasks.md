# Tasks: Quick Patient Create Modal & Comprehensive Intake System

**Input**: Design documents from `specs/001-quick-patient-modal/` (`spec.md`, `plan.md`, `research.md`, `data-model.md`, `contracts/`, `quickstart.md`)  
**Prerequisites**: `plan.md`, `spec.md`, `research.md`, `data-model.md`, `contracts/`

---

## Phase 1: Foundations & Utilities

- [ ] T001 Implement GeoIP detection endpoint in `src/app/api/geo-info/route.ts` using `geoip-lite`, header inspection (`x-forwarded-for`, `x-real-ip`, `cf-ipcountry`), and local dev fallback (`EG` / Cairo).
- [ ] T002 Implement phone configuration and sanitization utilities in `src/lib/phoneUtils.ts` (`COUNTRY_PHONE_CONFIGS`, `PHONE_MASKS`, `cleanPhoneNumber`, `validatePhoneNumber`).
- [ ] T003 Implement location helper utilities in `src/lib/locations/location-helpers.ts` using `country-state-city` and `src/dictionaries/locations-ar.json` for Arabic translation of countries, governorates/states, and cities.
- [ ] T004 Implement researched insurance providers and plans catalog in `src/lib/insurance/system-insurances.ts` covering 12+ Egyptian and regional payors and their official tiers.

---

## Phase 2: ERPNext Backend Services & Server Actions

- [ ] T005 Implement ERPNext insurance sync and policy creation service in `src/lib/erpnext/insurance.ts` (`getERPNextInsurancePayors`, `seedInsurancePayorsToERPNext`, `ensurePatientInsurancePolicy`).
- [ ] T006 Update `syncMemberWithERPNext` in `src/lib/erpnext/services.ts` to create an `Address` record linked via Dynamic Link to `Patient` and `Customer`, and invoke `ensurePatientInsurancePolicy` when insurance data is present.
- [ ] T007 Update `createWalkInPatientAction` in `src/actions/admin.ts` to accept enhanced location and insurance parameters, and export `getInsurancePayorsAction` for client retrieval.

---

## Phase 3: UI Component Upgrade (`QuickPatientCreateDialog.tsx`)

- [ ] T008 Integrate `react-phone-input-2` into `src/components/admin/QuickPatientCreateDialog.tsx` with country flag sprite, search, phone masks, and live carrier badge (`Vodafone`, `Orange`, `e&`, `WE`) with GeoIP preselection.
- [ ] T009 Implement cascading Country -> Governorate -> City selects with Arabic translations in `src/components/admin/QuickPatientCreateDialog.tsx`, with two-way synchronization between Country and Phone flag.
- [ ] T010 Implement dynamic "جهة / شركة التأمين" dropdown and dependent "الفئة / الخطة" dropdown in `src/components/admin/QuickPatientCreateDialog.tsx`.
- [ ] T011 Enhance visual styling, section contrast, badge highlights, and keyboard accessibility in `src/components/admin/QuickPatientCreateDialog.tsx`.

---

## Phase 4: Automated Testing & Verification

- [ ] T012 Write comprehensive unit and integration tests in `test/quick-patient-modal-intake.test.ts` covering GeoIP phone formatting, cascading location resolution, and insurance payor/plan selection.
- [ ] T013 Execute full Vitest suite (`pnpm test`) to verify all new tests pass and zero regressions exist across existing tests.
