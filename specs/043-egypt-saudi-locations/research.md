# Research & Technical Decisions: Egypt & Saudi Arabia Curated Locations

**Feature**: `043-egypt-saudi-locations`  
**Date**: 2026-11-08  
**Status**: Completed  

---

## 1. Curated Dataset Architecture & Storage Placement

### Context & Problem
Currently, `location-helpers.ts` relies exclusively on `country-state-city` (an npm package based on generic global GeoNames data). For Egypt and Saudi Arabia, this dataset is severely degraded:
- Cairo contains only 3 entries (`Cairo`, `New Cairo`, `Ḩalwān`), completely omitting massive population hubs such as Nasr City, Heliopolis/Masr El Gedida, Maadi, Shorouk, Zamalek, Shubra, Rehab, and Madinaty.
- Alexandria contains only 1 entry (`Alexandria`), omitting Smouha, Miami, Montaza, Borg El Arab, Agami, and Sidi Bishr.
- Saudi Arabia has inconsistent district naming and missing major regional centers (e.g. Tabuk with only 4 entries, Najran with 1).

### Alternatives Evaluated
1. **External Geocoding / Places API (Google Places, Mapbox, GeoNames)**:
   - *Rejected*: Adds recurring API costs, requires runtime API keys, suffers network latency on every intake keystroke, and lacks deterministic hierarchical governorate-to-city matching required by ERPNext billing and address records.
2. **Backend Database Seeding (PostgreSQL/MariaDB Table via API)**:
   - *Rejected*: Overkill for relatively static administrative geography. Adds async network roundtrips, loading spinners, and failure states to a fast receptionist walk-in intake modal.
3. **Curated Static JSON Datasets in `src/config/locations/` (Chosen)**:
   - *Selected*: Bundled directly at compile time. Pure synchronous $O(1)$ client-side access with zero network latency, zero operational failure modes, and complete offline support. Total uncompressed size for both countries combined is $\sim 45\text{KB}$ ($\sim 12\text{KB}$ gzipped).

### Decision
Store comprehensive hierarchical JSON datasets in `src/config/locations/`:
- `src/config/locations/egypt-locations.json`
- `src/config/locations/saudi-locations.json`
Load them synchronously inside `src/lib/locations/location-helpers.ts` as overrides when `countryCode === 'EG'` or `'SA'`.

---

## 2. ISO 3166-2 State Code Parity & Backward Compatibility

### Context & Problem
Existing records in ERPNext and existing tests use ISO 3166-2 state codes (e.g. `C` for Cairo, `ALX` for Alexandria, `GZ` for Giza; `01` for Riyadh, `02` for Makkah, `04` for Eastern Province). Any divergence in state codes would break existing forms, tests, and API payloads.

### Analysis of Existing State Codes
In `country-state-city`:
- **Egypt (27 Governorates)**: `ALX`, `ASN`, `AST`, `BH`, `BNS`, `C`, `DK`, `DT`, `FYM`, `GH`, `GZ`, `IS`, `KFS`, `LX`, `MT`, `MN`, `MNF`, `WAD`, `SIN`, `PTS`, `KB`, `KN`, `BA`, `SHR`, `SHG`, `JS`, `SUZ`.
- **Saudi Arabia (13 Regions)**: `01` (Riyadh), `02` (Makkah), `03` (Al Madinah), `04` (Eastern Province), `05` (Al-Qassim), `06` (Ha'il), `07` (Tabuk), `08` (Northern Borders), `09` (Jizan), `10` (Najran), `11` (Al Bahah), `12` (Al Jawf), `14` ('Asir).

### Decision
The curated datasets will adopt the exact same ISO codes for states/governorates. This ensures:
1. `getStates('EG')` returns the exact 27 governorates with Arabic and English labels.
2. `getStates('SA')` returns the exact 13 regions with Arabic and English labels.
3. `getCities('EG', 'C')` accepts `'C'` seamlessly and returns all curated Cairo districts.
4. Total backward compatibility with zero migration required for existing patient data.

---

## 3. Administrative Granularity & Bilingual Support

### Decision
- **Egypt**: All 27 governorates mapped with:
  - Metropolitan Governorates (Cairo, Alexandria, Port Said, Suez): broken down by all major *Aqsam* / Urban Districts (e.g., مدينة نصر، المعادي، مصر الجديدة، التجمع، سموحة، ميامي، المعمورة...).
  - Delta, Upper Egypt, Canal, Frontier Governorates: broken down by all major *Marakiz* (Centers) and recognized cities (e.g. المنصورة، ميت غمر، طلخا، دكرنس، طنطا، المحلة الكبرى، كفر الزيات، زفتى، دمنهور، إيتاي البارود، كفر الدوار...).
- **Saudi Arabia**: All 13 administrative regions mapped to all official governorates (المحافظات) and major metropolitan cities/districts (المدن والمراكز) according to the Saudi National Address standard (الهيئة العامة للإحصاء).
- **Bilingual Structure**: Each entry contains `name` (English) and `nameAr` (Arabic). When `isEn = true` is passed, `label` renders English; otherwise it defaults to Arabic.

---

## 4. Searchable & Creatable UX Pattern in `QuickPatientCreateDialog`

### Context & Problem
Switching from 1–3 cities to 30–50 cities makes a native HTML `<select>` clumsy to navigate on both desktop and touchscreens. Furthermore, receptionists may need to input a hyper-local neighborhood, newly opened residential compound (e.g. *New Administrative Capital R7*, *Compound Hyde Park*), or an unlisted village without being blocked.

### Decision
1. Enhance the City selection control in `QuickPatientCreateDialog.tsx` to support search/filtering.
2. Provide a creatable fallback: if the receptionist types a custom name or if the city list doesn't have an exact match, the form accepts the custom string directly into `city`.
3. In ERPNext, the `Address` DocType accepts arbitrary string values in `city` and `address_line1`, so custom inputs remain 100% compatible.

---

## Summary of Decisions

| Topic | Chosen Solution | Primary Benefit |
| :--- | :--- | :--- |
| **Data Storage** | Static JSON in `src/config/locations/` | Blazing-fast synchronous lookup, 0ms network latency, zero runtime failure modes. |
| **State Codes** | Exact ISO 3166-2 match (`C`, `ALX`, `01`, `04`...) | 100% backward compatibility with `country-state-city` and ERPNext. |
| **Coverage** | 27 EG Governorates + ~400 districts; 13 SA Regions + ~150 cities | Eliminates user frustration with missing cities like Nasr City, Smouha, Khobar. |
| **Fallback** | Delegate to `country-state-city` for any country $\neq$ `EG` or `SA` | Zero bundle bloat for the other 200+ countries. |
| **Intake UX** | Searchable dropdown with custom text entry | Receptionists never blocked during peak patient check-in. |
