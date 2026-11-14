# Feature Specification: Comprehensive Curated Locations for Egypt and Saudi Arabia

**Feature Branch**: `043-egypt-saudi-locations`  
**Created**: 2026-11-08  
**Status**: Draft  
**Input**: User description: "Integrate official high-quality open-source datasets for Egypt and Saudi Arabia cities and governorates into src/config/locations/ or src/dictionaries/ as overrides in location-helpers.ts, while keeping country-state-city as fallback for other nations."

---

## User Scenarios & Testing

### User Story 1 - Comprehensive Egyptian Governorates and Cities/Districts (Priority: P1)

Receptionists and clinic staff registering patients from Egypt need access to all 27 Egyptian governorates and all their corresponding cities, municipal centers (*marakiz*), and metropolitan districts (*aqsam* / *ahya'*) — including all districts of Cairo (e.g. Nasr City, Heliopolis, Maadi, New Cairo, Shorouk, Badr, Zamalek, Shubra), Giza (e.g. Sheikh Zayed, 6th of October, Dokki, Mohandessin, Haram, Faisal), Alexandria (e.g. Smouha, Miami, Montaza, Borg El Arab, Agami), and regional governorates.

**Why this priority**: Egypt is the primary operational territory of Nutrishift clinic. Currently, Cairo only exposes 3 entries (*Cairo, New Cairo, Helwan*) and Alexandria exposes 1 entry (*Alexandria*), forcing staff to enter inaccurate locations or struggle with intake forms.

**Independent Test**:
Selecting Egypt (`EG`) and Cairo (`C`) in the intake form or calling `getCities('EG', 'C')` returns all ~40+ Cairo districts and cities localized in Arabic (and English). Selecting any of the other 26 governorates returns all their respective cities and municipal centers.

**Acceptance Scenarios**:
1. **Given** country `EG` and governorate `C` (القاهرة), **When** requesting cities, **Then** the list includes "مدينة نصر", "مصر الجديدة", "المعادي", "التجمع الخامس / القاهرة الجديدة", "الزمالك", "شبرا", "الشروق", "بدر", "مدينتي", "الرحاب", and all other major districts.
2. **Given** country `EG` and governorate `ALX` (الإسكندرية), **When** requesting cities, **Then** the list includes "سموحة", "سيدي بشر", "ميامي", "المنتزه", "برج العرب", "العجمي", "محرم بك", etc., rather than just a single generic "الإسكندرية" item.
3. **Given** country `EG` and governorate `GZ` (الجيزة), **When** requesting cities, **Then** the list includes "الشيخ زايد", "6 أكتوبر", "الدقي", "العجوزة", "المهندسين", "الهرم", "فيصل", "البدرشين", etc.

---

### User Story 2 - Comprehensive Saudi Arabia Administrative Regions and Cities (Priority: P2)

Staff registering patients or remote clients from the Kingdom of Saudi Arabia need access to all 13 official administrative regions (مناطق) and all official governorates and cities (e.g., Riyadh, Jeddah, Makkah, Madinah, Dammam, Khobar, Dhahran, Jubail, Ahsa, Buraidah, Unaizah, Khamis Mushait, Abha, Tabuk, Yanbu, Taif, Hail, Jazan, Najran).

**Why this priority**: Saudi Arabia is the highest-volume GCC client market for Nutrishift. Currently, `country-state-city` provides sporadic and unstandardized English transliterations with missing major cities (e.g., Tabuk having 4 items, Najran having 1).

**Independent Test**:
Selecting Saudi Arabia (`SA`) returns the 13 official administrative regions in Arabic, and selecting any region returns its complete official cities and governorates based on Saudi National Address standards.

**Acceptance Scenarios**:
1. **Given** country `SA` and region `01` (منطقة الرياض), **When** requesting cities, **Then** the list contains "الرياض", "الخرج", "الدوادمي", "المجمعة", "القويعية", "وادي الدواسر", "الدرعية", "الزلفي", "شقراء", etc.
2. **Given** country `SA` and region `04` (المنطقة الشرقية), **When** requesting cities, **Then** the list contains "الدمام", "الخبر", "الظهران", "الأحساء (الهفوف والمبرز)", "الجبيل", "حفر الباطن", "القطيف", "الخفجي", "رأس تنورة", etc.
3. **Given** country `SA` and region `02` (منطقة مكة المكرمة), **When** requesting cities, **Then** the list contains "جدة", "مكة المكرمة", "الطائف", "القنفذة", "رابغ", "الليث", etc.

---

### User Story 3 - Searchable & Creatable Location Input in Quick Intake Modal (Priority: P3)

In `QuickPatientCreateDialog`, when a governorate is selected, the city selector should be easy to search through quickly (since cities lists will now have 20–50 items instead of 1–3). Additionally, if a patient lives in a brand-new residential compound, newly founded subdivision, or specific village not in the curated list, the receptionist must be able to type a custom name without being blocked.

**Why this priority**: Intake speed is vital during peak clinic registration. Staff should type 2 Arabic letters (e.g. "معا") and immediately select "المعادي", or type an unlisted neighborhood name and submit.

**Independent Test**:
Opening `QuickPatientCreateDialog`, picking Egypt $\rightarrow$ Cairo, typing "مدينة نصر" filters the options; typing "كمبوند هايد بارك" allows selecting or pressing Enter to use that custom value.

**Acceptance Scenarios**:
1. **Given** a city list with 40+ items, **When** staff types search text, **Then** the dropdown filters matching items in real time.
2. **Given** an unlisted district name typed by staff, **When** selected or blurred, **Then** the form accepts the value and persists it to patient intake payload.

---

### User Story 4 - Seamless Fallback for All Other Global Countries (Priority: P4)

For any country other than Egypt and Saudi Arabia (e.g., UAE, Kuwait, USA, UK, Germany), `location-helpers.ts` continues to use `country-state-city` seamlessly with zero regressions.

**Why this priority**: Preserves universal multi-country support without bloating bundle size with full administrative datasets for 200+ countries.

**Independent Test**:
Calling `getStates('AE')` and `getCities('AE', 'DU')` returns the standard Emirates and Dubai locations from `country-state-city`.

**Acceptance Scenarios**:
1. **Given** country `AE`, **When** querying states and cities, **Then** the standard `country-state-city` data is returned with existing Arabic translations where available.

---

## Edge Cases

- **State Code Mismatch**: Handling case differences (`eg` vs `EG`, `c` vs `C`). Helper functions must normalize country and state codes to uppercase.
- **Governorate without Cities in Curated Data**: If an unknown or unmapped state code is passed, fallback to `country-state-city` or return empty array without throwing exceptions (Fail Loudly in logger, fail safely in UI).
- **Free-text / Custom City Sanitization**: User-entered custom city strings must be trimmed and validated against XSS/control characters before submission to ERPNext.
- **Language / Locale Toggle**: Support both Arabic (`isEn = false`) and English (`isEn = true`) labels for all curated Egypt and Saudi locations.

---

## Requirements

### Functional Requirements

- **FR-001**: System MUST provide dedicated, curated, and standardized JSON datasets for Egyptian governorates and cities located in `src/config/locations/` (or `src/dictionaries/locations/`).
- **FR-002**: System MUST provide dedicated, curated, and standardized JSON datasets for Saudi Arabian regions and cities located in `src/config/locations/` (or `src/dictionaries/locations/`).
- **FR-003**: System MUST provide all 27 Egyptian governorates and comprehensive cities/districts (covering Cairo, Alexandria, Giza, Delta, Canal, Upper Egypt, Frontier governorates).
- **FR-004**: System MUST provide all 13 Saudi administrative regions and comprehensive governorates/cities (covering Riyadh, Makkah/Jeddah, Eastern Province, Madinah, Asir, Qassim, Tabuk, Hail, Northern Borders, Jazan, Najran, Baha, Jawf).
- **FR-005**: `getCities(countryCode, stateCode, isEn)` in `src/lib/locations/location-helpers.ts` MUST route to curated datasets when `countryCode.toUpperCase()` is `'EG'` or `'SA'`.
- **FR-006**: `getStates(countryCode, isEn)` in `src/lib/locations/location-helpers.ts` MUST ensure standard codes matching the curated cities are used for `'EG'` and `'SA'`.
- **FR-007**: `getCities` MUST support bilingual labels (Arabic by default, English when `isEn = true`).
- **FR-008**: For any `countryCode` other than `'EG'` or `'SA'`, `getStates` and `getCities` MUST fall back to `country-state-city`.
- **FR-009**: The patient registration dialog MUST present a searchable/filterable interface for selecting cities and MUST permit custom free-text input if the desired city/neighborhood is not in the list.

### Non-Functional & Architecture Requirements

- **NFR-001**: Static dataset files must not exceed 250KB total uncompressed, ensuring fast client-side loading and zero bundle bloat.
- **NFR-002**: Pure client lookup functions with $O(1)$ dictionary lookups or direct array filtering ($< 2\text{ms}$ execution time).
- **NFR-003**: No external runtime HTTP requests or API keys required for location cascades.
- **NFR-004**: Strict TypeScript typings for location entries with Zod schema validation for any ingested or exported location datasets.
