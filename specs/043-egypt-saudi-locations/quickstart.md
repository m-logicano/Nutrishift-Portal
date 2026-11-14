# Quickstart & Validation Guide: Egypt & Saudi Arabia Curated Locations

**Feature**: `043-egypt-saudi-locations`  
**Date**: 2026-11-08  
**Status**: Draft  

---

## Prerequisites

- Node.js 20+
- pnpm 9+
- Repository dependencies installed (`pnpm install`)

---

## Validation Scenarios

### Scenario 1: Egyptian Cairo & Alexandria Comprehensive Coverage

Verify that Cairo exposes comprehensive metropolitan districts (Nasr City, Heliopolis, Maadi, New Cairo, etc.) and Alexandria exposes all major coastal and city districts (Smouha, Miami, Montaza, Borg El Arab, etc.).

```bash
# Execute targeted vitest scenario for Egyptian curated locations
pnpm vitest run test/curated-locations.test.ts -t "Egypt"
```

**Expected Outcome**:
- `getCities('EG', 'C')` returns $\ge 30$ districts with Arabic labels including "مدينة نصر", "مصر الجديدة", "المعادي", "التجمع الخامس".
- `getCities('EG', 'ALX')` returns $\ge 10$ districts including "سموحة", "سيدي بشر", "ميامي", "برج العرب".

---

### Scenario 2: Saudi Arabia Comprehensive Regions & Cities

Verify that all 13 Saudi administrative regions are returned and major regional cities (Riyadh, Dammam, Khobar, Dhahran, Jubail, Ahsa, Jeddah, Makkah, Taif) are present.

```bash
# Execute targeted vitest scenario for Saudi Arabia curated locations
pnpm vitest run test/curated-locations.test.ts -t "Saudi Arabia"
```

**Expected Outcome**:
- `getStates('SA')` returns exactly 13 regions.
- `getCities('SA', '01')` (Riyadh) returns $\ge 15$ cities/governorates including "الرياض", "الخرج", "الدرعية", "المجمعة".
- `getCities('SA', '04')` (Eastern Province) returns $\ge 10$ cities including "الدمام", "الخبر", "الظهران", "الجبيل", "الأحساء".

---

### Scenario 3: International Fallback Parity

Verify that calling `getStates` and `getCities` for other countries (e.g. UAE `'AE'`) delegates seamlessly to `country-state-city` with zero regressions.

```bash
# Execute international fallback vitest check
pnpm vitest run test/curated-locations.test.ts -t "International"
```

**Expected Outcome**:
- `getStates('AE')` returns the Emirates (Dubai, Abu Dhabi, Sharjah, etc.).
- `getCities('AE', 'DU')` returns Dubai cities.

---

### Scenario 4: UI Quick Patient Create Dialog End-to-End

Verify that the `QuickPatientCreateDialog` renders the expanded cities seamlessly and allows searching / typing custom neighborhoods.

```bash
# Execute UI component test
pnpm vitest run test/quick-patient-modal-ui-layout.test.ts
```

**Expected Outcome**:
- Selecting Egypt $\rightarrow$ Cairo displays the rich list of districts.
- Entering a custom neighborhood string preserves the typed value in the form submission payload.

---

## Full Quality Gate Verification

```bash
pnpm lint && pnpm type-check && pnpm test && pnpm build
```

All commands must exit with code 0 and zero warnings.
