# UI Contract: QuickPatientCreateDialog Component

## Component Signature
```typescript
interface Props {
  /** Controls modal open/close state */
  open: boolean;
  /** Callback invoked when user requests open state change (e.g. click close, press Esc) */
  onOpenChange: (open: boolean) => void;
  /** Invoked after patient is successfully persisted to ERPNext */
  onCreated: (patient: SelectedPatient) => void;
  /** Pre-populate patient name from appointment search input when search had 0 results */
  prefillName?: string;
  /** Initial mode: 'quick' (walk-in intake) or 'full' (comprehensive patient file with open accordions) */
  initialMode?: 'quick' | 'full';
}

export function QuickPatientCreateDialog(props: Props): JSX.Element;
```

---

## Behavior & Event Contracts

### 1. Initial Mount & GeoIP Auto-Detection
- When `open` transitions from `false` to `true`:
  - Form fields reset to defaults.
  - `patientName` is initialized with `prefillName` (or empty string).
  - Fetches `/api/geo-info` to detect client country.
  - If detected country is `EG` or if GeoIP fails -> phone country defaults to `eg` (+20) and location country to `EG` (مصر).
  - If detected country is `SA` -> phone country defaults to `sa` (+966) and location country to `SA` (المملكة العربية السعودية).
  - Pre-loads insurance payors from `getInsurancePayorsAction()`.
  - Accordion sections are closed by default in `'quick'` mode, or expanded in `'full'` mode.

### 2. International Phone Input Contract
- Renders `react-phone-input-2` with country flags sprite, search bar, and country code prefix.
- As user types into `phone`:
  - Enforces mask formatting based on selected country (e.g. `20 10 1234 5678`).
  - Strips accidental redundant leading zero after dial code.
  - If selected country is Egypt: displays live carrier badge (`Vodafone`, `Orange`, `e&`, `WE`) and validates 11-digit structure.
  - If international country: validates against ITU-T E.164 standard (8-15 digits).
  - When user selects a different country from the flag dropdown, the Location section's `Country` dropdown synchronizes automatically.

### 3. Cascading Location Contract (Country > Governorate > City)
- **Country Select**:
  - Displays list of countries with Arabic localized names from `src/dictionaries/locations-ar.json` (falling back to English).
  - On change: updates `countryCode`, resets `governorate` and `city`, and updates Phone input flag/country.
- **Governorate / State Select**:
  - Displays states/governorates for selected `countryCode` from `country-state-city`.
  - For Egypt: displays 27 governorates in Arabic.
  - On change: updates `governorate`, resets `city`.
- **City Select**:
  - Displays cities for selected `countryCode` and `stateCode`.
  - On change: updates `city`.

### 4. System Insurance Contract ("جهة / شركة التأمين" & "الفئة / الخطة")
- **Insurance Payor Select**:
  - Searchable dropdown listing active system insurance providers (AXA, Bupa, MetLife, Misr Insurance, GIG, MedNet, NextCare, Prime Health, Syndicates).
  - Sourced from ERPNext `Insurance Payor` and verified local registry.
  - On change: immediately filters available plans for the selected payor and resets `insurancePlan`.
- **Insurance Plan Select**:
  - Disabled with prompt "اختر شركة التأمين أولاً" until a payor is selected.
  - When payor is selected: populates with exact plan options (e.g. Class A+, Class A Gold, Premier, VIP, etc.).
- **Card / Policy Details**:
  - Inputs for Policy/Card Number and Expiry Date.

### 5. Form Submission Contract
- Submit button is disabled if `patientName.trim().length < 2` OR `phone.trim().length < 8` OR `isPending`.
- On submission:
  - Invokes `createWalkInPatientAction(payload)` via `useTransition`.
  - On success:
    - Calls `onCreated({ patientId, patientName, email, phone })`.
    - Closes modal.
  - On failure:
    - Displays error alert banner with specific ERPNext or validation message.
    - Preserves user input.
