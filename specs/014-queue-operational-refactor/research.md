# Research & Architectural Decisions: Queue Telemetry & Dynamic Config

## 1. Separation of Booking Creation Audit vs Live Queue Telemetry

### Decision
- **Booking Creation Timestamp (`creation`)**: Treated strictly as an internal transaction audit trail parameter. It reflects when the receptionist or patient booked the appointment (e.g. 3 weeks prior). It belongs exclusively in `PatientQuickCardModal.tsx` for audit review by doctor or receptionist.
- **Scheduled Appointment Slot (`appointment_time`)**: Kept visible on queue cards as `الموعد الأصلي`, along with calculated `التأخير` (Clinic Delay) and `الموعد المحدث` (Projected Call Time), because doctors and receptionists need immediate operational visibility into how the current queue relates to the clinic schedule.
- **Physical Arrival (`custom_check_in_timestamp`)**: Kept visible on queue cards as `وقت الحضور` and `مدة الانتظار` (Elapsed Wait).

### Rationale
- Removing scheduled slot time completely blinded clinic staff to whether a patient was ahead of or behind their booked schedule.
- Retaining both scheduled parameters and arrival parameters gives full operational control without mixing the transaction creation timestamp into real-time triage.

---

## 2. Dynamic Configuration for Wait Severity Thresholds

### Decision
Store `queueWaitThresholds` in `ClinicDefaultsSchema` (`src/modules/admin/clinic-settings.ts`):
```ts
queueWaitThresholds: z.object({
  normalMinutes: z.number().int().min(1).max(180).default(15),
  moderateMinutes: z.number().int().min(1).max(240).default(30),
}).default({ normalMinutes: 15, moderateMinutes: 30 })
```

### Rationale
- Complies with Rule §2 (No Hardcoded Values).
- Allows clinic management to change what counts as "normal" (e.g. 20 minutes) vs "moderate" (e.g. 40 minutes) through administrative clinic defaults without touching code.
- Falls back safely to default values (`15m` / `30m`).

---

## 3. Telemetry Visual Hierarchy on Queue Row Strips

### Decision
Organize Section 3 in `QueueRowStripCard.tsx` into 5 balanced micro-metrics:
1. `الموعد الأصلي` (Clock icon, neutral gray)
2. `التأخير` (AlertTriangle icon, rose/amber badge when delayed >0, hidden or on-time when 0)
3. `الموعد المحدث` (Calendar icon, amber/slate box)
4. `وقت الحضور` (UserCheck icon, neutral/blue box)
5. `مدة الانتظار` (Hourglass/Alert icon, dynamically colored: green for normal, amber for moderate, red for long)

For `In Examination`:
1. `الموعد الأصلي` (Scheduled slot)
2. `وقت الدخول` (Room entry time)
3. `مدة الكشف` (Live consultation elapsed minutes with pulsating green indicator)
