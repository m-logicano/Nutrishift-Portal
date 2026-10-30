# Phases 1–3: Deep Implementation Plan
### Nutrishift Portal — Environment-Specific, Task-by-Task

---

## 0. Environment Audit Summary

> [!NOTE]
> Based on full codebase analysis. Everything below is calibrated to exactly what you have.

### What you have (no re-install needed)
| Package | Version | Used for |
|---|---|---|
| `next` | 16.4.3 | App Router, Server Actions, `unstable_cache` |
| `react` / `react-dom` | 19.3.0 | Concurrent rendering, `useOptimistic`, `useTransition` |
| `zod` | ^4.6.7 | All schema validation (use `z.object` everywhere) |
| `react-hook-form` + `@hookform/resolvers` | ^7 / ^6 | Form handling in client components |
| `ioredis` + `bullmq` | ^6 / ^6.5 | Redis atomic ops + async job queues |
| `stripe` | ^23 | Stripe checkout + webhook processing |
| `resend` | ^6.35 | Email delivery |
| `lucide-react` | ^1.62 | Icons — use consistently |
| `@radix-ui/react-dialog` | ^1.3 | Dialog primitives — **already installed, use this** |
| `tailwind-merge` + `clsx` | ^3 / ^2 | Class merging — use `cn()` utility |
| `server-only` | ^0.0.1 | Guard server modules |

### Patterns you already follow (keep consistent)
- **Server Actions**: `'use server'` + `requireAuth()` guard + Zod parse + try/catch
- **ERPNext**: `erpnext.get/post/put()` with Zod schema + cache tags
- **Redis**: `acquireIdempotencyLock()` for writes, `checkRateLimit()` for quotas
- **Queue**: `getNotificationQueue().add()` for async work
- **UI**: CSS class names from Ghost Portal (`gh-portal-*`, `gh-btn-*`) + Tailwind for new components
- **Modal pattern**: Custom overlay div with `onClick=stopPropagation` (see `MeasurementModal`)

### Packages to ADD (one install command)
```bash
pnpm add date-fns @radix-ui/react-select @radix-ui/react-tabs @radix-ui/react-popover
```

| Package | Why |
|---|---|
| `date-fns` | Pure date math for proration, slot generation, calendar grids — zero side effects |
| `@radix-ui/react-select` | Practitioner/time selector dropdown, already brand-consistent |
| `@radix-ui/react-tabs` | Booking modal step tabs (Step 1 → 2 → 3) |
| `@radix-ui/react-popover` | Calendar day picker popover for date selection |

> [!TIP]
> Do NOT add `react-calendar`, `react-date-picker`, or `react-big-calendar`. They bring in heavy deps and fight your RTL/Arabic setup. Build the slot grid inline — it's only 2 days of work.

---

## Phase 1A: Service Catalog & Price Snapshotting

### ERPNext DocType Mapping
```
Legacy "Service"        → ERPNext Item (Healthcare Item Group)
Legacy "Package"        → ERPNext Item (with is_package=1 or custom_is_bundle)
Legacy "DoctorCustom"  → ERPNext "Fee Validity" or custom "Practitioner Price Override"
Legacy "ReferenceSnap" → JSON field on Patient Appointment: custom_price_snapshot (Text)
```

### New files to create

**`src/modules/catalog/types.ts`**
```typescript
import { z } from 'zod';

export const CatalogItemSchema = z.object({
  id: z.string(),                      // ERPNext Item.name
  code: z.string(),
  nameAr: z.string(),
  nameEn: z.string(),
  type: z.enum(['service', 'package']),
  defaultPriceEGP: z.number(),
  defaultPriceUSD: z.number(),
  durationMinutes: z.number().int().positive(),
  isActive: z.boolean().default(true),
  // For packages: list of included services
  bundledServices: z.array(z.object({
    serviceId: z.string(),
    quantity: z.number().int().positive().default(1),
  })).optional(),
  discountType: z.enum(['percentage', 'fixed']).optional(),
  discountValue: z.number().optional(),
});
export type CatalogItem = z.infer<typeof CatalogItemSchema>;

export const PractitionerOverrideSchema = z.object({
  practitionerId: z.string(),
  itemId: z.string(),
  customPriceEGP: z.number().optional(),
  customPriceUSD: z.number().optional(),
  customDurationMinutes: z.number().optional(),
  isAvailable: z.boolean().default(true),
});
export type PractitionerOverride = z.infer<typeof PractitionerOverrideSchema>;

export const PriceSnapshotSchema = z.object({
  itemId: z.string(),
  itemNameAr: z.string(),
  itemNameEn: z.string(),
  practitionerId: z.string(),
  basePriceEGP: z.number(),
  practitionerOverrideEGP: z.number().nullable(),
  discountAmountEGP: z.number().default(0),
  netPriceEGP: z.number(),               // Final locked price
  durationMinutes: z.number(),
  currency: z.string().default('EGP'),
  capturedAt: z.string().datetime(),      // ISO — immutable after capture
});
export type PriceSnapshot = z.infer<typeof PriceSnapshotSchema>;
```

**`src/modules/catalog/pricing.ts`**
```typescript
import 'server-only';
import type { CatalogItem, PractitionerOverride, PriceSnapshot } from './types';

/**
 * Computes the effective price and duration for a specific item+practitioner pair.
 * Pure function — no external calls, fully testable.
 */
export function computeEffectivePrice(
  item: CatalogItem,
  override: PractitionerOverride | null,
  currency: 'EGP' | 'USD' = 'EGP'
): { netPrice: number; duration: number; breakdown: Record<string, number> } {
  const basePrice = currency === 'EGP' ? item.defaultPriceEGP : item.defaultPriceUSD;
  const effectivePrice = override?.customPriceEGP ?? basePrice;
  const effectiveDuration = override?.customDurationMinutes ?? item.durationMinutes;

  // Apply bundle discount if package
  let discountAmount = 0;
  if (item.type === 'package' && item.discountType && item.discountValue) {
    if (item.discountType === 'percentage') {
      discountAmount = Math.round(effectivePrice * (item.discountValue / 100));
    } else {
      discountAmount = item.discountValue;
    }
  }

  const netPrice = Math.max(0, effectivePrice - discountAmount);

  return {
    netPrice,
    duration: effectiveDuration,
    breakdown: { basePrice, practitionerOverride: effectivePrice, discountAmount, netPrice },
  };
}

/**
 * Creates an immutable price snapshot at booking time.
 * Store this JSON directly in Patient Appointment.custom_price_snapshot
 */
export function captureSnapshot(
  item: CatalogItem,
  practitionerId: string,
  override: PractitionerOverride | null,
  currency: 'EGP' | 'USD' = 'EGP'
): PriceSnapshot {
  const { netPrice, duration, breakdown } = computeEffectivePrice(item, override, currency);

  return {
    itemId: item.id,
    itemNameAr: item.nameAr,
    itemNameEn: item.nameEn,
    practitionerId,
    basePriceEGP: breakdown.basePrice,
    practitionerOverrideEGP: override?.customPriceEGP ?? null,
    discountAmountEGP: breakdown.discountAmount,
    netPriceEGP: netPrice,
    durationMinutes: duration,
    currency,
    capturedAt: new Date().toISOString(),
  };
}
```

**`src/modules/catalog/service.ts`**
```typescript
import 'server-only';
import { unstable_cache } from 'next/cache';
import { z } from 'zod';
import { erpnext } from '@/lib/erpnext/client';
import { CatalogItemSchema, PractitionerOverrideSchema } from './types';
import type { CatalogItem, PractitionerOverride } from './types';

// Fetch active catalog items from ERPNext Item doctype
export const getCatalogItems = unstable_cache(
  async (): Promise<CatalogItem[]> => {
    const raw = await erpnext.get(
      '/api/resource/Item?filters=[["item_group","in","Healthcare,Clinical Services"]]&fields=["name","item_code","item_name","standard_rate","custom_duration_minutes","custom_is_package","custom_name_ar"]&limit_page_length=50',
      z.array(z.any()),
      { revalidate: 3600 }
    );
    // Map ERPNext shape → CatalogItem
    return (raw || []).map((i: any) => ({
      id: i.name,
      code: i.item_code,
      nameAr: i.custom_name_ar || i.item_name,
      nameEn: i.item_name,
      type: i.custom_is_package ? 'package' : 'service',
      defaultPriceEGP: i.standard_rate || 0,
      defaultPriceUSD: Math.round((i.standard_rate || 0) / 30), // exchange estimate
      durationMinutes: i.custom_duration_minutes || 30,
      isActive: true,
    }));
  },
  ['catalog-items'],
  { tags: ['catalog'], revalidate: 3600 }
);

// Fetch practitioner price overrides
export const getPractitionerOverrides = unstable_cache(
  async (practitionerId: string): Promise<PractitionerOverride[]> => {
    // Query custom "Practitioner Price Override" doctype if you create it
    // OR use Fee Validity doctype from Marley HMS
    const raw = await erpnext.get(
      `/api/resource/Fee Validity?filters=[["practitioner","=","${practitionerId}"]]&fields=["name","practitioner","item","custom_price_egp","custom_duration"]`,
      z.array(z.any()),
      { tags: [`overrides-${practitionerId}`], revalidate: 1800 }
    ).catch(() => []);

    return (raw || []).map((r: any) => ({
      practitionerId,
      itemId: r.item,
      customPriceEGP: r.custom_price_egp || undefined,
      customDurationMinutes: r.custom_duration || undefined,
      isAvailable: true,
    }));
  },
  ['practitioner-overrides'],
  { tags: ['catalog'], revalidate: 1800 }
);
```

---

## Phase 1B: Appointment Booking & Slot Engine

### ERPNext DocType Mapping (confirmed from your `services.ts`)
```
Appointment   → Patient Appointment (DocType)
Visit/Session → Patient Encounter (DocType)
Queue token   → Redis only (ephemeral, no DB row needed)
Slot lock     → Redis SETNX (2-minute hold, atomic)
```

### New files to create

**`src/modules/appointments/types.ts`**
```typescript
import { z } from 'zod';

export const SlotSchema = z.object({
  date: z.string(),          // YYYY-MM-DD
  startTime: z.string(),     // HH:mm (24h)
  endTime: z.string(),
  durationMinutes: z.number().int().positive(),
  isAvailable: z.boolean(),
  isLocked: z.boolean(),     // Redis 2-min hold by another patient
});
export type Slot = z.infer<typeof SlotSchema>;

export const BookingInputSchema = z.object({
  patientId: z.string().min(1),
  practitionerId: z.string().min(1),
  itemId: z.string().min(1),
  date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  startTime: z.string().regex(/^\d{2}:\d{2}$/),
  currency: z.enum(['EGP', 'USD']).default('EGP'),
  notes: z.string().max(500).optional(),
});
export type BookingInput = z.infer<typeof BookingInputSchema>;

export const AppointmentSchema = z.object({
  id: z.string(),            // ERPNext name e.g. APP-0001
  patientId: z.string(),
  practitionerId: z.string(),
  practitionerName: z.string().optional(),
  date: z.string(),
  startTime: z.string(),
  endTime: z.string().optional(),
  status: z.enum(['Scheduled', 'Closed', 'Cancelled', 'No Show']),
  googleMeetLink: z.string().url().optional().nullable(),
  notes: z.string().optional().nullable(),
  priceSnapshot: z.string().optional().nullable(), // JSON string
  queuePosition: z.number().optional(),
});
export type Appointment = z.infer<typeof AppointmentSchema>;

export const EncounterSchema = z.object({
  id: z.string(),
  appointmentId: z.string().optional(),
  patientId: z.string(),
  practitionerId: z.string(),
  date: z.string(),
  status: z.enum(['Open', 'Closed']),
  clinicalNotes: z.string().optional().nullable(),
  dietaryRecommendations: z.string().optional().nullable(),
});
export type Encounter = z.infer<typeof EncounterSchema>;
```

**`src/modules/appointments/slots.ts`**
```typescript
import 'server-only';
import { addMinutes, format, parse, isAfter, isBefore } from 'date-fns';
import { redis } from '@/lib/redis/client';
import { erpnext } from '@/lib/erpnext/client';
import { z } from 'zod';
import type { Slot } from './types';

const SLOT_LEASE_TTL = 120; // 2 minutes

/**
 * Atomically acquires a 2-minute slot hold in Redis.
 * Prevents double-booking under concurrent requests.
 */
export async function acquireSlotLease(
  practitionerId: string,
  date: string,
  startTime: string
): Promise<boolean> {
  const key = `slot-lease:${practitionerId}:${date}:${startTime}`;
  const result = await redis.set(key, '1', 'EX', SLOT_LEASE_TTL, 'NX');
  return result === 'OK';
}

export async function releaseSlotLease(
  practitionerId: string,
  date: string,
  startTime: string
): Promise<void> {
  await redis.del(`slot-lease:${practitionerId}:${date}:${startTime}`);
}

export async function isSlotLocked(
  practitionerId: string,
  date: string,
  startTime: string
): Promise<boolean> {
  const exists = await redis.exists(`slot-lease:${practitionerId}:${date}:${startTime}`);
  return exists === 1;
}

/**
 * Generates available slots for a practitioner on a given date.
 * Queries ERPNext Practitioner Schedule + existing Patient Appointments.
 */
export async function getAvailableSlots(
  practitionerId: string,
  date: string,       // YYYY-MM-DD
  durationMinutes: number
): Promise<Slot[]> {
  // 1. Fetch practitioner's schedule windows from ERPNext
  const dayOfWeek = new Date(date).toLocaleDateString('en-US', { weekday: 'long' });
  const scheduleRaw = await erpnext.get(
    `/api/resource/Practitioner Schedule?filters=[["practitioner","=","${practitionerId}"]]&fields=["schedule_details"]`,
    z.array(z.any()),
    { tags: [`schedule-${practitionerId}`], revalidate: 900 }
  ).catch(() => []);

  // Parse schedule windows for this day of week
  const workWindows: { from: string; to: string }[] = [];
  for (const sched of scheduleRaw || []) {
    for (const detail of sched.schedule_details || []) {
      if (detail.day === dayOfWeek) {
        workWindows.push({ from: detail.from_time, to: detail.to_time });
      }
    }
  }

  // Default: 10:00–22:00 if no schedule configured yet
  if (workWindows.length === 0) {
    workWindows.push({ from: '10:00:00', to: '22:00:00' });
  }

  // 2. Fetch existing appointments on this date
  const existingRaw = await erpnext.get(
    `/api/resource/Patient Appointment?filters=[["practitioner","=","${practitionerId}"],["appointment_date","=","${date}"],["status","!=","Cancelled"]]&fields=["appointment_time","custom_duration_minutes","status"]`,
    z.array(z.any()),
    { tags: [`slots-${practitionerId}-${date}`], revalidate: 60 }
  ).catch(() => []);

  // Build occupied time ranges
  const occupied = (existingRaw || []).map((a: any) => {
    const start = parse(`${date} ${a.appointment_time}`, 'yyyy-MM-dd HH:mm:ss', new Date());
    return {
      start,
      end: addMinutes(start, a.custom_duration_minutes || durationMinutes),
    };
  });

  // 3. Generate slots across all work windows
  const slots: Slot[] = [];
  const now = new Date();

  for (const window of workWindows) {
    const windowStart = parse(`${date} ${window.from}`, 'yyyy-MM-dd HH:mm:ss', new Date());
    const windowEnd   = parse(`${date} ${window.to}`,   'yyyy-MM-dd HH:mm:ss', new Date());

    let cursor = windowStart;
    while (isBefore(addMinutes(cursor, durationMinutes), windowEnd) || 
           addMinutes(cursor, durationMinutes).getTime() === windowEnd.getTime()) {
      const slotEnd = addMinutes(cursor, durationMinutes);

      // Skip past slots (add 30-min buffer)
      if (!isAfter(cursor, addMinutes(now, 30))) {
        cursor = addMinutes(cursor, durationMinutes);
        continue;
      }

      const startStr = format(cursor, 'HH:mm');
      const endStr   = format(slotEnd, 'HH:mm');

      // Check if this slot overlaps with any existing appointment
      const isOccupied = occupied.some(
        (o) => isBefore(cursor, o.end) && isAfter(slotEnd, o.start)
      );

      // Check Redis lease (another patient is booking this right now)
      const isLeased = await isSlotLocked(practitionerId, date, startStr);

      slots.push({
        date,
        startTime: startStr,
        endTime: endStr,
        durationMinutes,
        isAvailable: !isOccupied,
        isLocked: isLeased,
      });

      cursor = addMinutes(cursor, durationMinutes);
    }
  }

  return slots;
}
```

**`src/modules/appointments/booking.ts`**
```typescript
import 'server-only';
import { z } from 'zod';
import { revalidateTag } from 'next/cache';
import { erpnext } from '@/lib/erpnext/client';
import { acquireIdempotencyLock } from '@/lib/redis/idempotency';
import { acquireSlotLease, releaseSlotLease } from './slots';
import { getCatalogItems, getPractitionerOverrides } from '@/modules/catalog/service';
import { captureSnapshot } from '@/modules/catalog/pricing';
import { sendNotification } from '@/modules/notifications/service';
import { BookingInputSchema } from './types';
import type { BookingInput, Appointment } from './types';

const ERPNextAppointmentResponseSchema = z.object({
  name: z.string(),
  patient: z.string(),
  practitioner: z.string().optional(),
  appointment_date: z.string().optional(),
  appointment_time: z.string().optional(),
  status: z.string().default('Scheduled'),
  google_meet_link: z.string().optional().nullable(),
});

export async function createAppointment(
  input: BookingInput,
  patientEmail: string
): Promise<{ success: true; appointment: Appointment } | { success: false; error: string }> {

  // 1. Validate input
  const parsed = BookingInputSchema.safeParse(input);
  if (!parsed.success) {
    return { success: false, error: parsed.error.issues[0].message };
  }

  const { patientId, practitionerId, itemId, date, startTime, notes, currency } = parsed.data;
  const idempotencyKey = `appointment:${patientId}:${practitionerId}:${date}:${startTime}`;

  // 2. Idempotency: prevent double-submit
  const isNew = await acquireIdempotencyLock(idempotencyKey, 300); // 5 min
  if (!isNew) {
    return { success: false, error: 'تم إرسال طلب الحجز مسبقاً. يرجى الانتظار.' };
  }

  // 3. Acquire Redis slot lease (2-minute atomic hold)
  const leaseAcquired = await acquireSlotLease(practitionerId, date, startTime);
  if (!leaseAcquired) {
    return { success: false, error: 'الموعد محجوز الآن من قِبل مريض آخر. يرجى اختيار موعد مختلف.' };
  }

  try {
    // 4. Load catalog item + practitioner overrides → capture price snapshot
    const [items, overrides] = await Promise.all([
      getCatalogItems(),
      getPractitionerOverrides(practitionerId),
    ]);

    const item = items.find((i) => i.id === itemId);
    if (!item) {
      await releaseSlotLease(practitionerId, date, startTime);
      return { success: false, error: 'الخدمة المحددة غير موجودة في الكتالوج.' };
    }

    const override = overrides.find((o) => o.itemId === itemId) ?? null;
    const snapshot = captureSnapshot(item, practitionerId, override, currency);

    // 5. Create Patient Appointment in ERPNext
    const erpAppt = await erpnext.post(
      '/api/resource/Patient Appointment',
      ERPNextAppointmentResponseSchema,
      {
        patient: patientId,
        practitioner: practitionerId,
        appointment_date: date,
        appointment_time: `${startTime}:00`,
        custom_duration_minutes: snapshot.durationMinutes,
        custom_item_id: itemId,
        custom_price_snapshot: JSON.stringify(snapshot),
        notes: notes || '',
        status: 'Scheduled',
      },
      { apiKey: process.env.ERPNEXT_ADMIN_API_KEY, apiSecret: process.env.ERPNEXT_ADMIN_API_SECRET }
    );

    // 6. Revalidate cache tags
    revalidateTag(`patient-${patientId}`);
    revalidateTag(`slots-${practitionerId}-${date}`);
    revalidateTag('doctype-patient_appointment');

    // 7. Enqueue async confirmation notification (non-blocking)
    await sendNotification({
      channel: 'email',
      type: 'appointment_reminder',
      to: patientEmail,
      patientId,
      templateData: {
        patientName: '', // filled by worker from patientId lookup
        date,
        startTime,
        practitionerName: practitionerId,
        serviceName: item.nameAr,
        price: String(snapshot.netPriceEGP),
      },
    });

    return {
      success: true,
      appointment: {
        id: erpAppt.name,
        patientId,
        practitionerId,
        date,
        startTime,
        status: 'Scheduled',
        priceSnapshot: JSON.stringify(snapshot),
      },
    };
  } catch (err) {
    console.error('[Booking Error]:', err);
    await releaseSlotLease(practitionerId, date, startTime);
    return { success: false, error: 'حدث خطأ أثناء إنشاء الموعد. يرجى المحاولة مرة أخرى.' };
  }
}

export async function cancelAppointment(
  appointmentId: string,
  patientId: string,
  reason?: string
): Promise<{ success: boolean; error?: string }> {
  const isNew = await acquireIdempotencyLock(`cancel:${appointmentId}`);
  if (!isNew) return { success: true }; // Already cancelled

  try {
    await erpnext.put(
      `/api/resource/Patient Appointment/${encodeURIComponent(appointmentId)}`,
      z.any(),
      { status: 'Cancelled', notes: reason || 'Cancelled by patient' },
      { apiKey: process.env.ERPNEXT_ADMIN_API_KEY, apiSecret: process.env.ERPNEXT_ADMIN_API_SECRET }
    );
    revalidateTag(`patient-${patientId}`);
    revalidateTag('doctype-patient_appointment');
    return { success: true };
  } catch (err) {
    console.error('[Cancel Error]:', err);
    return { success: false, error: 'فشل إلغاء الموعد. يرجى التواصل مع الدعم.' };
  }
}
```

**`src/actions/appointments.ts`** — Server Actions (used directly in UI)
```typescript
'use server';

import { requireAuth } from '@/lib/auth/guards';
import { createAppointment, cancelAppointment } from '@/modules/appointments/booking';
import { getAvailableSlots } from '@/modules/appointments/slots';
import { z } from 'zod';

// Action: Fetch available slots for a practitioner + date + duration
export async function getAvailableSlotsAction(
  practitionerId: string,
  date: string,
  durationMinutes: number
) {
  await requireAuth(); // Must be logged in to see slots
  return getAvailableSlots(practitionerId, date, durationMinutes);
}

// Action: Book an appointment
export async function bookAppointmentAction(formData: FormData) {
  const { patientId, email } = await requireAuth();

  const input = {
    patientId,
    practitionerId: formData.get('practitionerId') as string,
    itemId: formData.get('itemId') as string,
    date: formData.get('date') as string,
    startTime: formData.get('startTime') as string,
    notes: (formData.get('notes') as string) || undefined,
    currency: 'EGP' as const,
  };

  return createAppointment(input, email);
}

// Action: Cancel appointment
export async function cancelAppointmentAction(appointmentId: string, reason?: string) {
  const { patientId } = await requireAuth();
  return cancelAppointment(appointmentId, patientId, reason);
}
```

### ERPNext DocType fields to add (custom fields via ERPNext UI)

On `Patient Appointment` DocType, add these Custom Fields:
| Field Name | Type | Label |
|---|---|---|
| `custom_duration_minutes` | Int | Duration (minutes) |
| `custom_item_id` | Link (Item) | Service / Package |
| `custom_price_snapshot` | Long Text | Price Snapshot (JSON) |

---

## Phase 1B UI: Appointment Booking Component

### New components to create

**`src/components/portal/AppointmentBookingModal.tsx`**

Multi-step booking modal using `@radix-ui/react-dialog` (already installed) + `@radix-ui/react-tabs` (new install):

```
Step 1: Choose Service/Package
  ├── CatalogItemCard[] (grid)
  └── Each shows: nameAr, price, duration, "اختر هذه الخدمة" button

Step 2: Choose Date & Time
  ├── Simple inline calendar (7-day horizontal scroll of buttons)
  ├── Available slots grid (morning / evening sections)
  └── "احتجز هذا الموعد مؤقتاً (2 دقيقة)" — acquire Redis lease on selection

Step 3: Confirm & Book
  ├── Price summary: basePrice → override → discount → netPrice
  ├── Notes textarea
  └── Submit → bookAppointmentAction()
```

UI conventions to follow (matching your existing patterns):
- Overlay: `gh-portal-modal-overlay` + `gh-portal-modal-card`
- Inputs: `gh-portal-input` class
- Buttons: `gh-btn-accent` for primary CTA
- Colors: `var(--ns-forest)` = green, `#C59B48` = gold
- Typography: `font-cairo` for Arabic text
- Lucide icons already installed: use `Calendar`, `Clock`, `CheckCircle2`, `AlertCircle`, `ChevronRight`

**`src/components/portal/AppointmentsWidget.tsx`** — Replaces the empty encounters section in `UnifiedPortalApp.tsx`

```
Current (lines 1067-1091): Static placeholder with no data
Replace with: Live appointments data from ERPNext

Layout:
┌─────────────────────────────────────────────┐
│ 📅 الموعد القادم                             │
│ الثلاثاء 5 نوفمبر 2026 — 11:00 ص             │
│ د. سارة — استشارة تغذية متكاملة (45 دق)       │
│ [🎥 انضم للجلسة] [📅 أضف للتقويم] [إلغاء]   │
├─────────────────────────────────────────────┤
│ 🏥 سجل الجلسات السابقة                       │
│ [Session Card Row × N]                       │
│   ┌── التاريخ ── الخدمة ── المدة ── ملخص ──┐│
└─────────────────────────────────────────────┘
```

**Integration point**: Update `src/app/page.tsx` to also fetch appointments:
```typescript
// Add to Promise.all in HomePage:
getPatientAppointments(patientId),  // already exists in services.ts!
```

---

## Phase 1C: Refund Engine

### New file: `src/modules/billing/refund.ts`
```typescript
import 'server-only';
import { z } from 'zod';
import { erpnext } from '@/lib/erpnext/client';
import { acquireIdempotencyLock } from '@/lib/redis/idempotency';
import { revalidateTag } from 'next/cache';

export interface RefundRequest {
  invoiceId: string;         // ERPNext Sales Invoice name
  refundAmountEGP: number;
  reason: string;
  idempotencyKey: string;
  requestedByPatientId: string;
}

export interface RefundResult {
  success: boolean;
  creditNoteId?: string;
  error?: string;
}

/**
 * Issues an immutable ERPNext Credit Note (compensating entry).
 * Never mutates the original invoice — follows double-entry accounting.
 */
export async function issueRefund(req: RefundRequest): Promise<RefundResult> {
  // 1. Idempotency: prevent duplicate refund submissions
  const isNew = await acquireIdempotencyLock(`refund:${req.idempotencyKey}`);
  if (!isNew) {
    return { success: false, error: 'طلب الاسترداد مُعالَج مسبقاً.' };
  }

  try {
    // 2. Fetch original invoice to validate refundable amount
    const invoice = await erpnext.get(
      `/api/resource/Sales Invoice/${encodeURIComponent(req.invoiceId)}`,
      z.object({
        name: z.string(),
        customer: z.string(),
        grand_total: z.number(),
        outstanding_amount: z.number().optional(),
        status: z.string(),
        currency: z.string().default('EGP'),
        items: z.array(z.object({
          item_code: z.string().optional(),
          item_name: z.string().optional(),
          qty: z.number().default(1),
          rate: z.number().default(0),
        })).default([]),
      }),
      { apiKey: process.env.ERPNEXT_ADMIN_API_KEY, apiSecret: process.env.ERPNEXT_ADMIN_API_SECRET }
    );

    const maxRefundable = invoice.outstanding_amount ?? invoice.grand_total;
    if (req.refundAmountEGP > maxRefundable) {
      return { success: false, error: `الحد الأقصى للمبلغ المسترد هو ${maxRefundable} ${invoice.currency}` };
    }

    // 3. Create Credit Note (return invoice) — docstatus=1 makes it immutable
    const creditNote = await erpnext.post(
      '/api/resource/Sales Invoice',
      z.object({ name: z.string() }),
      {
        is_return: 1,
        return_against: req.invoiceId,
        customer: invoice.customer,
        remarks: `استرداد: ${req.reason}`,
        items: invoice.items.slice(0, 1).map((i) => ({
          item_code: i.item_code,
          item_name: i.item_name,
          qty: -1,
          rate: req.refundAmountEGP,
          amount: -req.refundAmountEGP,
        })),
        docstatus: 1, // Submit immediately — immutable double-entry record
      },
      { apiKey: process.env.ERPNEXT_ADMIN_API_KEY, apiSecret: process.env.ERPNEXT_ADMIN_API_SECRET }
    );

    revalidateTag(`patient-${req.requestedByPatientId}`);
    revalidateTag('doctype-sales_invoice');

    return { success: true, creditNoteId: creditNote.name };
  } catch (err) {
    console.error('[Refund Error]:', err);
    return { success: false, error: 'فشل إصدار مستند الاسترداد. يرجى التواصل مع الدعم.' };
  }
}
```

---

## Phase 2: Subscription Proration Engine

### New files under `src/modules/subscriptions/`

**`src/modules/subscriptions/proration.ts`**
```typescript
import { differenceInDays } from 'date-fns';
import type { PlanDefinition } from './types';

export interface ProrationResult {
  unusedDays: number;
  totalCycleDays: number;
  unusedValueEGP: number;
  unusedValueUSD: number;
  newPlanCostEGP: number;
  newPlanCostUSD: number;
  amountDueEGP: number;
  amountDueUSD: number;
  isFreeUpgrade: boolean; // true = credit covers new plan, no charge needed
}

/**
 * Pure, deterministic proration engine.
 * Uses date-fns for safe calendar math. Zero side effects.
 */
export function computeProration(params: {
  currentPlan: PlanDefinition;
  cycleStart: Date;
  cycleEnd: Date;
  asOf: Date;
  newPlan: PlanDefinition;
}): ProrationResult {
  const { currentPlan, cycleStart, cycleEnd, asOf, newPlan } = params;

  const totalCycleDays = Math.max(1, differenceInDays(cycleEnd, cycleStart));
  const unusedDays = Math.max(0, differenceInDays(cycleEnd, asOf));

  const unusedRatioEGP = (unusedDays / totalCycleDays) * currentPlan.priceEGP;
  const unusedRatioUSD = (unusedDays / totalCycleDays) * currentPlan.priceUSD;

  // Round to 2 decimal places for display
  const unusedValueEGP = Math.round(unusedRatioEGP * 100) / 100;
  const unusedValueUSD = Math.round(unusedRatioUSD * 100) / 100;

  const amountDueEGP = Math.max(0, newPlan.priceEGP - unusedValueEGP);
  const amountDueUSD = Math.max(0, newPlan.priceUSD - unusedValueUSD);

  return {
    unusedDays,
    totalCycleDays,
    unusedValueEGP,
    unusedValueUSD,
    newPlanCostEGP: newPlan.priceEGP,
    newPlanCostUSD: newPlan.priceUSD,
    amountDueEGP: Math.round(amountDueEGP),
    amountDueUSD: Math.round(amountDueUSD * 100) / 100,
    isFreeUpgrade: amountDueEGP === 0,
  };
}
```

**`src/modules/subscriptions/trial.ts`**
```typescript
import 'server-only';
import { z } from 'zod';
import { erpnext } from '@/lib/erpnext/client';

/** Checks if patient is eligible for trial (one-time, lifetime). */
export async function isTrialEligible(patientId: string): Promise<boolean> {
  const patient = await erpnext.get(
    `/api/resource/Patient/${encodeURIComponent(patientId)}`,
    z.object({ custom_trial_redeemed_at: z.string().optional().nullable() }),
    { apiKey: process.env.ERPNEXT_ADMIN_API_KEY, apiSecret: process.env.ERPNEXT_ADMIN_API_SECRET }
  ).catch(() => null);

  return !patient?.custom_trial_redeemed_at;
}

/** Marks trial as used — call only AFTER successful trial activation. */
export async function consumeTrial(patientId: string): Promise<void> {
  await erpnext.put(
    `/api/resource/Patient/${encodeURIComponent(patientId)}`,
    z.any(),
    {
      custom_trial_redeemed_at: new Date().toISOString(),
      custom_subscription_tier: 'trial',
    },
    { apiKey: process.env.ERPNEXT_ADMIN_API_KEY, apiSecret: process.env.ERPNEXT_ADMIN_API_SECRET }
  );
}
```

**`src/modules/subscriptions/manual-payment.ts`**
```typescript
import 'server-only';
import { z } from 'zod';
import { redis } from '@/lib/redis/client';
import { acquireIdempotencyLock } from '@/lib/redis/idempotency';
import { sendNotification } from '@/modules/notifications/service';

export interface ManualPaymentRequest {
  patientId: string;
  planId: string;
  amountEGP: number;
  bankName: string;
  transactionRef: string;
  receiptUrl?: string; // After file upload to ERPNext
}

const PENDING_KEY = (patientId: string) => `manual-payment-pending:${patientId}`;

/** Creates a pending manual payment record in Redis (admin reviews async). */
export async function createManualPaymentRequest(req: ManualPaymentRequest): Promise<string> {
  const isNew = await acquireIdempotencyLock(`manual-pay:${req.transactionRef}`);
  if (!isNew) throw new Error('طلب الدفع هذا مُقدَّم مسبقاً.');

  const requestId = `MPR-${Date.now()}-${req.patientId.slice(-4)}`;
  const record = { ...req, requestId, status: 'pending', createdAt: new Date().toISOString() };

  // Store in Redis for admin dashboard (TTL: 30 days)
  await redis.set(PENDING_KEY(req.patientId), JSON.stringify(record), 'EX', 60 * 60 * 24 * 30);

  // Notify admin via BullMQ
  await sendNotification({
    channel: 'email',
    type: 'payment_receipt', // repurpose for admin alert
    to: process.env.ADMIN_EMAIL || 'admin@nutri-shift.com',
    templateData: {
      patientName: req.patientId,
      amount: String(req.amountEGP),
      currency: 'EGP',
      invoiceId: requestId,
    },
  });

  return requestId;
}
```

### Updated `src/actions/billing.ts` — Add proration + trial actions
```typescript
'use server';
// Add to existing billing actions:

import { computeProration } from '@/modules/subscriptions/proration';
import { isTrialEligible, consumeTrial } from '@/modules/subscriptions/trial';
import { getPlanById, getAllPlans } from '@/modules/subscriptions/plans';

/** Returns a live proration calculation for plan switching. */
export async function computePlanProrationAction(
  newPlanId: string,
  currentPlanId: string,
  cycleStartISO: string,
  cycleEndISO: string
) {
  const { patientId } = await requireAuth();

  const currentPlan = getPlanById(currentPlanId);
  const newPlan = getPlanById(newPlanId);
  if (!currentPlan || !newPlan) return null;

  return computeProration({
    currentPlan,
    newPlan,
    cycleStart: new Date(cycleStartISO),
    cycleEnd: new Date(cycleEndISO),
    asOf: new Date(),
  });
}

/** Check if current patient is eligible for first-time trial. */
export async function checkTrialEligibilityAction() {
  const { patientId } = await requireAuth();
  return isTrialEligible(patientId);
}
```

---

## Phase 3: Omni-Channel Communication Router

### New directory: `src/modules/communications/`

**`src/modules/communications/types.ts`**
```typescript
export type CommChannel = 'email' | 'sms' | 'whatsapp';

export interface ProviderAdapter {
  name: string;
  channel: CommChannel;
  send(params: { to: string; message: string; templateId?: string; vars?: Record<string, string> }): Promise<{ success: boolean; messageId?: string }>;
}

export interface ChannelPreferences {
  patientId: string;
  preferredChannel: CommChannel;
  enableSMS: boolean;
  enableWhatsApp: boolean;
  enableEmail: boolean;
  quietHoursStart?: string; // "23:00"
  quietHoursEnd?: string;   // "08:00"
}
```

**`src/modules/communications/circuit-breaker.ts`**
```typescript
import { redis } from '@/lib/redis/client';

const FAILURE_THRESHOLD = 5;
const RESET_SECONDS = 60;

export class CircuitBreaker {
  private failKey: string;
  private openKey: string;

  constructor(private providerName: string) {
    this.failKey = `cb:${providerName}:failures`;
    this.openKey = `cb:${providerName}:open`;
  }

  async canExecute(): Promise<boolean> {
    const isOpen = await redis.get(this.openKey);
    if (isOpen) return false;

    const failures = parseInt((await redis.get(this.failKey)) || '0', 10);
    return failures < FAILURE_THRESHOLD;
  }

  async recordSuccess(): Promise<void> {
    await redis.del(this.failKey);
    await redis.del(this.openKey);
  }

  async recordFailure(): Promise<void> {
    const count = await redis.incr(this.failKey);
    if (count === 1) await redis.expire(this.failKey, RESET_SECONDS * 2);

    if (count >= FAILURE_THRESHOLD) {
      // Trip the breaker — block this provider for RESET_SECONDS
      await redis.set(this.openKey, '1', 'EX', RESET_SECONDS);
    }
  }
}
```

**`src/modules/communications/router.ts`**
```typescript
import 'server-only';
import { getNotificationQueue } from '@/lib/queue/client';
import { CircuitBreaker } from './circuit-breaker';
import type { CommChannel, ChannelPreferences } from './types';

export type OmniMessagePayload = {
  recipientId: string;
  destination: string;
  channel: CommChannel;
  templateType: string;
  templateData: Record<string, string>;
  priority: 1 | 5 | 10;
  fallbackChannels?: CommChannel[];
};

// Static fallback chain per channel
const FALLBACK_CHAINS: Record<CommChannel, CommChannel[]> = {
  whatsapp: ['sms', 'email'],
  sms: ['email'],
  email: [],
};

export async function dispatchMessage(payload: OmniMessagePayload): Promise<void> {
  const queue = getNotificationQueue();
  const breaker = new CircuitBreaker(payload.channel);

  const canSend = await breaker.canExecute();
  if (!canSend && payload.fallbackChannels?.length) {
    // Auto-reroute to first available fallback
    const fallback = payload.fallbackChannels[0];
    console.warn(`[CommsRouter] ${payload.channel} circuit open — routing to ${fallback}`);
    payload.channel = fallback;
    payload.fallbackChannels = FALLBACK_CHAINS[fallback];
  }

  await queue.add('omni-message', payload, {
    priority: payload.priority,
    attempts: 3,
    backoff: { type: 'exponential', delay: 5000 },
    removeOnComplete: 1000,
    removeOnFail: 5000,
  });
}

/** Convenience: dispatches based on patient channel preferences */
export async function notifyPatient(params: {
  patientId: string;
  email: string;
  phone?: string;
  prefs?: ChannelPreferences | null;
  templateType: string;
  templateData: Record<string, string>;
  priority: 1 | 5 | 10;
}): Promise<void> {
  const channel: CommChannel = params.prefs?.preferredChannel || 'email';
  const destination = channel === 'email' ? params.email : (params.phone || params.email);

  await dispatchMessage({
    recipientId: params.patientId,
    destination,
    channel,
    templateType: params.templateType,
    templateData: params.templateData,
    priority: params.priority,
    fallbackChannels: FALLBACK_CHAINS[channel],
  });
}
```

### Update BullMQ Worker to handle omni routing (`src/lib/queue/workers.ts`)

Add SMS + WhatsApp branches to the existing `switch (payload.channel)` block:
```typescript
case 'sms':
  // Use Unifonic or Twilio adapter
  const { sendSMS } = await import('@/modules/communications/providers/sms');
  await sendSMS(payload.to, messageContent);
  break;

case 'whatsapp':
  const { sendWhatsApp } = await import('@/modules/communications/providers/whatsapp');
  await sendWhatsApp(payload.to, messageContent, payload.templateData);
  break;
```

---

## Execution Checklist (Task-by-Task)

### Phase 1A — Catalog & Pricing (2–3 days)
- [ ] Install packages: `pnpm add date-fns @radix-ui/react-select @radix-ui/react-tabs @radix-ui/react-popover`
- [ ] Create `src/modules/catalog/types.ts`
- [ ] Create `src/modules/catalog/pricing.ts`
- [ ] Create `src/modules/catalog/service.ts`
- [ ] Add custom fields to ERPNext Patient Appointment DocType (3 fields above)
- [ ] Test: call `getCatalogItems()` in a test Server Component, verify shape

### Phase 1B — Slots & Booking (4–5 days)
- [ ] Create `src/modules/appointments/types.ts`
- [ ] Create `src/modules/appointments/slots.ts`
- [ ] Create `src/modules/appointments/booking.ts`
- [ ] Create `src/actions/appointments.ts`
- [ ] Add `appointment_reminder` notification template to `src/modules/notifications/templates.ts`
- [ ] Build `src/components/portal/AppointmentBookingModal.tsx` (3-step wizard)
- [ ] Build `src/components/portal/AppointmentsWidget.tsx`
- [ ] Update `src/app/page.tsx` to pass appointments data
- [ ] Replace lines 1067–1091 in `UnifiedPortalApp.tsx` with `<AppointmentsWidget />`
- [ ] Test: book an appointment end-to-end, verify it appears in ERPNext

### Phase 1C — Refund Engine (1 day)
- [ ] Create `src/modules/billing/refund.ts`
- [ ] Add `refund` Server Action to `src/actions/billing.ts`
- [ ] Build `src/components/portal/RefundRequestModal.tsx` (simple amount + reason form)
- [ ] Wire to existing InvoiceReceiptModal with "طلب استرداد" button
- [ ] Test: issue a credit note, verify ERPNext double-entry

### Phase 2 — Subscriptions (2–3 days)
- [ ] Create `src/modules/subscriptions/proration.ts`
- [ ] Create `src/modules/subscriptions/trial.ts`
- [ ] Create `src/modules/subscriptions/manual-payment.ts`
- [ ] Add `ADMIN_EMAIL` to `.env.local`
- [ ] Add `custom_trial_redeemed_at` custom field to ERPNext Patient DocType
- [ ] Update `src/actions/billing.ts` with proration + trial actions
- [ ] Build `src/components/portal/PlanUpgradeDrawer.tsx` (shows proration breakdown)
- [ ] Build `src/components/portal/ManualPaymentModal.tsx` (offline transfer upload)
- [ ] Test: proration math with known inputs, trial flag lifecycle

### Phase 3 — Omni-Channel (2–3 days)
- [ ] Create `src/modules/communications/types.ts`
- [ ] Create `src/modules/communications/circuit-breaker.ts`
- [ ] Create `src/modules/communications/router.ts`
- [ ] Create `src/modules/communications/providers/sms.ts` (Unifonic/Twilio stub)
- [ ] Create `src/modules/communications/providers/whatsapp.ts` (WhatsApp Cloud API stub)
- [ ] Update `src/lib/queue/workers.ts` — add SMS + WhatsApp cases
- [ ] Add patient preferences storage (ERPNext custom fields or Redis hash)
- [ ] Build `src/components/portal/NotificationPreferencesCard.tsx`
- [ ] Test: trigger appointment notification, verify priority routing + circuit breaker

---

## Notes on Unchanged Files

> [!IMPORTANT]
> These files work correctly and should NOT be modified:
> - `src/lib/erpnext/client.ts` — clean, typed, auth-aware
> - `src/lib/redis/idempotency.ts` — solid atomic `SETNX` pattern
> - `src/lib/redis/rate-limit.ts` — correct sliding window
> - `src/lib/queue/client.ts` — correct BullMQ singleton
> - `src/modules/billing/service.ts` — correctly posts immutable Payment Entry
> - `src/modules/payments/stripe.ts` — lazy init, clean webhook verify
> - `src/app/api/webhooks/payments/route.ts` — already idempotent + async
> - `src/modules/subscriptions/state-machine.ts` — correct transition table
> - `src/modules/subscriptions/entitlements.ts` — pure function, keep it pure
