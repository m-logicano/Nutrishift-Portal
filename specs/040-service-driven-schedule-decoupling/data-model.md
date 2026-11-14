# Data Model: Service-Driven Schedule Decoupling & Legacy Cleanup (Feature 040)

## Conceptual Entities & Domain Boundaries

### 1. Roster Working Period Entity (Decoupled Attendance Model)
A period in a staff member's working schedule defines only presence, not consultation duration.

```typescript
export interface WorkingPeriod {
  id: string;                                   // Unique period identifier (e.g. 'p-sat-1')
  periodName?: string;                          // Optional friendly label (e.g. 'وردية صباحية', 'دوام مسائي')
  fromTime: string;                             // HH:mm 24h format (e.g. '09:00')
  toTime: string;                               // HH:mm 24h format (e.g. '17:00')
  breaks: BreakInterval[];                      // In-period breaks (lunch, prayer, personal)
  slotDurationMinutes?: number;                 // Optional legacy backward-compatibility field (default: 30)
}
```

### 2. Service Catalog Duration Model (Active Authority for Consultations)
The consultation duration is defined at the Service level, optionally overridden per Doctor.

```typescript
// Canonical source in src/modules/catalog/domain/catalog.types.ts
export interface CatalogService {
  id: string;                                   // Service Item code/id
  item_name: string;                            // Arabic service name
  duration_minutes: number;                     // Baseline consultation duration (e.g. 45)
  standard_rate_egp: number;                    // Standard price
}

export interface DoctorServiceOverride {
  custom_duration_minutes?: number;             // Doctor-specific duration override (e.g. 60)
  custom_fee_egp?: number;                      // Doctor-specific price override
}

export interface DoctorCustomization {
  practitioner_id: string;                      // Normalized practitioner identifier
  buffer_minutes: number;                       // Post-consultation buffer time
  service_overrides: Record<string, DoctorServiceOverride>;
}
```

---

## State & Flow Transitions

```mermaid
flowchart TD
    A["Admin opens DefineScheduleModal"] --> B["Admin edits fromTime & toTime"]
    B --> C["Admin optionally adds BreakInterval"]
    C --> D["Admin clicks Save Schedule"]
    D --> E["Save to Redis roster:schedule:{userId}"]
    E --> F["Dual-index to roster:schedule:practitioner:{id}"]
    F --> G["Sync time_slots to ERPNext Practitioner Schedule"]

    H["Patient / Receptionist books Appointment"] --> I["Selects Doctor + Service (e.g. متابعة 30د)"]
    I --> J["getAvailableSlots query"]
    J --> K["Read workingWindows from Redis (Roster)"]
    K --> L["Read doctor duration override or CatalogService.duration_minutes"]
    L --> M["generateAvailableSlots within workingWindows - breaks"]
    M --> N["Available Slots stepped by Service Duration"]
```

---

## Schema Evolution & Compatibility Matrix

| Field | Previous State | Feature 040 State | Migration / Compatibility Action |
|---|---|---|---|
| `WorkingPeriod.slotDurationMinutes` | Required or editable via UI `<select>` | Optional `.default(30)`, completely removed from UI | Existing Redis cache records parse without error. New records serialize with default. |
| `DayWorkingConfig.slotDurationMinutes` | Required or editable | Optional `.default(30)`, hidden from UI | Existing Redis cache records parse without error. |
| `src/modules/appointments/booking.ts` | Deprecated, unused | Deleted | Zero consumers. Removes dead code. |
| `src/modules/appointments/slots.ts` | Deprecated, 1 test caller | Deleted; test updated to `slot-generator.ts` | Unifies slot generation under clean domain layer. |
