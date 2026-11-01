# Feature Specification: Quick Patient Create Modal Redesign & Comprehensive Intake Integration

**Feature Branch**: `001-quick-patient-modal`  
**Created**: 2026-11-01  
**Status**: Approved  
**Input**: User prompt:
> in modal of "إضافة ملف مريض" /speckit-plan  
> 2 - phone should have country code selection with flag >> don't we already have library for that? also preselected code based on IP (if failed >> locale of app)  
> and so for country field > governorate > city (with lists and locale translations) its previously applied in project "Nutrishift-Business-Website"  
> need modern elegant design easy to read and distinguish  
> 3 - "جهة / شركة التأمين" should be dropdown of value in our system  
> الفئة / الخطة should be from our system for selected insurance company (if not present need to research it and add them)  
> 4 - need to make sure these values are well populated to ERPNext correct fields

---

## User Scenarios & Testing *(mandatory)*

### User Story 1 - Fast Walk-In Intake with GeoIP Phone Country & Flag (Priority: P1)
Receptionist opens the Quick Patient modal ("تسجيل مريض جديد" or "إضافة ملف مريض"). The phone field automatically renders an international flag selector with country dial code, preselected based on the client's detected IP address (or falling back to Egypt `+20` based on app locale). Receptionist enters the patient's phone number and full name; if the selected country is Egypt, carrier recognition (Vodafone, Orange, e&, WE) and 11-digit mask formatting engage immediately.

**Why this priority**:
Front-desk staff must register patients from Egypt and international patients (Gulf countries like Saudi Arabia, UAE, Kuwait, etc.) quickly without manual country code juggling.

**Independent Test**:
1. Open modal -> verify phone country flag matches detected GeoIP (or default `eg`).
2. Type phone `01012345678` -> auto-normalizes and shows Vodafone badge.
3. Switch flag to `SA (+966)` -> mask updates to Saudi format `.. ... ....` and enforces 9 national digits.

**Acceptance Scenarios**:
1. **Given** receptionist opens the modal from Cairo or local dev, **When** modal loads, **Then** phone country is set to Egypt (`eg` / `+20`), displaying the Egyptian flag.
2. **Given** receptionist receives a patient with a Saudi number (`+966 50...`), **When** receptionist selects Saudi Arabia from the flag dropdown, **Then** the mask and validation update to Saudi rules.
3. **Given** GeoIP lookup fails or network is disconnected, **Then** the system gracefully falls back to app locale (`eg` / Egypt).

---

### User Story 2 - Cascading Country > Governorate > City with Arabic Localization (Priority: P2)
Receptionist expands the "بيانات العنوان والتواصل" accordion (or opens full mode). The form displays cascading dropdowns: Country -> Governorate/State -> City.

**Why this priority**:
Accurate patient geographic data enables proper clinic territory assignment in ERPNext and location-aware scheduling, with zero spelling discrepancies.

**Independent Test**:
1. Select Country = "مصر (Egypt)" -> Governorate dropdown displays 27 Egyptian governorates in Arabic (القاهرة، الجيزة، الإسكندرية، etc.).
2. Select Governorate = "القاهرة" -> City dropdown displays Cairo districts/cities in Arabic (مدينة نصر، المعادي، مصر الجديدة، التجمع الخامس، etc.).
3. Changing Country to "المملكة العربية السعودية" clears state/city and populates Saudi provinces (الرياض، مكة المكرمة، الشرقية، etc.).
4. Changing Country in location synchronizes the phone input country code and flag.

**Acceptance Scenarios**:
1. **Given** Country is "مصر", **When** receptionist selects "الجيزة", **Then** the City dropdown populates with Giza cities (الدقي، 6 أكتوبر، الشيخ زايد، العجوزة، etc.).
2. **Given** receptionist changes the Country dropdown, **Then** the phone input country code & flag automatically updates to match the newly selected country.
3. **Given** receptionist changes the phone flag to UAE, **Then** the Country dropdown automatically syncs to UAE.

---

### User Story 3 - System Insurance Payor & Dynamic Tier/Plan Selection (Priority: P3)
Receptionist expands "بيانات التأمين وجهة التحويل (اختياري)". The "جهة / شركة التأمين" field is a searchable dropdown listing all verified insurance companies/payors in the system (e.g. AXA, Bupa, MetLife, Misr Insurance, GIG, MedNet, NextCare, Prime Health, Allianz, Medical Syndicate, etc.). Selecting a company dynamically loads its specific "الفئة / الخطة" (e.g. for AXA: Class A+, Class A, Class B, Class C; for Bupa: Global Elite, Premier, Classic, Essential; for Syndicate: خطة المشروع العلاجي، التكافل المميز).

**Why this priority**:
Prevents free-text errors in insurance billing, ensuring clean claims and instant verification against ERPNext contract rules.

**Independent Test**:
1. Open Insurance section -> select "أكسا للتأمين (AXA)".
2. Verify "الفئة / الخطة" dropdown immediately populates with AXA-specific plans (Class A+, Class A Gold, Class B Silver, Class C Bronze).
3. Switch company to "بوبا للتأمين (Bupa)" -> plans update to (Global Elite, Premier, Classic, Essential).
4. Enter Card / Policy Number and Expiry Date.

**Acceptance Scenarios**:
1. **Given** no insurance company is selected, **Then** the "الفئة / الخطة" dropdown is disabled with placeholder "اختر جهة التأمين أولاً".
2. **Given** an insurance company is selected, **Then** the plans dropdown is enabled with its exact corporate tiers/classes.
3. **Given** ERPNext `Insurance Payor` DocType has newly added payors, **Then** the portal retrieves them dynamically via cached server action.

---

### User Story 4 - High-Fidelity ERPNext Population (Priority: P4)
When submitting the patient registration:
1. `Patient` DocType: captures demographic details, normalized country, mobile, and custom insurance tags.
2. `Address` DocType: creates an Address record linked via Dynamic Link to both `Patient` and `Customer`, with street address, city, state/governorate, and country.
3. `Patient Insurance Policy` DocType: if insurance details are provided, creates an official policy linking `patient`, `insurance_payor`, `insurance_plan`, `policy_number`, and `policy_expiry_date`.

**Why this priority**:
Ensures that registration from the portal creates 100% standard ERPNext records, making patient cards, address tabs, billing invoices, and insurance claims functional in ERPNext Desk without manual administrative rework.

**Independent Test**:
Submit a patient with insurance and address. Verify in ERPNext:
1. `Patient` record created with status Active.
2. `Address` record created with links to `Patient` and `Customer`.
3. `Patient Insurance Policy` created with linked `Insurance Payor` and `Insurance Payor Eligibility Plan`.

---

## Edge Cases
- **Offline / Localhost GeoIP**: If running in local dev or client IP is private/loopback, use dev fallback / default app locale (`EG` / `eg`).
- **Country with No Subdivisions**: If a country has no states in `country-state-city`, the state dropdown is cleanly hidden or replaced by a free-text input without crashing.
- **Uninsured Patient Registration**: If patient is paying cash/uninsured, insurance fields remain completely optional and are omitted from ERPNext policy creation.
- **Duplicate Mobile Number**: Handled cleanly with user-facing warning without breaking the form state.
- **Rapid Payor Switching**: Clearing or switching the insurance payor immediately resets the selected plan to avoid mismatched company-plan pairs.

---

## Requirements *(mandatory)*

### Functional Requirements
- **FR-001**: System MUST integrate international phone input with country code, flag dropdown, search, and live mask formatting.
- **FR-002**: System MUST detect client IP on modal load via `/api/geo-info` and preselect country code and flag, falling back to `eg` (+20) if lookup fails or locale is Egyptian.
- **FR-003**: System MUST provide cascading Country -> Governorate -> City selection using `country-state-city` and Arabic localized names from `src/dictionaries/locations-ar.json`.
- **FR-004**: System MUST synchronize Country selection between the Location section and the Phone input country code.
- **FR-005**: System MUST provide a dynamic "جهة / شركة التأمين" dropdown connected to system insurance payors.
- **FR-006**: System MUST provide a dynamic "الفئة / الخطة" dropdown dependent on the selected insurance payor, populated with researched plans.
- **FR-007**: System MUST populate ERPNext `Patient`, `Address` (with dynamic links to Patient & Customer), and `Patient Insurance Policy` when insurance is specified.
- **FR-008**: System MUST present a modern, elegant visual design with clear section distinctions, high-contrast typography, accessible focus states, and smooth collapsible accordions.
