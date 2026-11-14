# Quickstart Validation Guide: Queue Telemetry & Split-Shift Fixes

**Feature**: `056-queue-telemetry-fixes`  
**Date**: 2026-11-11  
**Spec**: [`spec.md`](./spec.md) | **Data Model**: [`data-model.md`](./data-model.md)

---

## 1. Automated Verification Commands

Run targeted domain and component suites first, followed by the full mandatory quality gate:

```bash
pnpm test src/modules/appointments/domain/queue-card-timing.test.ts
pnpm test src/modules/appointments/domain/doctor-shift-telemetry.test.ts
pnpm test src/components/admin/queue/DoctorDutyTelemetryCard.test.tsx
pnpm lint && pnpm type-check && pnpm test && pnpm build
```

---

## 2. Runnable Validation Scenarios

### Scenario A — Admit Patient Who Checked In Hours Earlier (`445/446 دقيقة` Regression)
1. **Setup**: Appointment with `appointmentTime: '16:00'` (`4:00 م`), `checkInTimestamp: '2026-11-11 13:36:00'` (`1:36 م`), clinic clock `nowMinutes = 1261` (`21:01` / `9:01 م`).
2. **Action**: Click `إدخال للكشف` (`In Examination`).
3. **Expected**:
   - Action returns `updatedFields.examinationStartTime` (`2026-11-11 21:01:XX`).
   - Immediately without page reload:
     - `الموعد الأصلي`: `4:00 م`
     - `وقت الحضور`: `1:36 م`
     - `وقت الدخول`: `9:01 م`
     - `مدة الكشف`: `0 دقيقة` (advances to `1 دقيقة` at `9:02 م`)
     - `الموعد بعد التأخير` and `الموعد الفعلي المتوقع` tiles are **not rendered** on `bento`, `row`, or `ticket` cards.
   - Cockpit `داخل الكشف الآن` renders entry `9:01 م` and elapsed `0–1 دقيقة`.
   - `activeExamExpectedFinishMinutes` anchors at `21:01 + effectiveDuration`, pushing subsequent waiting predictions correctly instead of backdating from `13:36`.

### Scenario B — Waiting Patient with Doctor Delay (`slot_after_delay` vs `originalSlot`)
1. **Setup**: Active shift started `09:00`, first exam started `09:20` (`doctorDelayMinutes = 20`), waiting patient booked `16:00` (`Checked In`).
2. **Expected**:
   - `الموعد الأصلي`: `4:00 م`
   - `الموعد بعد التأخير`: `4:20 م` with LTR-isolated delay badge (`+20 د تأخير`)

### Scenario C — Split-Shift Doctor (`01:00–05:00` & `09:00–23:59`) at `21:01`
1. **Setup**: Dr. Mahmoud Mostafa configured with two periods `[01:00-05:00, 09:00-23:59]`; local Cairo time `21:01` (`1261`).
2. **Expected**:
   - Both single-practitioner view and `جميع الأطباء` resolve active shift bounds to `09:00 ص – 11:59 م` (NOT `01:00 ص`).
   - Doctor delay does **not** report `20+ س 1 د تأخير`.
   - When non-zero delay renders in RTL cockpit badge, sign renders cleanly as `+X د تأخير` (never `20+`).

### Scenario D — Fail-Loud Missing Schedule & Missing Exam Start Timestamp
1. **Unlinked Schedule**: Practitioner missing a `Practitioner Schedule` in ERPNext triggers `ConfigurationError` → `/admin/queue` surfaces an explicit red/amber diagnostic banner naming the practitioner instead of silent `{ schedStart: null, schedEnd: null }`.
2. **Corrupted `In Examination` without `examinationStartTime`**: Queue card marks `missingExamStartWarning = true`, displays `--` + missing-entry warning badge, and NEVER fabricates elapsed minutes from `checkInTimestamp`.
