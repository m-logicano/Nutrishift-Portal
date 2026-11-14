# Data Model: Patient Custom Fields, Fail-Loud Sync & Canonical Cleanup

**Feature**: `060-patient-canonical-sync-cleanup`
**Date**: 2026-11-12

---

## 1. ERPNext External Entities & Non-Destructive Extensions

### 1.1 `Patient` Custom Fields (`Custom Field` records)

Provisioned idempotently via `scripts/erpnext-finance/07-setup-patient-custom-fields.js` (integrated into `scripts/erpnext-finance/setup-all.js`):

| Field Name (`fieldname`) | Field Type | Label | Insert After | Options / Constraints | Default | Purpose |
|---|---|---|---|---|---|---|
| `custom_subscription_tier` | `Select` | `Subscription Tier` | `status` | `free\nstarter\nvip\nintensive\nelite\npaid\npremium\npro\nadmin` | `free` | Authoritative subscription tier used by Portal RBAC, tier overrides, directory filtering, and cohort badges |
| `custom_family_role` | `Select` | `Family Role` | `customer` | `Primary Account Holder\nSpouse\nChild\nParent\nOther` | `Primary Account Holder` | Links dependents under shared Customer billing accounts |
| `custom_primary_patient` | `Link` | `Primary Patient` | `custom_family_role` | `options: "Patient"` | `null` | Self-link to the primary family holder Patient record |
| `custom_trial_redeemed_at` | `Datetime` | `Trial Redeemed At` | `custom_subscription_tier` | Validated MariaDB format `YYYY-MM-DD HH:mm:ss` (`Africa/Cairo`) | `null` | Prevents duplicate free-trial redemptions |

*(Existing untouched `Custom Field`: `Patient-stripe_customer_id` (`Data`, `insert_after: "email"`). Core ERPNext `Patient` DocType JSON and `Property Setter` naming series `PAT-.YYYY.-` are NOT mutated.)*

---

## 2. Portal Domain Query & Type Contracts

### 2.1 `resolvePatientByIdentifier` Query Projection (`src/lib/erpnext/services.ts`)

- **Customer->Patient Query**:
  - Allowed `fields`: `["name","patient_name","customer","mobile","email","status","country","blood_group","sex","custom_subscription_tier","custom_family_role","custom_primary_patient","creation"]`
  - **Removed**: `"primary_healthcare_practitioner"` (non-existent in ERPNext v15 Patient schema; caused HTTP 417).
  - Ordering / selection when `Customer` owns >1 Patient: fetch ordered by `creation asc`; prefer exact `email` match (when email identifier used) -> else `custom_family_role === 'Primary Account Holder'` -> else `patRes[0]`.
- **Phone->Patient Query**:
  - Allowed `fields`: `["name","patient_name","customer","mobile","email","status","country","custom_subscription_tier","custom_family_role","custom_primary_patient","creation"]`
- **Cache Policy**:
  - Login (`loginWithERPNext`) and Sync (`syncMemberWithERPNext`) both pass `{ skipCache: true }` (`revalidate: 0`).

### 2.2 `PatientDirectory` (`src/modules/admin/patient-directory.ts`)

- `listPatients`: `fields` includes `'custom_subscription_tier'` in addition to `'name'`, `'patient_name'`, `'email'`, `'mobile'`, `'customer'`, `'sex'`, `'dob'`, `'blood_group'`, `'country'`, `'status'`, `'creation'`.
- `searchFamilyAccounts`: keeps `'custom_family_role'`, `'custom_primary_patient'` in `fields` (supported once Phase 1 Custom Fields exist).
- Error contract: All three query functions (`listPatients`, `searchPatients`, `searchFamilyAccounts`) throw loudly with structured contextual `Error` on non-404 ERPNext API or schema failures.

### 2.3 `ERPNextPatientGateway` (`src/modules/patients/infrastructure/erpnext-patient.gateway.ts`)

- `findPatientByCode(code)`: returns `null` ONLY on `ERPNextApiError` with `status === 404`; re-throws all other errors loudly.
- `findPatientsByCustomer(customerName)` / `findPatientsByPhone(phoneDigits)`: re-throws errors loudly instead of catching and returning `[]`.

### 2.4 Trial Redemption Timestamp (`src/modules/subscriptions/trial.ts`)

- `consumeTrial(patientId)`: writes `custom_trial_redeemed_at` formatted with `formatClinicDateTime(new Date())` (`YYYY-MM-DD HH:mm:ss` in `Africa/Cairo`), complying with Constitution MariaDB datetime invariants.

---

## 3. Live Beta Cleanup & Clean Recreation State Model (`scripts/erpnext/cleanup-legacy-beta-patients.js`)

### 3.1 Patient Cohort Classification Rules

| Cohort | Rule / Live Members (as of 2026-11-12) | Action |
|---|---|---|
| `PROTECTED_CANONICAL` | Matches `^PAT-\d{4}-\d+$` (`PAT-2026-00001` `سملى سيد`, `PAT-2026-00002` `elhedya site`) | **Preserve untouched** (Patients, Customers, Contacts, Addresses, Appointments, Invoices, Payments, Users) |
| `ORPHAN_DUPLICATE` | `Patient/mdi bridge` (+ `Customer/mdi bridge`, `Contact/mdi bridge-mdi bridge`); orphan Customer/Contact shells `Mahmoud Mostafa - 2`, `Mahmoud Mostafa - 3` | **Delete permanently** (0 appointments/invoices/vitals expected; abort if unexpected submitted docs found unless explicitly scoped) |
| `TEST_FIXTURE_PURGE` | Legacy test junk with no active portal `User` login (`Jane Doe Test` + `Customer/Jane Doe Test - 1`, `Test Sync User` + `Vital Signs 00001..3`, `test`, `Amr`, `قناة ريزاتا - Rizata channel`, `mahmoud food` + cancelled invoices `00008`/`00010`) | **Delete with all related docs**, do **not** recreate |
| `ACTIVE_LEGACY_RECREATE` | Pre-Nov-6 Patients tied to real active beta test `User`s: `mdi bridge - 1` (`mdibridge1@gmail.com`), `Mariam Hassan` (`mariam.hassan.test@nutri-shift.com`), `Mahmoud Mostafa` + `Mahmoud Mostafa - 1` (`mahmoud.mostafa20132013@gmail.com`), `محمود مصطفى` (`0101286655@portal.nutri-shift.com`) | **Delete Patient + related Appointments / Invoices / Payments / Vitals / Contacts / Customers**, **Preserve `User` + `Healthcare Practitioner`**, then **Recreate clean `Customer` + `Patient`** (`PAT-2026-00003+`) |

### 3.2 Strict ERPNext Teardown Order (FK & Ledger Safe)

For each entity slated for deletion:
1. Temporarily set `Accounts Settings.delete_linked_ledger_entries = 1` **only if** submitted/cancelled `Sales Invoice` or `Payment Entry` deletion is needed, wrapped in `try { ... } finally { restore delete_linked_ledger_entries = 0 }`.
2. Cancel any `Payment Entry` (`docstatus = 1`) linked to target Customers (`POST /api/method/frappe.client.cancel`).
3. Cancel any `Sales Invoice` (`docstatus = 1`) linked to target Customers/Patients.
4. Clear/unlink or delete target `Patient Appointment` records referencing target Patients (if ERPNext blocks deleting an Invoice referenced by an Appointment, clear `ref_sales_invoice` or delete Appointment first/unlink).
5. Delete target `Payment Entry` (`docstatus = 0 | 2`).
6. Delete target `Sales Invoice` (`docstatus = 0 | 2`).
7. Delete target `Vital Signs`, `Patient Assessment`, `Address` links, and attached `File` docs pointing exclusively to deleted Patients/Customers.
8. Delete target `Patient`.
9. Delete target `Contact` (clear `customer_primary_contact` on `Customer` if needed first) and `Customer`.
10. **Clean Recreation** (for `ACTIVE_LEGACY_RECREATE` accounts):
    - Create clean `Customer` (`customer_name` without `- 1`, `email_id`, `mobile_no`, `customer_group: "Commercial"`, `territory`).
    - Create clean `Patient` (`first_name`, `patient_name`, `customer: newCustomer.name`, `email`, `mobile`, `sex`, `status: "Active"`, `country: "Egypt"`, `custom_subscription_tier: "free"`, `custom_family_role: "Primary Account Holder"`). ERPNext auto-generates `PAT-2026-00003+` and binds existing `user_id`.
    - Recreate `Patient` only once per unique email (`Mahmoud Mostafa` + `Mahmoud Mostafa - 1` consolidate into ONE clean `Customer/Mahmoud Mostafa` + ONE `Patient/PAT-2026-XXXXX`).
