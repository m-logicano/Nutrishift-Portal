# Quickstart Validation Guide: Modern Elegant Queue Patient Cards

**Feature**: `011-queue-patient-cards`  
**Date**: 2026-11-04  
**Surface**: `http://localhost:3001/admin/queue`

---

## 1. Prerequisites

- Node.js 20+ and pnpm installed.
- Local dev server running on `http://localhost:3001` (`pnpm dev`).
- Logged in as staff (`admin`, `receptionist`, or `dietitian`).

---

## 2. Automated Unit Tests

Run the domain calculation tests to verify mathematical correctness of waiting times, delays, and projected slots:

```bash
pnpm test src/modules/appointments/domain/queue-card-timing.test.ts
```

Expected output:
- All test suites green:
  - `computeQueueCardTiming` calculates accurate delay and updated slot when clinic is running late.
  - Formats original and projected slots in localized 12-hour Cairo time.
  - Accurately tracks physical elapsed waiting time since `checkInTimestamp`.
  - Up Next rank 1 patient displays `جاهز للدخول` when consult room is clear.
  - Classifies severity accurately (`on_time`, `minor_delay`, `major_delay`).

---

## 3. Visual & Interactive Scenarios on `http://localhost:3001/admin/queue`

### Scenario 1: Up Next (#1 Waiting) Card Inspection
1. Open `http://localhost:3001/admin/queue`.
2. Locate the first card in the **قائمة الانتظار (Customers Waiting List)** section:
   - **Token Badge**: `#1` in prominent high-contrast badge.
   - **Header Ribbon**: Golden-amber badge with bouncing bell icon reading `الدور القادم الآن (Up Next)`.
   - **Timing Matrix Strip**:
     - `الموعد الأصلي`: e.g. `11:00 ص`.
     - `التأخير`: e.g. `+15 د تأخير` (amber/rose) or `في الموعد` (emerald).
     - `الموعد المحدث`: Recalculated slot e.g. `11:15 ص` (accented).
     - `مدة الانتظار`: Live elapsed minutes e.g. `22 دقيقة`.
   - **Context Chips**: Service name (e.g. `كشف أول`), Doctor name (e.g. `د. سارة أحمد`), Payment status (`مسدد بالكامل` / `غير مسدد`).
   - **Action Dock**: Emerald primary button `إدخال للكشف`.

### Scenario 2: Admitting Patient to Consultation Room
1. Click `إدخال للكشف` on the Up Next card.
2. Verify:
   - Button immediately displays loading spinner (`Loader2`).
   - The card transitions to the **في الكشف الطبي الآن** section.
   - Card appearance transitions to emerald active theme with a pulsing green indicator.
   - A live consultation timer displays `مستمر منذ: X دقيقة`.
   - Primary action transforms to `إنهاء الكشف`.

### Scenario 3: Finishing Consultation
1. In the **في الكشف الطبي الآن** section, click `إنهاء الكشف`.
2. Verify:
   - Consultation ends.
   - The card moves to the **سجل الحالات اليوم (تم الكشف)** tab.
   - The next waiting patient becomes the new `#1 Up Next` with updated delay projections.

### Scenario 4: Payment Status Awareness
1. Observe an unpaid appointment.
2. Verify:
   - Card displays a soft rose chip `غير مسدد ✕`.
   - Receptionist is visually informed before admitting the patient.

### Scenario 5: Verification Gate
Before declaring feature complete:
```bash
pnpm lint && pnpm type-check && pnpm test && pnpm build
```
All must pass with 0 errors.
