# Tasks: Quick Patient Create Modal & Intake System (Clean-Slate)

**Directive**: Fresh modern build with zero backward compatibility baggage.  
**Input**: Design documents from `specs/001-quick-patient-modal/` (`spec.md`, `plan.md`, `research.md`, `data-model.md`, `contracts/`, `quickstart.md`)  

---

## Phase 1: Clean Foundations & Utilities

- [x] T001 Implement GeoIP detection endpoint in `src/app/api/geo-info/route.ts` with `geoip-lite`, header inspection (`x-forwarded-for`, `x-real-ip`, `cf-ipcountry`), and local dev fallback (`EG` / Cairo).
- [x] T002 Implement phone utilities in `src/lib/phoneUtils.ts` (`COUNTRY_PHONE_CONFIGS`, `PHONE_MASKS`, `cleanPhoneNumber`, `validatePhoneNumber`, and carrier badges).
- [x] T003 Implement location helper utilities in `src/lib/locations/location-helpers.ts` using `country-state-city` and `src/dictionaries/locations-ar.json` for Arabic localized Country -> Governorate -> City cascading.
- [x] T004 Implement researched insurance catalog in `src/lib/insurance/system-insurances.ts` covering 12+ Egyptian and regional insurance payors and their official plans/tiers.

---

## Phase 2: ERPNext Backend Services & Server Actions

- [x] T005 Implement ERPNext insurance sync and policy creation service in `src/lib/erpnext/insurance.ts` (`getERPNextInsurancePayors`, `ensurePatientInsurancePolicy`).
- [x] T006 Update `syncMemberWithERPNext` in `src/lib/erpnext/services.ts` to persist `Address` records (dynamically linked to Patient & Customer) and invoke `ensurePatientInsurancePolicy`.
- [x] T007 Update `createWalkInPatientAction` in `src/actions/admin.ts` to accept the clean intake payload and export `getInsurancePayorsAction` for client retrieval.

---

## Phase 3: Clean-Slate Modern UI Modal (`QuickPatientCreateDialog.tsx`)

- [x] T008 Rebuild `src/components/admin/QuickPatientCreateDialog.tsx` from scratch with a fresh, clean modern architecture, removing all legacy hardcoded arrays and bloated state.
- [x] T009 Integrate `react-phone-input-2` with country flags, search, mask formatting, carrier badge, and GeoIP preselection.
- [x] T010 Implement cascading Country -> Governorate -> City selects with Arabic translations and two-way synchronization with the phone flag.
- [x] T011 Implement dynamic "جهة / شركة التأمين" dropdown and dependent "الفئة / الخطة" dropdown.
- [x] T012 Style with spacious `max-w-2xl` footprint, distinct color-coded section badges (Emerald for Identity, Amber for Location, Indigo for Insurance), high-contrast typography, and smooth accordion controls.

---

## Phase 4: Automated Testing & Verification

- [x] T013 Create fresh test suite in `test/quick-patient-intake-fresh.test.ts` validating GeoIP detection, phone masks, location cascading, insurance payor/plan mapping, and ERPNext registration.
- [x] T014 Run full Vitest suite (`pnpm test`) to verify all tests pass.
