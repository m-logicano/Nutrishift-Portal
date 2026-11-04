# Quickstart & Verification Guide: Doctor Delay & Predicted Examination Time

**Feature**: `016-doctor-delay-predicted-examination-time`  
**Date**: 2026-11-04  

---

## 1. Automated Test Execution

Run the co-located unit test suite:
```bash
pnpm test src/modules/appointments/domain/queue-card-timing.test.ts
```

### Key Scenarios Covered:
1. **Adaptive Pacing Factor ($\alpha$) Calculation**:
   - Given 2 completed visits (one scheduled 30m taking 36m, one scheduled 20m taking 24m), $\alpha = \frac{60}{50} = 1.2$.
   - A subsequent 30m appointment is predicted at $30 \times 1.2 = 36$ minutes.
2. **Cold Start Fallback**:
   - Given 0 or 1 completed visit (below `minCompletedSamplesForPacing = 2`), system uses nominal duration without crashing or dividing by zero.
3. **Outlier Clamping**:
   - An anomalous 120-minute consultation is clamped to `maxPacingDurationMinutes = 90` to prevent queue projection explosion.
4. **Chained Projection & Doctor Delay Calculation**:
   - Patient #1 is in exam with 10 minutes remaining at 14:00.
   - Patient #2 (Rank 1 waiting, scheduled 14:00) projected start = $14:10 + 2\text{m buffer} = 14:12$ (+12m delay).
   - Patient #3 (Rank 2 waiting, scheduled 14:30) projected start = $14:12 + 36\text{m} + 2\text{m} = 14:50$ (+20m delay).
   - Patient #4 (Rank 3 waiting, scheduled 15:00) projected start = $14:50 + 36\text{m} + 2\text{m} = 15:28$ (+28m delay).
   - Patient #5 (Rank 4 waiting, scheduled 15:30) projected start = $15:28 + 36\text{m} + 2\text{m} = 16:06$ (+36m delay).
     - Receives `isInConfidenceWindow = true` badge (4th in queue threshold).
5. **Dynamic Settings Override**:
   - Changing `projectionWindowRank` from 4 to 2 dynamically moves the high-confidence window without redeployment.

---

## 2. Interactive Browser Verification

1. Start development server:
   ```bash
   pnpm dev
   ```
2. Navigate to: `http://localhost:3000/admin/queue`
3. Observe patient cards in the waiting column:
   - Verify `#1` through `#4` show high-confidence updated slot badges (`الموعد المحدث`).
   - Check that delay indicator shows amber/rose when delay exceeds `delayThresholdMinutes` (e.g. `+24 د تأخير`).
   - Switch layout to **Row Strip** (`Rows3`) and **Ticket** (`Ticket`) to verify responsive telemetry alignment across all 3 visual layouts.
4. Navigate to Settings: `http://localhost:3000/admin/settings`
   - Adjust `turnaroundBufferMinutes` or `projectionWindowRank`.
   - Return to `/admin/queue` and verify instant reactive recalculation.
