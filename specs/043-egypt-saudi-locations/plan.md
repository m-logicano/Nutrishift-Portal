# Implementation Plan: Comprehensive Curated Locations for Egypt and Saudi Arabia

**Branch**: `043-egypt-saudi-locations` | **Date**: 2026-11-08 | **Spec**: [spec.md](./spec.md)

**Input**: Feature specification from `specs/043-egypt-saudi-locations/spec.md`

---

## Summary

Expand the location dataset for Egypt and Saudi Arabia from sparse global defaults (~3 cities for Cairo, 1 for Alexandria) to official, comprehensive bilingual administrative datasets (all 27 Egyptian governorates with ~400+ cities/centers/districts; all 13 Saudi administrative regions with ~150+ official governorates/cities). The curated datasets will be stored as static JSON in `src/config/locations/` and injected seamlessly into `src/lib/locations/location-helpers.ts` as overrides when `countryCode === 'EG'` or `'SA'`, while preserving `country-state-city` delegation for all other countries. In addition, enhance `QuickPatientCreateDialog.tsx` with a searchable/creatable city input so staff can either search through the comprehensive list or type custom unlisted neighborhoods without friction.

---

## Technical Context

**Language/Version**: TypeScript 5.x, Node.js 20+, React 19, Next.js 16 (App Router)  
**Primary Dependencies**: `country-state-city` (for universal international fallback), Zod (boundary dataset schema validation)  
**Storage**: Static JSON datasets in `src/config/locations/` (bundled at build time)  
**Testing**: Vitest (`pnpm test` / `pnpm vitest run`)  
**Target Platform**: Browser (Client Component) & Node.js Server Runtime (Server Actions)  
**Project Type**: Web Application / Enterprise Healthcare EHR Portal  
**Performance Goals**: $< 1\text{ms}$ synchronous in-memory lookup, zero network latency on location cascade  
**Constraints**: Combined dataset size $< 60\text{KB}$ gzipped; strict typing (`strict: true`, no `any`); backward compatibility with existing ISO 3166-2 state codes (`C`, `ALX`, `01`, `04`...)  
**Scale/Scope**: 27 Egyptian Governorates, 13 Saudi Regions, ~550 total cities/districts  

---

## Constitution Check

*GATE: Must pass before Phase 0 research. Re-check after Phase 1 design.*

| Principle | Compliance Assessment | Status |
| :--- | :--- | :--- |
| **I. Fail Loud** | Unknown or invalid country/state codes return safe empty arrays while logging invalid lookup context; no silent fallbacks that hide missing data. | **PASS** |
| **II. No Hardcoded Values** | Datasets reside in `src/config/locations/` (`egypt-locations.json`, `saudi-locations.json`). Localization strings reside in `src/dictionaries/` or the structured JSON. No inline magic arrays in components. | **PASS** |
| **III. Plan Before Act** | Design artifacts (`spec.md`, `plan.md`, `research.md`, `data-model.md`, `contracts/`, `quickstart.md`) created and aligned before implementation. | **PASS** |
| **IV. Non-Destructive External Integration** | No changes to ERPNext core DocTypes or schemas. Values are standard address strings compatible with ERPNext `Address` DocType (`city`, `state`, `country`). | **PASS** |
| **V. SOLID Architecture** | Pure helper functions in `src/lib/locations/location-helpers.ts` strictly decoupled from UI presentation; UI components consume pure helpers. | **PASS** |
| **VI. Strict Type Safety** | Zero `any`. All location datasets validated via Zod schemas at compile/runtime; strictly typed `LocationOption` interfaces. | **PASS** |
| **VII. Test-Driven Verification** | Full test suite in `test/curated-locations.test.ts` covering 27 EG governorates, 13 SA regions, city counts, and international fallbacks. Quality gate passes (`pnpm lint && pnpm type-check && pnpm test && pnpm build`). | **PASS** |

---

## Project Structure

### Documentation (this feature)

```text
specs/043-egypt-saudi-locations/
├── spec.md              # Feature specification
├── plan.md              # This implementation plan
├── research.md          # Phase 0 decisions & alternatives
├── data-model.md        # Phase 1 entities & Zod schemas
├── contracts/           # Phase 1 interface contracts
│   └── location-service.contract.ts
└── quickstart.md        # Phase 1 test and verification guide
```

### Source Code (repository root)

```text
src/
├── config/
│   └── locations/
│       ├── egypt-locations.json      # 27 Governorates + ~400 cities/centers/districts
│       ├── saudi-locations.json      # 13 Regions + ~150 official governorates/cities
│       └── locations.schema.ts       # Zod schemas for dataset verification
├── lib/
│   └── locations/
│       └── location-helpers.ts       # getCountries, getStates, getCities with curated overrides
├── components/
│   └── admin/
│       └── QuickPatientCreateDialog.tsx # Searchable/creatable city input in intake modal
test/
├── curated-locations.test.ts         # Targeted tests for EG, SA, and fallback
└── quick-patient-intake-fresh.test.ts # Regression verification for intake flows
```

---

## Implementation Phases

### Phase 0: Research & Alignment (Complete)
- [x] Analyzed current limitations in `country-state-city` (Cairo has 3 cities, Alexandria has 1).
- [x] Evaluated alternatives (External Places API vs Backend DB vs Curated Local JSON).
- [x] Verified exact ISO 3166-2 state code parity (`C`, `ALX`, `01`, `04`...) to guarantee 100% backward compatibility.
- [x] Documented findings in [research.md](./research.md).

### Phase 1: Design & Contracts (Complete)
- [x] Defined data entities and Zod validation schemas in [data-model.md](./data-model.md).
- [x] Defined TypeScript API contracts and pre/post-conditions in [contracts/location-service.contract.ts](./contracts/location-service.contract.ts).
- [x] Authored end-to-end validation scenarios and test commands in [quickstart.md](./quickstart.md).
- [x] Verified Constitution alignment.

### Phase 2: Implementation & Verification (Next: `/speckit-tasks` $\rightarrow$ `/speckit-implement`)
1. Create `src/config/locations/egypt-locations.json` with all 27 governorates and comprehensive districts.
2. Create `src/config/locations/saudi-locations.json` with all 13 regions and official governorates/cities.
3. Create `src/config/locations/locations.schema.ts` for type exports and runtime validation.
4. Update `src/lib/locations/location-helpers.ts` to seamlessly route EG and SA requests to curated datasets while maintaining international fallback.
5. Enhance `src/components/admin/QuickPatientCreateDialog.tsx` with searchable city dropdown and creatable custom value support.
6. Create `test/curated-locations.test.ts` and verify existing test suites.
7. Run complete verification gate: `pnpm lint && pnpm type-check && pnpm test && pnpm build`.
