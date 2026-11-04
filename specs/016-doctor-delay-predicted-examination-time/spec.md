# Feature Specification: Dynamic Doctor Delay Telemetry & Adaptive Predicted Examination Time

**Feature Branch**: `016-doctor-delay-predicted-examination-time`  
**Created**: 2026-11-04  
**Status**: In Planning  
**Target Surfaces**:
- `src/config/queue.ts` & `src/config/appointments.ts` (System boundaries & defaults)
- `src/modules/admin/clinic-settings.ts` (`QueueTimingSettingsSchema` in `ClinicDefaults`)
- `src/modules/appointments/domain/queue-card-timing.ts` (Adaptive Prediction Engine & Delay Math)
- `src/modules/appointments/infrastructure/queue.cache.ts` (Redis Delay & Velocity Caching)
- `src/components/admin/LiveQueueBoard.tsx` (Live computation injection)
- `src/components/admin/queue/` (`QueueTimingStrip.tsx`, `QueuePatientCard.tsx`, `QueueRowStripCard.tsx`, `QueueSplitTicketCard.tsx`)

---

## 1. Context & Problem Statement

### 1.1 The Operational Challenge
In outpatient clinical environments, scheduled appointment slots (e.g., 2:00 PM) frequently drift due to two cumulative factors:
1. **Doctor Start Delay (Arrival Offset)**: The practitioner starts their shift late (e.g., arrives at 2:25 PM instead of 2:00 PM).
2. **Consultation Velocity Drift**: The actual examination durations vary from scheduled slot durations (e.g., complex cases taking 40 minutes instead of scheduled 30 minutes).

When patients sit in waiting rooms without updated projections, anxiety spikes and clinic staff face constant inquiries. Conversely, showing naive or erratic estimates (e.g., telling patient #10 an exact minute when variance is $\pm 60$ minutes) degrades trust.

### 1.2 Review of User's Initial Approach
The proposed approach:
> *"Doctor delay time and showing updated slot time, and calculation for predicted examination time based on average examination time for previous appointments calculated when patient is 4th in queue."*

#### Key Strengths:
- Accurately identifies that nominal catalog slot durations are insufficient for live operations.
- Recognizes that patient #4 is a critical operational threshold (the sweet spot for high-confidence notifications, usually ~45–60 minutes before entry).

#### Critical Gaps Addressed in this Specification:
1. **Simple Arithmetic Average Fails with Heterogeneous Services**:
   - Initial consultations (`كشف أول`) take ~45–60 min, follow-ups take ~15–20 min, InBody tests take ~10 min.
   - A flat arithmetic mean treats all services identically. An initial consultation following a 10-minute InBody test would be severely underestimated.
   - **Fix**: Use an **Adaptive Pacing Multiplier ($\alpha$)** based on the ratio of actual duration to nominal duration:
     $$\alpha = \frac{\sum \text{Actual Durations}}{\sum \text{Scheduled Durations}}$$
2. **Cold Start & Outlier Vulnerability**:
   - For early morning appointments (appointments 1, 2, 3), zero or minimal completed data exists.
   - A single 80-minute anomaly would distort all subsequent appointments.
   - **Fix**: Outlier clamping ($[\text{min}, \text{max}]$ bounds) and Bayesian blending with the practitioner's default baseline.
3. **Queue Scope Beyond 4th in Queue**:
   - If calculations *only* occur for patient #4, patients #1 (Up Next), #2, and #3 have no updated projections, despite having the highest prediction accuracy.
   - **Fix**: Compute chain projections across all waiting patients, but designate `projectionWindowRank` (default: 4) as the **High-Confidence Notification & Triage Boundary**.
4. **Dynamic & Separated Configuration (Constitution Rule §2)**:
   - No hardcoded constants. System limits live in `src/config/`, clinic-wide policies in `ClinicDefaultsSchema` (persisted in ERPNext/Redis), and doctor-specific modifiers in `DoctorCustomization`.

---

## 2. Mathematical Model & Algorithm

### 2.1 Timeline Projection Chain

For a clinic session with current time $T_{\text{now}}$ (in minutes from midnight):

1. **Active Consultation (In Examination)**:
   - If a patient is currently with the doctor:
     $$\text{Expected Active Finish} = \max(T_{\text{now}} + \text{RemainingMin}, T_{\text{start}} + D_{\text{predicted}})$$
   - If no patient is currently in exam:
     $$\text{Baseline Ready Time} = \max(T_{\text{now}}, \text{ShiftStartTime})$$

2. **Chained Waiting Queue ($k = 1, 2, \dots, N$)**:
   - For patient $k = 1$ (Up Next):
     $$\text{Projected Start}(P_1) = \max(T_{\text{now}}, \text{Expected Active Finish}) + \text{Buffer}$$
   - For patient $k > 1$:
     $$\text{Projected Start}(P_k) = \text{Projected Start}(P_{k-1}) + D_{\text{predicted}}(P_{k-1}) + \text{Buffer}$$

3. **Doctor Delay Variance**:
   $$T_{\text{delay}}(P_k) = \text{Projected Start}(P_k) - \text{Scheduled Start}(P_k)$$
   - If $T_{\text{delay}} > \text{delayThreshold}$: Status is `'delayed'` (`+X د تأخير`).
   - If $T_{\text{delay}} \le \text{delayThreshold}$: Status is `'on_time'` (`في الموعد`).

### 2.2 Adaptive Pacing Factor ($\alpha$)

To predict $D_{\text{predicted}}(P_i)$:
$$D_{\text{predicted}}(P_i) = \text{clamp}(D_{\text{nominal}}(P_i) \times \alpha_{\text{effective}}, D_{\min}, D_{\max})$$

Where $\alpha_{\text{effective}}$ is computed using Exponential Moving Average (EMA) of today's completed consultations:
$$\alpha_{\text{sample}} = \frac{\sum_{j=1}^{M} \text{Actual Duration}_j}{\sum_{j=1}^{M} \text{Scheduled Duration}_j}$$
$$\alpha_{\text{effective}} = \lambda \cdot \alpha_{\text{sample}} + (1 - \lambda) \cdot \alpha_{\text{baseline}}$$

If $M < \text{minSamples}$ (e.g. fewer than 2 completed visits), $\alpha_{\text{effective}} = 1.0$ (or doctor's historical baseline).

---

## 3. Dynamic Configuration Architecture

### 3.1 Tier 1: Static System Boundaries (`src/config/queue.ts`)
```ts
export const QUEUE_TIMING_BOUNDS = {
  minDurationMinutes: 5,
  maxDurationMinutes: 120,
  minWindowRank: 1,
  maxWindowRank: 20,
  defaultSmoothingWeight: 0.7,
} as const;
```

### 3.2 Tier 2: Dynamic Clinic Settings (`src/modules/admin/clinic-settings.ts`)
```ts
export const QueueTimingSettingsSchema = z.object({
  /** Rank threshold below which high-confidence predicted examination times are surfaced and alerted */
  projectionWindowRank: z.number().int().min(1).max(20).default(4),
  /** Minimum delay in minutes before showing a delay warning badge */
  delayThresholdMinutes: z.number().int().min(1).max(120).default(10),
  /** Buffer minutes inserted between patient consultations */
  turnaroundBufferMinutes: z.number().int().min(0).max(30).default(2),
  /** Whether to enable adaptive pacing based on today's actual completed visits */
  enableAdaptivePacing: z.boolean().default(true),
  /** Minimum number of completed appointments required today before pacing factor activates */
  minCompletedSamplesForPacing: z.number().int().min(1).max(10).default(2),
  /** Outlier duration cap in minutes to prevent runaway queue estimates */
  maxPacingDurationMinutes: z.number().int().min(30).max(180).default(90),
});
```

### 3.3 Tier 3: Per-Doctor Customization Overrides (`DoctorCustomization`)
- Doctors can override `buffer_minutes` and default pacing modifiers via their profile settings.

---

## 4. User Scenarios & Acceptance Criteria

### User Story 1 — Accurate Projected Slot & Delay Telemetry on Queue Cards (Priority: P1)
As an attending doctor or receptionist viewing the queue,  
I want to see each waiting patient's scheduled slot, calculated clinic delay, and updated projected examination time,  
So that we can manage clinic flow accurately.

**Acceptance Criteria**:
1. Live queue cards show:
   - **الموعد الأصلي**: Formatted scheduled time (`11:00 ص`).
   - **التأخير**: Calculated delay variance when $> \text{delayThresholdMinutes}$ (e.g. `+25 د تأخير`).
   - **الموعد المحدث**: Projected examination time (e.g. `11:25 ص`).
2. Delay status reflects dynamic severity:
   - $\le \text{threshold}$: `on_time` (Green/Neutral badge).
   - $> \text{threshold}$ and $\le 30$m: `moderate_delay` (Amber badge).
   - $> 30$m: `major_delay` (Rose/Alert badge).

### User Story 2 — Dynamic 4th-in-Queue Notification & High-Confidence Window (Priority: P1)
As a clinic receptionist,  
I want the system to flag patients within the `projectionWindowRank` (default: 4th in queue) with a high-confidence prediction badge,  
So that we can trigger automated WhatsApp/SMS check-in callouts and prepare the patient for immediate triage.

**Acceptance Criteria**:
1. Patients with `rank <= projectionWindowRank` display a distinct "جاهز للدخول قريباً" / "تأكيد الحضور" operational status indicator.
2. The projected start time for rank $\le 4$ is dynamically recalculated whenever:
   - An active examination finishes or updates.
   - A preceding patient is checked in, admitted, or marked No-Show.

### User Story 3 — Zero Hardcoding & Dynamic Settings Administration (Priority: P1)
As a clinic manager,  
I want to adjust `projectionWindowRank`, `delayThresholdMinutes`, and `turnaroundBufferMinutes` from Clinic Settings without modifying code or redeploying,  
So that different branches or departments can fine-tune queue pacing to their specialty.

**Acceptance Criteria**:
1. All timing parameters are configurable in `ClinicDefaultsSchema`.
2. Settings persist to Redis (`clinic:defaults`) with ERPNext Note persistence.
3. System fails loud with typed validation errors if corrupted or out-of-bounds numbers are entered.
