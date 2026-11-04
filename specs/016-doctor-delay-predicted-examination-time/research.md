# Research & Architectural Tradeoffs: Doctor Delay & Adaptive Examination Time

**Feature**: `016-doctor-delay-predicted-examination-time`  
**Date**: 2026-11-04  

---

## 1. Problem Space Analysis: Why Naive Queue Estimation Fails

### 1.1 The Naive "Simple Average" Trap
In naive queue implementations, developers compute:
$$\text{Average Duration} = \frac{\sum \text{Durations of Finished Appointments}}{\text{Number of Finished Appointments}}$$
And then predict for patient $k$:
$$\text{Estimated Time} = \text{Now} + (k \times \text{Average Duration})$$

**Why this breaks in clinical practice**:
1. **Service Heterogeneity**: A 10-minute InBody follow-up and a 60-minute new patient consultation get lumped together. If the first 3 appointments were short follow-ups (15m each), the average is 15m. When patient #4 has an Initial Consultation booked (scheduled for 45m), the prediction fails by 30 minutes!
2. **Cold Start (0-2 completed visits)**: At 9:00 AM when the clinic opens, there are zero completed visits. Dividing by zero or falling back to a hardcoded constant causes jarring visual shifts when appointment #1 finishes.
3. **Outlier Skew**: If a patient faints, has severe complications, or requests deep nutritional coaching taking 75 minutes, a non-weighted average inflates all remaining appointments for the rest of the shift.

### 1.2 Decision: Service-Nominal Adaptive Pacing Multiplier ($\alpha$)
Instead of predicting a static flat minute duration, we calculate the doctor's **Pacing Multiplier ($\alpha$)**:
$$\alpha = \frac{\sum_{i=1}^{M} \text{Actual Duration}_i}{\sum_{i=1}^{M} \text{Scheduled Nominal Duration}_i}$$

- If $\alpha = 1.0$: Doctor is operating exactly on schedule.
- If $\alpha = 1.25$: Doctor is taking 25% longer than planned across all services.
- If $\alpha = 0.85$: Doctor is running 15% ahead of schedule.

For any upcoming appointment $P$:
$$D_{\text{predicted}}(P) = \text{clamp}(D_{\text{nominal}}(P) \times \alpha, D_{\min}, D_{\max})$$

**Advantages**:
- Works seamlessly across all service types (VIP consultations, regular follow-ups, express tests).
- Normalizes comparisons: a 45-minute appointment that took 50 minutes is a slight 1.1x drift, whereas a 15-minute appointment taking 50 minutes is a 3.3x drift.
- Highly intuitive for doctors and operations staff.

---

## 2. Research on "4th in Queue" Calculation & Triage Window

### 2.1 Why 4th in Queue is Operationally Meaningful
- **Queue Theory (Little's Law & Variance Propagation)**: In queue networks, variance of estimated arrival time grows proportionally with $k$ (queue depth).
  - Rank 1 (Up Next): Variance $\pm 3\text{--}5$ minutes. Highly deterministic.
  - Rank 2–4: Variance $\pm 10\text{--}15$ minutes. Actionable for patient arrival and room prep.
  - Rank 8+: Variance $\pm 45\text{--}75$ minutes. Patients given an exact time 8 turns ahead will be disappointed when preceding cancellations or delays shift it.
- **Patient Notification Trigger**: Rank $\le 4$ is the optimal trigger point for automated patient summoning ("You are 4th in queue, expected entry ~35 mins. Please check in at the front desk").

### 2.2 Decision: Chain Projection with High-Confidence Window
- **Full Chain Evaluation**: Calculate estimated start and finish times for ALL waiting patients in the queue ($k = 1 \dots N$).
- **Dual Display Model**:
  - For $k \le \text{projectionWindowRank}$ (default: 4): Show exact updated slot time (`الموعد المتوقع: 03:45 م`) and delay badge with High-Confidence styling.
  - For $k > \text{projectionWindowRank}$: Show projected window or scheduled time + aggregate clinic delay offset, avoiding false precision.
- **Configurable Boundary**: The rank threshold (4) is NOT hardcoded. It is a dynamic setting (`projectionWindowRank`) in `ClinicDefaultsSchema`.

---

## 3. Dynamic Configuration & Storage Strategy

### 3.1 Redis Caching & Invalidation
- **Doctor Delay Cache**: Key `doctor-delay:{practitionerId}:{YYYY-MM-DD}` (TTL 300s).
- **Pacing Multiplier Cache**: Key `doctor-pacing:{practitionerId}:{YYYY-MM-DD}` (TTL 300s).
- **Invalidation Triggers**:
  1. Patient status transitions to `'In Examination'`.
  2. Patient status transitions to `'Completed'`.
  3. Patient marked `'No Show'` or `'Cancelled'`.
  4. Manual delay override by receptionist or doctor.

### 3.2 Strict Compliance with Constitution
- **Principle I (Fail Loud)**: Explicit bounds checks on durations; invalid timestamps or negative intervals throw typed domain errors rather than defaulting to 0.
- **Principle II (No Hardcoded Values)**: Static bounds in `src/config/queue.ts`, dynamic settings in `ClinicDefaultsSchema` (`src/modules/admin/clinic-settings.ts`).
- **Principle V (SOLID)**: Pure calculation engine in `src/modules/appointments/domain/queue-card-timing.ts` with zero side effects, 100% unit-testable.
