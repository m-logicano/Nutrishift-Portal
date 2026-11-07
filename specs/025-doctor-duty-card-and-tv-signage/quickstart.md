# Quickstart & Verification Guide: Doctor Duty Card & Patient TV Signage

**Feature**: `025-doctor-duty-card-and-tv-signage`  
**Date**: 2026-11-06  
**Status**: Ready for Validation  

---

## 1. Setup & Environment

Verify project dependencies and development server:

```bash
pnpm install
pnpm dev
```

The portal runs on `http://localhost:3000`.

---

## 2. Validation Scenarios

### Scenario 1: Doctor Duty & Statistics Card (Design B) Rendering

1. **Navigate to**: `http://localhost:3000/admin/queue` (or wherever the queue board is rendered).
2. **Visual Inspection**:
   - Verify the Doctor Duty Telemetry Card is displayed with the **Design B (Modular Glass Telemetry Card)** aesthetics:
     - Frosted obsidian background (`bg-slate-900/90 backdrop-blur-xl border-teal-500/30`).
     - Doctor details (Dr. Tariq / Specialty / Room C-03).
     - Shift timeline progress bar with dual gradient (e.g. `65% منجز`).
     - Real-time counters: Completed visits (`14`), Waiting queue (`7`), Punctuality (`97%`).
3. **Action Test**:
   - Click "طلب استراحة 10د" and observe status badge shifting cleanly without page reload.

---

### Scenario 2: Patient Waiting Room TV Display View (`/display/queue`)

1. **Open Dedicated TV Route**:
   - Open browser or smart TV to `http://localhost:3000/display/queue?clinic=304`.
2. **Visual Glanceability Verification**:
   - **Left Screen**:
     - Room Plaque (`عيادة رقم [03]`) and active doctor credentials.
     - Giant **NOW SERVING** ticket (`A-42`) in `text-7xl` or `text-8xl` bold typography with glowing accent and door direction.
   - **Right Screen**:
     - **NEXT IN LINE** badge (`A-43`) highlighted in cyan.
     - Upcoming queue stream (`A-44`, `A-45`, `A-46`) with wait estimations.
     - Mobile QR code tracker box.
   - **Bottom Ticker**:
     - Animated marquee news ticker with clinic announcements.
3. **Fullscreen & Kiosk Mode Test**:
   - Click `"تفعيل وضع ملء الشاشة"` (or press `F`).
   - Confirm browser enters native fullscreen mode and Screen Wake Lock is requested.
4. **Audio Chime Test**:
   - Click `"تجربة جرس النداء الصوتي"`.
   - Confirm a clean two-tone harmonic hospital chime plays clearly without distortion or delay.

---

## 3. Automated Test Verification Gate

Run all quality checks before PR or deployment:

```bash
pnpm lint && pnpm type-check && pnpm test
```
All suites must pass with zero errors.
