# Implementation Plan: Quick Patient Create Modal & Comprehensive Intake System (Clean-Slate)

**Branch**: `001-quick-patient-modal` | **Date**: 2026-11-01 | **Spec**: [spec.md](./spec.md)

**Directive**: **No Backward Compatibility — Fresh Modern Start**. All legacy workarounds, obsolete hardcoded lists, legacy dual-mode branching, and deprecated helpers are replaced with a clean, modular, production-grade architecture.

---

## Summary
Build a fresh, modern patient intake system and modal (`QuickPatientCreateDialog.tsx`) from the ground up:
1. **International Phone Input with Flags & GeoIP Auto-Detection**:
   - Modern `react-phone-input-2` with country flags sprite, search, phone masks, and E.164 normalization.
   - Live Egyptian carrier recognition badge (`Vodafone`, `Orange`, `e&`, `WE`) when Egypt is selected.
   - Client IP geo-detection via `/api/geo-info` (headers: `x-forwarded-for`, `x-real-ip`, `cf-ipcountry`) with default fallback to application locale (`eg` / `+20`).
2. **Cascading Location Selectors with Arabic Localization**:
   - Hierarchical Country $\rightarrow$ Governorate/State $\rightarrow$ City powered by `country-state-city`.
   - Arabic translations loaded from `src/dictionaries/locations-ar.json` (4,600+ names).
   - Bidirectional synchronization between Country dropdown and Phone flag/dial code.
3. **System Insurance Payor & Dependent Plan Dropdowns**:
   - Researched comprehensive catalog of Egyptian and regional insurance payors and their exact plan tiers (AXA, Bupa, MetLife, Misr Insurance, GIG, MedNet, NextCare, Prime Health, Syndicates).
   - "الفئة / الخطة" dropdown dynamically populates based on the selected "جهة / شركة التأمين".
4. **Direct, High-Fidelity ERPNext Population**:
   - `Patient`: Core demographic profile, normalized country, mobile, and custom insurance tags.
   - `Address`: Official Address DocType dynamically linked to both `Patient` and `Customer`.
   - `Patient Insurance Policy`: Official Healthcare Policy DocType linking `patient`, `insurance_payor`, `insurance_plan`, `policy_number`, and `policy_expiry_date`.
5. **Modern Elegant Design**:
   - Spacious `max-w-2xl` footprint, soft backdrop blur, clean 2-column layout, distinct colored section accents (emerald for Identity, amber for Location, indigo for Insurance), high-contrast readable typography, and smooth accordion controls.

---

## Technical Context

**Language/Version**: TypeScript 5.x / Next.js 16 (App Router) / React 19

**Primary Dependencies**:
- `@radix-ui/react-dialog` (modal accessibility, portal, and focus management)
- `country-state-city` (ISO country, state/governorate, and city datasets)
- `react-phone-input-2` (flag sprite, dial codes, international phone input)
- `geoip-lite` + `@types/geoip-lite` (IP geolocation lookup)
- `lucide-react` (icons: `UserPlus`, `X`, `Loader2`, `User`, `MapPin`, `ShieldCheck`, `CheckCircle2`, `AlertCircle`, `Phone`, `Building`, `ChevronDown`, `Sparkles`, `Globe`)
- Tailwind CSS 4 (responsive styling, glassmorphism, transitions)

**Storage / Integrations**:
- ERPNext Healthcare:
  - `Patient` DocType
  - `Address` DocType (Dynamic Link to Patient & Customer)
  - `Patient Insurance Policy` DocType
  - `Insurance Payor` & `Insurance Payor Eligibility Plan` DocTypes

**Testing**: Vitest (`test/quick-patient-intake-fresh.test.ts`)

**Clean-Slate Strategy**:
- Zero legacy backward compatibility requirements.
- Obsolete hardcoded arrays (`EGYPTIAN_GOVERNORATES`, `INSURANCE_PROVIDERS`) deleted.
- Legacy dual-mode toggles replaced with an intuitive single unified intake form featuring smooth collapsible sections.
- Clean Zod validation schemas enforcing data integrity at the system boundary.

---

## Constitution Check

- **Principle 1: Clarify Before Coding** — Passed. Clean-slate scope confirmed; legacy compromises eliminated.
- **Principle 2: Simplicity First** — Passed. Clean modular structure using industry-standard packages (`country-state-city`, `react-phone-input-2`, `geoip-lite`) and direct ERPNext DocTypes.
- **Principle 3: Security By Default** — Passed. Strict Zod schema validation; SSRF/private IP protection on GeoIP lookup; parameterized backend REST actions.
- **Principle 4: Test-Driven Thinking** — Passed. Fresh test suite designed to verify phone formatting, location cascades, insurance payor/plan mapping, and ERPNext mutation contracts.

---

## Project Structure

### Documentation (this feature)

```text
specs/001-quick-patient-modal/
├── spec.md              # Feature specification (clean-slate)
├── plan.md              # Implementation plan (this file)
├── research.md          # Architectural research & decisions
├── data-model.md        # State entities & server payload
├── contracts/           # Component & API interface contracts
│   ├── quick-patient-create.contract.md
│   ├── geo-info.contract.md
│   └── insurance-service.contract.md
├── quickstart.md        # Verification & validation guide
└── tasks.md             # Actionable task list
```

### Source Code

```text
src/
├── app/
│   └── api/
│       └── geo-info/
│           └── route.ts                  # GeoIP detection endpoint
├── components/
│   └── admin/
│       └── QuickPatientCreateDialog.tsx  # Fresh, clean, modern registration modal
├── dictionaries/
│   └── locations-ar.json                 # Arabic location translations (4,600+ names)
├── lib/
│   ├── phoneUtils.ts                     # Phone masks & clean utilities
│   ├── locations/
│   │   └── location-helpers.ts           # Country/State/City lookup & Arabic translation
│   ├── insurance/
│   │   └── system-insurances.ts          # Researched insurance payor & plan matrix
│   └── erpnext/
│       ├── types.ts                      # Clean Zod schemas & TypeScript types
│       ├── services.ts                   # Patient & Address sync
│       └── insurance.ts                  # ERPNext Insurance Payor, Plan, & Policy sync
└── actions/
    └── admin.ts                          # Server Actions: createWalkInPatientAction & getInsurancePayorsAction
```

---

## Implementation Phases & Milestones

### Phase 1: Clean Foundation & Utilities
1. Create `/api/geo-info/route.ts`:
   - Inspects `x-forwarded-for`, `x-real-ip`, `cf-ipcountry`.
   - Uses `geoip-lite` with localhost dev fallback (`EG` / Cairo).
   - Returns client country code and phone dial code.
2. Create `src/lib/phoneUtils.ts`:
   - Define `COUNTRY_PHONE_CONFIGS`, `PHONE_MASKS`, `cleanPhoneNumber`, and `validatePhoneNumber`.
   - Carrier badge calculation for Egyptian prefixes (`010`, `011`, `012`, `015`).
3. Create `src/lib/locations/location-helpers.ts`:
   - Load `src/dictionaries/locations-ar.json`.
   - Provide helper functions: `getCountries()`, `getStates(countryCode)`, `getCities(countryCode, stateCode)`.
4. Create `src/lib/insurance/system-insurances.ts`:
   - Researched Egyptian & regional insurance payor and plan matrix.

### Phase 2: ERPNext Backend Services & Server Actions
1. Create `src/lib/erpnext/insurance.ts`:
   - Query ERPNext `Insurance Payor` and `Insurance Payor Eligibility Plan`.
   - Helper `ensurePatientInsurancePolicy(...)` to create `Patient Insurance Policy` in ERPNext.
2. Update `src/lib/erpnext/services.ts`:
   - Update `syncMemberWithERPNext` to create standard `Address` records (dynamically linked to Patient & Customer) and invoke `ensurePatientInsurancePolicy`.
3. Update `src/actions/admin.ts`:
   - Update `createWalkInPatientAction` to take clean structured location & insurance data.
   - Export `getInsurancePayorsAction` to provide payors and plans to client components.

### Phase 3: Fresh Modern UI Modal (`QuickPatientCreateDialog.tsx`)
1. Clean-slate rebuild of `QuickPatientCreateDialog.tsx`:
   - Remove all old legacy code, 800 lines of obsolete state, and hardcoded arrays.
   - Modern `react-phone-input-2` integration with country flag dropdown, search, mask, and carrier badge.
   - Cascading Country $\rightarrow$ Governorate $\rightarrow$ City dropdowns with Arabic translations and phone flag synchronization.
   - Dynamic Insurance Payor and Plan dropdowns.
   - High-contrast, clean 2-column layout with emerald, amber, and indigo section accents.

### Phase 4: Automated Testing & Verification
1. Create `test/quick-patient-intake-fresh.test.ts`.
2. Run full test suite (`pnpm test`).
