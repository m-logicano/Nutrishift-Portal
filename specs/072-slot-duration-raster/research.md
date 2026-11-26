# Research & Architecture Decisions: Dynamic Stepping + Accommodation Fix

**Feature Branch**: `072-slot-duration-raster`  
**Date**: 2026-11-15  

---

## 1. Context & Architectural Comparison

### Three Evaluated Paradigms
1. **Fixed 15m Grid (Previous Baseline)**:
   - *Problem*: Wastes clinic capacity for 10m/20m/25m services; cannot book `3:40` if `3:30` is taken.
   - *Result*: Rejected.
2. **Gap-Aware Slicing**:
   - *Advantage*: Theoretically zero dead minutes.
   - *Fatal Defects*:
     - Produces erratic, unpredictable start times (e.g. `9:23 AM`, `10:17 AM`).
     - Severe grid instability: cancelling one appointment shifts all subsequent slot times across the shift.
     - Confuses patients and clinic reception staff.
   - *Result*: Rejected.
3. **Dynamic Stepping + Accommodation Fix (Adopted Architecture)**:
   - *Advantage*: Matches reference system `mdiprove-local` (`TimeSlotService.php: $slotInterval = $serviceDuration`).
   - Clean, predictable slot times (`3:30, 3:40, 3:50` for 10m; `9:00, 9:30, 10:00` for 30m).
   - Solves both core user complaints with minimal complexity and zero UX turbulence.
   - *Result*: **Adopted**.

---

## 2. Accommodation Logic Matrix

| Condition | `canAccommodate` | Status | Gradient | Clickable | Label |
|---|---|---|---|---|---|
| No conflicts, free slot | `true` | `available` | None (Emerald solid) | `true` | `30د` / `10د` |
| Overlap > 0, cannot fit duration | `false` | `disabled` | **None** (Slate neutral) | `false` | `غير متاح` |
| 100% occupied (confirmed) | `false` | `reserved` | None (Rose solid) | `false` | `مشغول` |
| 100% occupied (unconfirmed) | `false` | `pending` | None (Amber solid) | `false` | `قيد التأكيد` |
| Active Redis lease | `false` | `held` | None (Amber outline) | `false` | `محجوز` |
| Partial overlap, can fit duration | `true` | `partially_reserved` | Two-tone gradient | `true` | `15د` / `جزئي` |
