# Data Model: Clinic Settings & Configuration Schema

**Feature ID**: 029  
**Feature Branch**: `029-clinic-settings-reorg`  
**Date**: 2026-11-06  

---

## 1. Entity Definitions & Extended Schemas

### 1.1 Clinic Profile (`ClinicProfileSchema`)
Represents the organizational, contact, and branding identity of the medical center.

```typescript
export const ClinicProfileSchema = z.object({
  /** Official Arabic clinic name */
  nameAr: z.string().min(2).default('عيادات نوتري شيفت التخصصية'),
  /** Official English clinic name */
  nameEn: z.string().min(2).default('NutriShift Specialized Clinics'),
  /** Official registered company legal name */
  legalName: z.string().default('NutriShift Health Care LLC'),
  /** Tax / VAT Identification number */
  taxId: z.string().default(''),
  /** Commercial Registration (السجل التجاري) */
  commercialRegister: z.string().default(''),
  /** Primary contact telephone */
  phone: z.string().default('+20 100 000 0000'),
  /** Secondary telephone / landline */
  phoneSecondary: z.string().default(''),
  /** Official WhatsApp business contact */
  whatsapp: z.string().default('+20 100 000 0000'),
  /** Official clinic email */
  email: z.string().email().default('info@nutrishift.com'),
  /** Support / Reception desk email */
  supportEmail: z.string().email().default('support@nutrishift.com'),
  /** Official website URL */
  website: z.string().url().default('https://nutrishift.net'),
  /** Physical street address */
  addressStreet: z.string().default('شارع النصر، المعادي'),
  /** City / Governorate */
  city: z.string().default('القاهرة'),
  /** State / Province */
  state: z.string().default('القاهرة'),
  /** Country name */
  country: z.string().default('مصر'),
  /** Postal code */
  postalCode: z.string().default('11728'),
  /** Google Maps location pin URL */
  googleMapsUrl: z.string().default(''),
  /** Clinic primary logo asset URL */
  logoUrl: z.string().default('/logo.png'),
  /** Clinic favicon asset URL */
  faviconUrl: z.string().default('/favicon.ico'),
});

export type ClinicProfile = z.infer<typeof ClinicProfileSchema>;
```

### 1.2 Booking & Appointment Policies (`BookingPoliciesSchema`)
Governs patient intake presets, scheduling horizons, and cancellation cut-off rules.

```typescript
export const BookingPoliciesSchema = z.object({
  /** Fallback duration for services that do not define duration (minutes) */
  defaultDurationMinutes: z.number().int().min(10).max(180).default(30),
  /** Slot interval time grid (minutes) */
  slotIntervalMinutes: z.number().int().min(5).max(60).default(30),
  /** Maximum forward booking horizon in days (e.g. 60 days into future) */
  advanceBookingMaxDays: z.number().int().min(1).max(365).default(60),
  /** Minimum hours before appointment when patient cancellation is permitted */
  cancellationCutoffHours: z.number().int().min(0).max(168).default(12),
  /** Minimum hours before appointment when patient rescheduling is permitted */
  reschedulingCutoffHours: z.number().int().min(0).max(168).default(6),
  /** Duration in minutes a Redis temporary slot lock is held during checkout */
  slotHoldTimeoutMinutes: z.number().int().min(5).max(60).default(15),
  /** Automatically mark online patient bookings as confirmed vs pending approval */
  autoConfirmOnlineBookings: z.boolean().default(true),
  /** Intake defaults for fast patient onboarding */
  intakeDefaults: z.object({
    defaultSex: z.enum(['Male', 'Female', 'Other']).default('Other'),
    defaultCountry: z.string().default('Egypt'),
    defaultCustomerGroup: z.string().default('Commercial'),
  }).default({
    defaultSex: 'Other',
    defaultCountry: 'Egypt',
    defaultCustomerGroup: 'Commercial',
  }),
});

export type BookingPolicies = z.infer<typeof BookingPoliciesSchema>;
```

### 1.3 Currency & FX Rates Settings (`CurrencySettingsSchema`)
Manages the accounting base currency, accepted payment currencies, and exchange rates.

```typescript
export const CurrencySettingsSchema = z.object({
  /** Accounting base currency matching ERPNext Company document (e.g., EGP) */
  baseCurrency: z.string().default('EGP'),
  /** Supported currencies for display and transaction */
  supportedCurrencies: z.array(z.string()).default(['EGP', 'USD', 'SAR', 'AED', 'EUR']),
  /** Currency exchange rates relative to 1 USD or base currency */
  fxRates: z.record(z.string(), z.number().positive()).default({
    USD: 50.0,
    SAR: 13.33,
    AED: 13.61,
    EUR: 54.5,
  }),
  /** Number of decimal places displayed on receipts and screens */
  decimalPrecision: z.number().int().min(0).max(4).default(2),
});

export type CurrencySettings = z.infer<typeof CurrencySettingsSchema>;
```

### 1.4 TV Display & Queue Timing (`QueueDisplaySettings`)
Already specified in `clinic-settings.ts`, with:
- `QueueTimingSettingsSchema`: projectionWindowRank, delayThresholdMinutes, turnaroundBufferMinutes, enableAdaptivePacing, etc.
- `PublicQueueDisplaySettingsSchema`: marqueeTitle, marqueeSpeedSeconds, announcements, publicViewNotes.
- `announcementChime`: audio chime preference (`chime-bell`, `voice-ar`, `none`).

---

## 2. Aggregated `ClinicDefaults` Composite Document

The existing `ClinicDefaultsSchema` in `src/modules/admin/clinic-settings.ts` aggregates these domain schemas:

```text
ClinicDefaults (Stored in ERPNext Note: nutrishift_clinic_defaults & Redis: clinic:defaults)
├── clinicProfile: ClinicProfile
├── bookingPolicies: BookingPolicies
├── currencySettings: CurrencySettings
├── queueTimingSettings: QueueTimingSettings
├── queueWaitThresholds: QueueWaitThresholds
├── publicQueueDisplaySettings: PublicQueueDisplaySettings
├── workingDays: number[]
├── workingHoursStart: string
├── workingHoursEnd: string
├── catalogConfig: CatalogConfig
├── practitionerCommissionRules: Record<string, CommissionRule>
└── documentCategories: string[]
```

---

## 3. Storage & Cache Lifecycle

```text
[Client / Admin View]
         │ (Server Action)
         ▼
[Server Action: updateClinicProfile / updateQueueSettings / etc.]
         │
         ├── 1. Validate boundary with Zod Sub-Schema
         ├── 2. Fetch current ClinicDefaults from Redis/ERPNext
         ├── 3. Merge changes cleanly
         ├── 4. Update ERPNext Note DocType ("nutrishift_clinic_defaults")
         ├── 5. Set Redis Key "clinic:defaults" (TTL: 3600s)
         ├── 6. Record Audit Log in "audit_logs" Table
         └── 7. revalidatePath('/admin/settings/*')
```
