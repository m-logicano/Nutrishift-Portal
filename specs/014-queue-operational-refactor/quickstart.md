# Quickstart & Verification Guide: Queue Telemetry & Dynamic Config

## 1. Automated Verification Commands

```bash
# 1. Run domain unit tests (Dynamic thresholds & Queue telemetry)
pnpm vitest run src/modules/appointments/domain/queue-card-timing.test.ts

# 2. Run TypeScript strict type-check
pnpm type-check

# 3. Run ESLint on affected files
npx eslint src/components/admin/LiveQueueBoard.tsx src/components/admin/queue/QueueTimingStrip.tsx src/components/admin/queue/QueueRowStripCard.tsx src/components/admin/queue/QueueSplitTicketCard.tsx src/components/admin/queue/QueuePatientCard.tsx src/components/admin/PatientQuickCardModal.tsx src/modules/appointments/domain/queue-card-timing.ts src/modules/admin/clinic-settings.ts

# 4. Run Next.js production build
pnpm build
```

## 2. Manual Verification Checklist

1. **Live Queue Board (`/admin/queue`)**:
   - Inspect Section 3 of `QueueRowStripCard`:
     - `الموعد الأصلي` displays formatted scheduled slot (e.g. `11:00 ص`).
     - `التأخير` displays delay badge (e.g. `+116 د تأخير`) when running late.
     - `الموعد المحدث` displays projected call-in time.
     - `وقت الحضور` displays check-in arrival time (e.g. `02:52 م`).
     - `مدة الانتظار` displays elapsed wait minutes with color-coded severity.
2. **Dynamic Severity Thresholds**:
   - Verify that changing `queueWaitThresholds` in `ClinicDefaults` alters the severity color coding (`normal` < 15, `moderate` 15–30, `long` > 30).
3. **Full Reservation View (`PatientQuickCardModal`)**:
   - Click `الملف` on any patient card.
   - Verify the **سجل حجز الموعد والتدقيق (Booking Audit Trail)** section displays:
     - **تاريخ ووقت تسجيل الحجز (Booking Creation Timestamp)**: e.g. `2026-10-15 02:30 م`.
     - **الموعد المجدول (Scheduled Slot)**: e.g. `2026-11-04 11:00 ص`.
     - **رقم تذكرة الحجز (Token #)**: e.g. `#3`.
     - **وقت الحضور الفعلي بالعيادة**: e.g. `02:52 م`.
     - **فارق الحضور**: e.g. `حضر متأخراً +15 دقيقة`.
