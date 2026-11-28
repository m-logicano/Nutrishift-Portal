# Data Model: Portal Self-Service Profile Management

**Feature**: `096-portal-profile-management`  
**Date**: 2026-11-27

---

## 1. Entities & Ownership Boundaries

| Entity | ERPNext / System Store | Owner / Scope | Editable via Self-Service? |
|---|---|---|---|
| **Frappe `User`** | `User` DocType (keyed by `email`) | Auth credentials & display name | `first_name` (from `fullName`), `new_password` (via `changePortalPasswordAction` only). `email` is immutable. |
| **`Customer`** | `Customer` DocType (`customerId`) | Commercial & account identity | `customer_name` (from `fullName`), `mobile_no`, `territory` (resolved via `resolveCustomerTerritory`). `name` & `email_id` immutable. |
| **`Patient`** | `Patient` DocType (`patientId`, optional) | Clinical EHR demographics | `patient_name`, `mobile`, `country`, `dob`, `sex`, `blood_group`, `marital_status`, `occupation`. Clinical notes, tags, tier, status remain read-only. |
| **`Address`** | `Address` DocType (`addressDocName`, optional) | Residence location | `country`, `state` (Governorate), `city`, `address_line1`, `phone`, linked to `Customer` and `Patient` (if present). |
| **Ghost `Member`** | Ghost CMS Admin API (optional mirror) | Content portal SSO profile | Best-effort non-blocking `name` sync when `GHOST_ADMIN_API_KEY` is configured. |

---

## 2. Read Projection (`PortalProfileSnapshot`)

Hydrated server-side in `src/app/page.tsx` via `getPortalProfileSnapshot({ email, customerId, patientId })`:

```typescript
export interface PortalProfileSnapshot {
  kind: 'customer' | 'patient';
  email: string;                  // Immutable login email
  customerId: string | null;      // Customer.name (read-only)
  patientId: string | null;       // Patient.name e.g. PAT-2026-00001 (read-only)
  fullName: string;               // Patient.patient_name ?? Customer.customer_name ?? session.user.name
  mobile: string;                 // Patient.mobile ?? Customer.mobile_no ?? ''
  country: string;                // Address.country ?? Patient.country ?? 'Egypt'
  countryCode: string;            // ISO-2 derived from country name (e.g. 'EG', 'SA')
  governorate: string;            // Address.state ?? ''
  city: string;                   // Address.city ?? ''
  addressLine1: string;           // Address.address_line1 ?? ''
  addressDocName: string | null;  // Existing primary Address.name for idempotent PUT
  dob: string;                    // Patient.dob (YYYY-MM-DD) or ''
  sex: 'Female' | 'Male' | null;  // Patient.sex
  bloodGroup: string | null;      // Patient.blood_group
  maritalStatus: string | null;   // Patient.marital_status
  occupation: string;             // Patient.occupation ?? ''
  status: string | null;          // Patient.status (read-only)
}
```

---

## 3. Mutation Payloads & Validation Rules

### A. `UpdatePortalProfileInput`
- `fullName`: `string`, trimmed, `2..120` chars, required.
- `mobile`: `string`, trimmed, required, validated with `validatePhoneNumber(mobile, undefined, phoneIso)` matching `phoneCountry` / `countryCode`.
- `phoneCountry`: `string` (`2`-char ISO lowercase, e.g., `'eg'`).
- `country`: `string`, trimmed, non-empty, default `'Egypt'`.
- `countryCode`: `string` (`2`-char ISO uppercase, e.g., `'EG'`).
- `governorate`: `string` (control chars stripped, max `120`), optional.
- `city`: `string` (control chars stripped, max `120`), optional.
- `addressLine1`: `string` (control chars stripped, max `200`), optional.
- **Patient-only fields** (ignored / omitted when session `patientId` is absent):
  - `dob`: `YYYY-MM-DD` matching `isValidPastBirthDate` (not in future, `year >= currentYear - 130`), optional/nullable if previously unset or required when editing an existing Patient.
  - `sex`: `'Female' | 'Male'`.
  - `bloodGroup`: `'' | 'A+' | 'A-' | 'B+' | 'B-' | 'AB+' | 'AB-' | 'O+' | 'O-'`.
  - `maritalStatus`: `'' | 'Single' | 'Married' | 'Divorced' | 'Widowed'`.
  - `occupation`: `string`, trimmed, max `120`, optional.

### B. `ChangePortalPasswordInput`
- `currentPassword`: `string`, `min(1)`.
- `newPassword`: `string`, `min(AUTH_CONFIG.password.minLength)` (`8`), must pass `AUTH_CONFIG.password` weak-sequence & banned-token checks, and must differ from `currentPassword`.
- `confirmPassword`: `string`, must strictly equal `newPassword`.

---

## 4. Per-Target Sync State (`ProfileSyncOutcome`)

Each `updatePortalProfileAction` run records explicit per-target results rather than swallowing partial failures:

| Target | Required? | Action | Failure Behavior |
|---|---|---|---|
| `customer` | When `customerId` exists | `PUT /api/resource/Customer/{customerId}` | Fail loud (`success: false`) with contextual error |
| `patient` | When `patientId` exists | `PUT /api/resource/Patient/{patientId}` | Fail loud (`success: false`) with contextual error |
| `frappeUser` | When `email` exists | `PUT /api/resource/User/{email}` (`first_name`) | Fail loud if ERPNext rejects; log context |
| `address` | When location/address fields supplied or `addressDocName` exists | `PUT` existing or `POST` new primary `Address` | Fail loud (`success: false`) if ERPNext rejects write |
| `ghostMember` | Optional (best-effort) | Update Ghost member `name` by email if configured | Logged as non-blocking warning (matches registration policy) |

---

## 5. Cache Tags & Session Updates

On successful `updatePortalProfileAction`:
- `revalidateTag(\`patient-${patientId}\`, { expire: 0 })` (when `patientId` present)
- `revalidateTag(\`customer-${emailLower}\`, { expire: 0 })`
- `revalidateTag(\`customer-id-${customerId}\`, { expire: 0 })` (when `customerId` present)
- `revalidatePath('/')`
- Client calls `await updateSession({ name: updatedProfile.fullName })` (handled in `src/auth.config.ts` `jwt` callback when `trigger === 'update'`) + `router.refresh()`.
