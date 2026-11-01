# Research & Architectural Decisions: Quick Patient Create Modal & Intake Integration

**Branch**: `001-quick-patient-modal`  
**Date**: 2026-11-01  
**Feature**: Quick Patient Create Modal with GeoIP Phone, Cascading Locations, and Insurance System

---

## 1. Phone Input with Country Code, Flag & GeoIP Preselection

### Context & Problem
Patients registering at Nutrishift clinics are primarily from Egypt, but also include regional patients from Saudi Arabia, UAE, Kuwait, and other Arab/international countries. The previous phone field was a simple text box restricted to Egyptian mobile numbers. We need an international flag selector, country code formatting, and automatic IP preselection.

### Evaluated Alternatives
1. **Custom Radix Popover + Flag Icons + `libphonenumber-js`**:
   - *Pros*: Completely headless styling.
   - *Cons*: Heavy implementation overhead, manual sprite/SVG handling for 200+ flags, complex cursor jumping management on mask formatting.
2. **`react-phone-input-2` (Chosen)**:
   - *Pros*: Already tested and optimized in `Nutrishift-Business-Website`. Provides full flag sprites, searchable country dropdown, custom masks (`PHONE_MASKS`), and clean E.164 sanitization (`cleanPhoneNumber`).
   - *Cons*: Default CSS needs Tailwind styling overrides to match the Nutrishift design system.
   - *Resolution*: Wrapped in a custom styled component with Tailwind borders, focus rings, and font styling.

### GeoIP Preselection Strategy
- **Endpoint**: `/api/geo-info`
- **Methodology**:
  1. Inspect incoming request headers: `x-forwarded-for`, `x-real-ip`, `cf-ipcountry`.
  2. If client IP is local/private (`127.0.0.1`, `::1`, `192.168.*`, `10.*`), use dev fallback or sample regional IP.
  3. Query `geoip-lite` for country code (e.g. `EG`, `SA`, `AE`).
  4. Fallback: If GeoIP returns empty or fails, default to application locale (`eg` / `EG` / `+20`).
  5. The modal calls `/api/geo-info` upon initial render and sets `phoneCountry` and `countryCode` accordingly.

---

## 2. Cascading Location: Country > Governorate > City with Arabic Localization

### Context & Problem
Patient addresses in Egypt require Governorate (المحافظة) and City/District (المركز / الحي / المدينة), while international patients require State/Province and City. Free-text entries lead to duplicates (e.g. "الجيزه" vs "الجيزة" vs "Giza").

### Chosen Solution
- **Data Source**: `country-state-city` (npm package) provides complete ISO country, state, and city hierarchical datasets offline with 0 network latency.
- **Arabic Translation Dictionary**: `src/dictionaries/locations-ar.json` containing 4,600+ translated Arab country, state, and city names (sourced from `Nutrishift-Business-Website`).
- **Cascading Workflow**:
  1. **Country**: List all countries. Arabic name translated via `getLocName(c.name, isEn)`. Default selected: `EG` (مصر).
  2. **Governorate / State**: When Country is selected, compute `State.getStatesOfCountry(countryCode)`. For Egypt, yields all 27 governorates in Arabic.
  3. **City**: When Governorate is selected, compute `City.getCitiesOfState(countryCode, stateCode)`. Yields all cities/districts.
  4. **Two-Way Synchronization**: Selecting Country automatically updates the Phone input flag/dial code, and selecting a flag in Phone input updates the Country dropdown.

---

## 3. System Insurance Payors & Plans (Research & ERPNext DocTypes)

### Market Research: Egyptian Healthcare Insurance Ecosystem
A comprehensive survey of the Egyptian healthcare insurance ecosystem reveals 10 primary payor categories and their official plans/tiers:

| Insurance Payor (جهة التأمين) | Arabic Name | Type | Standard Plans / Categories (الفئات والخطط) |
|---|---|---|---|
| **AXA Egypt** | أكسا للتأمين | Insurance Company | Class A+ (VIP / Elite), Class A (Gold), Class B (Silver), Class C (Bronze) |
| **Bupa Egypt** | بوبا للرعاية الصحية | International Payor | Global Elite, Premier, Classic, Essential |
| **MetLife Alico** | ميتلايف أليكو | Insurance Company | Platinum VIP Plan, Gold Plan, Silver Plan, Bronze Plan |
| **Misr Insurance** | مصر للتأمين | National Payor | الدرجة الأولى الممتازة (First Class Superior), الدرجة الأولى (First Class), الدرجة الثانية (Second Class), وثيقة الرعاية الشاملة |
| **GIG Egypt** | جي آي جي مصر | Insurance Group | Prestige Plan, Elite Care, Prime Care, Royal Plan |
| **MedNet Egypt** | ميدنت لإدارة النفقات | TPA Network | Comprehensive Network A, Extended Network B, Standard Network C, Executive Plan |
| **NextCare Egypt** | نكست كير | TPA Network | Blue Diamond, Diamond Network, Gold Network, Silver Network |
| **Prime Health** | برايم هيلث | TPA Network | VIP Network, Super Golden Network, Golden Network, Silver Network |
| **Allianz Egypt** | أليانز مصر | Insurance Company | Elite Care, Best Doctors, Classic Care |
| **Egyptian Medical Syndicate** | نقابة الأطباء | Professional Syndicate | خطة المشروع العلاجي (Basic Care), خطة التكافل المميز (Enhanced Takaful) |
| **Engineers Syndicate** | نقابة المهندسين | Professional Syndicate | الرعاية الأساسية (Standard), الرعاية التكميلية الشاملة (Supplementary Comprehensive) |
| **Teachers Syndicate** | نقابة المعلمين | Professional Syndicate | صندوق الرعاية الصحية الأساسي |
| **Corporate / Direct Contract** | شركة خاصة / تعاقد مباشر | Corporate Direct | VIP Executive Plan, Standard Corporate Plan |

### ERPNext DocType Mapping
1. **`Insurance Payor`**:
   - `name` / `insurance_payor_name`: e.g. "أكسا للتأمين (AXA)"
   - `customer`: Linked party customer if billing insurance company directly.
   - `disabled`: 0
2. **`Insurance Payor Eligibility Plan`**:
   - `insurance_plan_name`: e.g. "Class A (Gold)"
   - `insurance_payor`: Link -> `Insurance Payor`
   - `is_active`: 1
3. **`Patient Insurance Policy`**:
   - Standard Frappe doctype representing the patient's insurance card:
     - `patient`: Link -> `Patient` (e.g. `HLC-PAT-2026-00042`)
     - `insurance_payor`: Link -> `Insurance Payor`
     - `insurance_plan`: Link -> `Insurance Payor Eligibility Plan`
     - `policy_number`: Card Number / Policy ID (e.g. `AXA-883921`)
     - `policy_expiry_date`: Date (e.g. `2027-12-31`)
4. **`Address`**:
   - Standard Frappe doctype:
     - `address_title`: `{patient_name} - Home`
     - `address_type`: `Personal`
     - `address_line1`: Detailed street address
     - `city`: City name (translated/selected)
     - `state`: Governorate name
     - `country`: Country (e.g. `Egypt`)
     - `phone`: Mobile number
     - `links`: Dynamic Link table entries linking to both `Patient` and `Customer`.

### Offline & Resilience Strategy
To ensure the portal never breaks if ERPNext network is slow or if DocTypes are initially empty:
1. Provide a static, validated system configuration of the Researched Insurance Matrix in `src/lib/insurance/system-insurances.ts`.
2. A background seeder / synchronizer ensures the ERPNext `Insurance Payor` and `Insurance Payor Eligibility Plan` DocTypes are initialized on startup or first query.
3. Server Action `getInsurancePayorsAction()` reads from ERPNext (with Redis cache 1 hour) and merges with local catalog.

---

## 4. Modern Elegant UI Design Specs

### Layout & Visual Hierarchy
- **Dialog Size**: `max-w-2xl` (~680px), centered with `backdrop-blur-md` and smooth opening scale animation.
- **Section 1: Core Patient Identity (Always Visible)**:
  - Full Name (with autofocus if prefilled).
  - Phone with Flag Dropdown + live carrier badge (Vodafone, Orange, e&, WE) or E.164 badge.
  - Gender pills (Male / Female) with emerald ring on selection.
  - Age & DOB bidirectional calculation inputs.
- **Section 2: Location & Address (Collapsible Accordion)**:
  - Header: MapPin icon, title "بيانات العنوان والتواصل", and subtle counter badge.
  - Cascading selects: Country -> Governorate -> City in clean 2-column grid.
  - Detailed Address line.
- **Section 3: Insurance & Referral (Collapsible Accordion)**:
  - Header: ShieldCheck icon, title "بيانات التأمين وجهة التحويل (اختياري)".
  - Searchable "جهة / شركة التأمين" select.
  - Dependent "الفئة / الخطة" select (disabled until company chosen).
  - Policy / Card Number and Expiry Date.
  - Referral Source select.
- **Footer Actions**:
  - Cancel button.
  - Primary Submit button: "تسجيل المريض" with emerald glow, spinner state on submit, and disabled if core validation fails.
