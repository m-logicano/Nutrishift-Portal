# Data Model: Clinic-Configurable Booking Lead Time Settings

**Feature**: `097-clinic-booking-lead-time` | **Date**: 2026-11-29

## Entities & Schemas

### 1. `BookingChannel` (Config Single Source of Truth)
**Source**: `src/config/appointments.ts`

| Value | Description | Default Lead Time (min) |
|---|---|---|
| `'staff'` | Admin / Reception desk (`getAvailableSlotsAction` when `session.kind === 'staff'`) | `0` |
| `'patient_portal'` | Authenticated Patient Portal (`getAvailableSlotsAction` when `session.kind === 'patient'`) | `30` |
| `'public'` | Unauthenticated Public Booking (`/book`, `getPublicAvailableSlotsAction`, and default fallback) | `30` |

**Bounds (`APPOINTMENTS_CONFIG.leadTimeBounds`)**:
- `minMinutes`: `0`
- `maxMinutes`: `1440` (24 hours)

### 2. `BookingLeadTimeByChannel` (Nested Value Object in `BookingPolicies`)
**Source**: `src/modules/admin/clinic-settings.types.ts` (`BookingLeadTimeByChannelSchema`)

| Field | Type | Constraints | Default Source |
|---|---|---|---|
| `staff` | `number` | integer, `0 <= n <= 1440` | `APPOINTMENTS_CONFIG.leadTimeMinutesByChannel.staff` (`0`) |
| `patient_portal` | `number` | integer, `0 <= n <= 1440` | `APPOINTMENTS_CONFIG.leadTimeMinutesByChannel.patient_portal` (`30`) |
| `public` | `number` | integer, `0 <= n <= 1440` | `APPOINTMENTS_CONFIG.leadTimeMinutesByChannel.public` (`30`) |

### 3. `BookingPolicies` Extension (inside `ClinicDefaults`)
**Persistence**:
- **Primary Store**: ERPNext `Note` (`title = "nutrishift_clinic_defaults"`, JSON `content`)
- **Read Cache**: Redis key `clinic:defaults` (TTL `3600` seconds; refreshed immediately on write)

```text
ClinicDefaults
└── bookingPolicies: BookingPolicies
    ├── defaultDurationMinutes: number
    ├── slotIntervalMinutes: number
    ├── advanceBookingMaxDays: number
    ├── cancellationCutoffHours: number
    ├── reschedulingCutoffHours: number
    ├── slotHoldTimeoutMinutes: number
    ├── autoConfirmOnlineBookings: boolean
    ├── leadTimeMinutesByChannel: BookingLeadTimeByChannel   <-- NEW
    │   ├── staff: number (0..1440, default 0)
    │   ├── patient_portal: number (0..1440, default 30)
    │   └── public: number (0..1440, default 30)
    └── intakeDefaults: { defaultSex, defaultCountry, defaultCustomerGroup }
```

## Data Flow

```text
Admin UI (/admin/settings/booking-policies)
  └─▶ BookingPoliciesForm (submits BookingPolicies)
        └─▶ updateBookingPoliciesAction(policies) [src/actions/admin.ts]
              ├─▶ requireStaff('admin')
              ├─▶ deep-merge bookingPolicies.leadTimeMinutesByChannel
              ├─▶ updateClinicDefaults() [validate via ClinicDefaultsSchema -> ERPNext Note PUT -> Redis SET clinic:defaults]
              └─▶ revalidatePath('/admin/settings/booking-policies', '/admin/appointments', '/appointments', '/book')

Slot Query
  ├─▶ Reception / Portal: getAvailableSlotsAction() -> session.kind === 'staff' ? 'staff' : 'patient_portal'
  └─▶ Public /book:       getPublicAvailableSlotsAction() -> 'public'
        └─▶ getAvailableSlots({ ..., bookingChannel }) [src/modules/appointments/application/get-available-slots.action.ts]
              ├─▶ defaults = await getClinicDefaults() (Redis clinic:defaults -> ERPNext Note -> DEFAULT_CLINIC_DEFAULTS)
              ├─▶ leadTimeMinutes = defaults.bookingPolicies.leadTimeMinutesByChannel[input.bookingChannel]
              └─▶ generateAvailableSlots(..., { leadTimeMinutes })
```
