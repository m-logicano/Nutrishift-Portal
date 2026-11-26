# Phase 1 Data Model: Patient Profile & Diagnostics RSC Serialization, Dynamic Locale, and Fail-Loud Hardening

**Feature**: `079-patient-profile-rsc-locale-hardening`  
**Date**: 2026-11-18  

---

## 1. Locale Resolution Domain Model

No database schema migrations are required. This feature introduces strict typed runtime models for locale resolution, centralized configuration, and RSC-safe component boundaries.

### `AdminUiLocale`
- **Values**: `'ar' | 'en'`
- **Source**: Derived from `SupportedLocale` (`'sa' | 'eg' | 'ae' | 'ar' | 'en'`) via `LOCALE_CONFIG` in `src/config/locale.ts`.
- **Mapping Rule**:
  - `'en'` → `{ locale: 'en', dir: 'ltr', intlLocale: 'en-US' }`
  - `'sa' | 'eg' | 'ae' | 'ar'` → `{ locale: 'ar', dir: 'rtl', intlLocale: 'ar-EG' }`
  - Missing cookie (new session) → configured `LOCALE_CONFIG.defaultUiLocale` (`'ar'`, `'rtl'`, `'ar-EG'`)
  - Unrecognized cookie value → structured warning logged with raw cookie value + configured `LOCALE_CONFIG.defaultUiLocale`

### `AdminLocaleResolution`
| Field | Type | Description |
|---|---|---|
| `locale` | `'ar' \| 'en'` | Serializable UI language token passed across RSC boundaries |
| `dir` | `'rtl' \| 'ltr'` | HTML direction attribute for container `<div>` / `<nav>` |
| `intlLocale` | `'ar-EG' \| 'en-US'` | BCP-47 tag for `Date.prototype.toLocaleString` (audit log timestamps) |

---

## 2. Subscription Resolution Model (Rule 14 Enforcement)

### Authoritative Ownership Chain
```
Patient (Clinical EHR)
  └── customer: string | null  ──►  Customer (Commercial Identity)
                                       └── Subscription (Native ERPNext DocType)
                                             ├── tier: SubscriptionTier ('free' | 'standard' | 'vip' | ...)
                                             ├── status: 'Active' | 'Past Due Date' | 'Unpaid' | 'Cancelled' | ...
                                             └── expiresAt: string | null (current_invoice_end / end_date)
```

### Forbidden / Removed Reads
- `Patient.custom_subscription_tier` — **PROHIBITED** in `layout.tsx`, `page.tsx`, `appointments/page.tsx`
- `Patient.custom_subscription_expires_at` — **PROHIBITED** (does not exist on live ERPNext `Patient`, triggers HTTP 417)

### Explicit Snapshot Resolution Rule
1. If `profile.customer` is populated, query `erpnextSubscriptionGateway.getActiveSubscriptionForCustomer(profile.customer)`.
2. If an active `CustomerSubscription` exists, compute snapshot from `(customerSubscription.tier, customerSubscription.expiresAt)`.
3. If `profile.customer` is empty or no active `Subscription` exists, compute snapshot from `(PATIENT_PROFILE_CONFIG.subscription.freeTierKey, null)`.

---

## 3. Centralized Configuration Extensions (`src/config/patient-profile.ts` & `src/config/locale.ts`)

### `LOCALE_CONFIG` (`src/config/locale.ts`)
| Key | Value / Type | Purpose |
|---|---|---|
| `cookieNames` | `['NEXT_LOCALE', 'NS_LOCALE'] as const` | Ordered cookie lookup precedence |
| `supportedLocales` | `['sa', 'eg', 'ae', 'ar', 'en'] as const` | Canonical allowed cookie values |
| `defaultUiLocale` | `'ar' as const` | Configured default when no locale cookie exists |
| `dirByUiLocale` | `{ ar: 'rtl', en: 'ltr' } as const` | Direction lookup |
| `intlByUiLocale` | `{ ar: 'ar-EG', en: 'en-US' } as const` | `Intl` formatting locale lookup |

### `PATIENT_PROFILE_CONFIG` additions (`src/config/patient-profile.ts`)
| Key | Value / Type | Replaces Inline Magic Value |
|---|---|---|
| `auditLogLimit` | `30` | Hardcoded `30` in `audit/page.tsx` |
| `minTelDigits` | `6` | Hardcoded `cleaned.length >= 6` in `PatientProfileHeaderActions.tsx` |
| `missingTimeSortSentinel` | `'23:59:59'` | Hardcoded `'23:59:59'` in `patient-profile-metrics.ts` |
| `defaultBadgeStyle` | `'bg-slate-100 text-slate-700 border-slate-200'` | Inline fallback classes in `PatientAppointmentsList.tsx`, `PatientInvoicesList.tsx`, `assessments/page.tsx` |
| `assessmentStatusStyles` | `Record<'Submitted' \| 'In_Review' \| 'Approved' \| 'Archived' \| 'Conflict', string>` | Inline `STATUS_STYLE` map in `assessments/page.tsx` |

---

## 4. Field State Representation Rules (No Fabricated Clinical Data)

| PatientDoc Field | When Populated | When Null / Empty / Whitespace |
|---|---|---|
| `profile.status` | Exact status (`activeClinicStatus` if `'active'`, else raw ERPNext status) | `copy.header.statusNotRecorded` with neutral badge (never assume `'Active'`) |
| `profile.country` | `profile.country` | `copy.header.contactBar.notRecorded` / `copy.dossier.notRecorded` (never `'Egypt'` / `'مصر'`) |
| `profile.custom_family_role` | `profile.custom_family_role` | `copy.dossier.notRecorded` (never `'Primary Account Holder'`) |
| `profile` in `/appointments` & `/assessments` | Full profile record | Trigger Next.js `notFound()` loudly (never silent `null` degradation) |
