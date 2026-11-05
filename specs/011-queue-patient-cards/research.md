# Research & Architectural Decisions: Modern Elegant Queue Patient Cards

**Feature**: `011-queue-patient-cards`  
**Date**: 2026-11-04  
**Target Surface**: `http://localhost:3001/admin/queue`

---

## 1. Timing, Delay & Slot Projection Algorithms

### 1.1 The Challenge
In a live clinic environment, appointment times are static targets (`appointmentTime`, e.g., `11:00 AM`), but actual clinical flow fluctuates due to:
1. Patient physical arrival time (`checkInTimestamp`).
2. Current doctor consultation overruns (active consult taking longer than scheduled duration).
3. Accumulated queue cascade (each patient takes ~15–30 minutes, shifting subsequent patients).
4. Early arrivals vs. late arrivals.

Staff and patients need 4 distinct timing metrics simultaneously:
- **Original Slot (الموعد المحجوز الأصلي)**
- **Doctor/Schedule Delay (تأخير العيادة)**
- **Updated Slot (الموعد المحدث بعد التأخير)**
- **Elapsed Waiting Time (مدة الانتظار المنقضية)**
- **Estimated Remaining Wait (الوقت التقديري المتبقي)**

### 1.2 Mathematical Formulation

Let all times on the given clinic date be represented as minutes from midnight $M \in [0, 1439]$ anchored in `Africa/Cairo` timezone.

#### A. Current Clinic Time:
$$M_{now} = \text{getClinicNowMinutes}()$$

#### B. Patient Scheduled Time:
For appointment $i$, $M_{sched}^{(i)} = H^{(i)} \times 60 + Min^{(i)}$.

#### C. Active In-Exam Consultation Overrun:
If doctor $D$ has an active patient $A_{exam}$ admitted at $M_{admit}$ with scheduled duration $D_{dur}$:
- Expected finish: $M_{finish\_exam} = M_{admit} + D_{dur}$ (or $\max(M_{sched}, M_{admit}) + D_{dur}$).
- Consultation Overrun: $\Delta_{overrun} = \max(0, M_{now} - M_{finish\_exam})$.

#### D. Base Doctor Delay ($\Delta_{doc}$):
The real-time delay of the practitioner schedule is:
$$\Delta_{doc} = \max\left(0, \Delta_{overrun}, M_{now} - M_{sched}^{(1)}\right)$$
where $M_{sched}^{(1)}$ is the scheduled time of the first waiting patient. If on time, $\Delta_{doc} = 0$.

#### E. Updated Slot Projection ($M_{proj}^{(i)}$) for Waiting Queue:
For the waiting patients sorted by queue sequence $k = 1, 2, \dots, N$:
- For $k = 1$ (Rank 1 / Up Next):
  $$M_{proj}^{(1)} = \max\left(M_{sched}^{(1)}, M_{finish\_exam}, M_{now}\right)$$
- For $k > 1$ (Subsequent ranks):
  $$M_{proj}^{(k)} = \max\left(M_{sched}^{(k)}, M_{proj}^{(k-1)} + \text{duration}^{(k-1)}\right)$$

#### F. Per-Patient Delay ($\Delta^{(k)}$):
$$\Delta^{(k)} = M_{proj}^{(k)} - M_{sched}^{(k)}$$
- If $\Delta^{(k)} \le 0$: Flag as **On Time (في الموعد)**.
- If $0 < \Delta^{(k)} \le 15$: Flag as **Minor Delay (تأخير طفيف +X د)** (amber).
- If $\Delta^{(k)} > 15$: Flag as **Significant Delay (تأخير +X د)** (rose/crimson).

#### G. Elapsed Waiting Time ($\tau_{elapsed}^{(i)}$):
If patient has checked in with timestamp $T_{checkin}$ (converted to minutes $M_{checkin}$):
$$\tau_{elapsed}^{(i)} = \max\left(0, M_{now} - M_{checkin}\right)$$
If $T_{checkin}$ is unavailable, fallback to $\max(0, M_{now} - M_{sched}^{(i)})$ if $M_{now} > M_{sched}^{(i)}$, otherwise $0$.

#### H. Estimated Remaining Wait Time ($\tau_{rem}^{(i)}$):
$$\tau_{rem}^{(i)} = \max\left(0, M_{proj}^{(i)} - M_{now}\right)$$
- If Rank 1 and doctor room is ready: $\tau_{rem}^{(1)} = 0$ (جاهز للدخول الآن).

---

## 2. Component Architecture & Separation of Concerns

### 2.1 The Problem
`LiveQueueBoard.tsx` is currently a monolithic file (1312 lines, ~66 KB) containing:
- Filter calculations
- Inlined `QueueCard` function
- Modals for late arrival and quick card
- Board headers and metrics

`QueueCard` inside `LiveQueueBoard.tsx` cannot be cleanly unit-tested, contains mixed concerns, and has become bloated.

### 2.2 Decision & Selected Architecture
1. **Extract `QueuePatientCard.tsx`**:
   - Location: `src/components/admin/queue/QueuePatientCard.tsx`
   - Role: Pure, reusable, presentation & action card for a queue patient.
   - Props interface:
     - `appt: TodayAppointmentItem`
     - `rank: number`
     - `isFirst: boolean`
     - `timing: QueueCardTimingData` (precomputed or computed via pure helper)
     - `onAdmit`, `onFinish`, `onNoShow`, `onCheckIn` callbacks
     - `onPatientClick`, `onConfirmationToggle`
     - `isPending: boolean`, `actionTarget: string | null`
2. **Extract Pure Timing Calculator `calculateQueueCardTiming`**:
   - Location: `src/modules/appointments/domain/queue-card-timing.ts`
   - Pure function, zero side effects, independently unit-tested with Vitest.
   - Computes:
     - `originalSlotFormatted`: string (e.g. "11:00 ص")
     - `delayMinutes`: number
     - `delayStatus`: 'on_time' | 'minor_delay' | 'major_delay'
     - `updatedSlotFormatted`: string (e.g. "11:15 ص")
     - `elapsedWaitMinutes`: number
     - `estimatedRemainingWaitMinutes`: number
     - `waitingSeverity`: 'normal' | 'moderate' | 'long'
3. **Dedicated Sub-Components for Card Micro-surfaces**:
   - `QueueCardTimingStrip`: Clean 3-4 column telemetry strip showing Original Slot, Delay, Updated Slot, and Elapsed Wait.
   - `QueueCardHeader`: Token `#rank`, Up-Next / Active-Exam ribbon, confirmation pill.
   - `QueueCardFinancialBadge`: Semantic chip showing payment settlement status (`مسدد بالكامل`, `غير مسدد`, `مسدد جزئياً`).

---

## 3. Visual Design System & UX Standards

### 3.1 Design Principles
- **Modern Medical SaaS Aesthetic**: Built on Tailwind CSS 4 with crisp borders, soft gradients, clean contrast, and subtle micro-shadows (`shadow-2xs` to `shadow-xs`).
- **At-a-Glance Operational Hierarchy**:
  - Distance readability: A receptionist standing 1.5 meters away from the screen can immediately distinguish:
    1. Who is next (`#1` Up Next with amber pulse and glow).
    2. Who is delayed (>15m delay with rose accent).
    3. Who has not paid (rose badge alerting receptionist before admission).
    4. Who is inside with the doctor (emerald pulse).
- **RTL-First Arabic Localization**:
  - All numerals rendered with Latin numbers (`1`, `2`, `10:30`) via `font-mono` for universal clinical clarity.
  - Arabic typography aligned with Cairo/Inter fonts with balanced Arabic periods (`ص` / `م`).

### 3.2 Color Matrix

| State / Parameter | Primary Color | Background Tint | Border / Ring | Visual Indicator |
|---|---|---|---|---|
| **Up Next (#1 Waiting)** | Amber-600 | `from-amber-50/90 to-white` | `border-amber-300 ring-2 ring-amber-300/60` | Bouncing BellRing + "الدور القادم الآن" |
| **In Examination** | Emerald-600 | `from-emerald-50/80 to-white` | `border-emerald-300 ring-2 ring-emerald-300/60` | Pulsing Ping Dot + Live timer |
| **Normal Waiting** | Slate-900 | `bg-white hover:bg-slate-50/90` | `border-slate-200/90 shadow-2xs` | Standard token badge |
| **Delay: On Time** | Emerald-700 | `bg-emerald-50` | `border-emerald-200` | `في الموعد المحدد` |
| **Delay: Minor (<15m)** | Amber-800 | `bg-amber-50` | `border-amber-200` | `+X دقيقة تأخير` |
| **Delay: Major (>15m)** | Rose-800 | `bg-rose-50` | `border-rose-300` | `+X دقيقة تأخير` + Warning icon |
| **Wait: Long (>30m)** | Rose-800 | `bg-rose-50` | `border-rose-200` | `انتظار: X دقيقة` (Alert) |
| **Paid** | Emerald-800 | `bg-emerald-50/90` | `border-emerald-200` | `مسدد بالكامل ✓` |
| **Unpaid** | Rose-800 | `bg-rose-50/90` | `border-rose-200` | `غير مسدد ✕` |

---

## 4. Alternatives Considered & Rejected

1. **Alternative 1: Keep inline QueueCard in LiveQueueBoard.tsx**
   - *Rejected*: LiveQueueBoard is already 65KB. Expanding inline card logic adds ~400 lines of complex timing formatting, severely hindering maintainability and testability.
2. **Alternative 2: Store recalculated slots in ERPNext database**
   - *Rejected*: Recalculated slots and delay drift every minute as real time advances. Storing dynamic seconds/minutes in ERPNext causes write bottlenecks and stale database states. Pure in-memory derivation on render (anchored to Cairo timezone) is instantaneous, 100% accurate, and has zero DB latency.
3. **Alternative 3: Generic browser Date() parsing without timezone anchoring**
   - *Rejected*: Browser client time or server time may diverge from clinic Egypt time (UTC+2 / UTC+3). Anchoring to `CLINIC_TIMEZONE` via `@/lib/timezone` and `@/lib/formatters/time` is non-negotiable.
