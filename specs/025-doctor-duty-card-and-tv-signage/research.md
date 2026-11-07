# Research & Architectural Decisions: Doctor Duty Card (Design B) and Patient TV Signage

**Feature**: `025-doctor-duty-card-and-tv-signage`  
**Date**: 2026-11-06  
**Status**: Completed  

---

## Decision 1: Doctor Duty & Telemetry Card Component Architecture (Design B)

### Context
The user selected **Design B (Modular Glass Telemetry Card / البطاقة الزجاجية المعمارية)** for the doctor's statistics and attendance data `<div>` component. It must be reusable across the Live Queue Board (`/admin/queue`), appointment desk, or standalone clinical dashboards without tight coupling to specific view layouts.

### Decision
Implement `DoctorDutyTelemetryCard.tsx` under `src/components/admin/queue/`:
- **Visual styling**: `bg-slate-900/90 border border-teal-500/30 backdrop-blur-xl shadow-xl rounded-2xl p-5`.
- **Shift Progress Gauge**: Computes percentage of shift elapsed from scheduled start and end times in clinic timezone (`Africa/Cairo`).
- **Telemetry Indicators**:
  - Punctuality rating (e.g. `97%` based on scheduled vs. actual arrival).
  - Total visits completed today vs. remaining in queue.
  - Active consultation duration pacer.
- **Controlled vs. Uncontrolled**: Accepts props conforming to `DoctorDutyTelemetryProps` with optional action callbacks (`onRequestBreak`, `onCallNext`, `onEndDuty`).

### Alternatives Considered
- *Inline div inside `LiveQueueBoard.tsx`*: Rejected because it prevents reuse in the doctor's EHR view or reception dashboard.
- *Heavy charting library (Chart.js / Recharts) for gauges*: Rejected in favor of lightweight, high-performance CSS flexbox gauges and SVG circular micro-indicators, avoiding bundle bloat and maintaining $< 1\text{ms}$ render times.

---

## Decision 2: Patient TV Waiting Room Signage Display Route Architecture

### Context
Waiting room TVs require an unencumbered, full-screen display with zero administrative chrome (no admin sidebars, no top navigation bars, no edit buttons). It must comply with Constitution Principle V (Nested routes & view separation).

### Decision
Create a dedicated route at `src/app/display/queue/page.tsx` (with optional clinic/practitioner query or param e.g. `/display/queue?clinic=304`):
- Uses a dedicated minimal layout (`src/app/display/layout.tsx`) that bypasses the authenticated admin sidebar and header.
- Implements the approved **Dual-Screen Live Signage Hub**:
  - **Left 50%**: Room identification, doctor credentials, and giant **NOW SERVING (الرقم الحالي المطلوب للدخول)** hero ticket (`text-7xl` / `text-8xl`).
  - **Right 50%**: **NEXT IN LINE (التالي للاستعداد)** card, upcoming queue stream, and mobile QR code follow-up.
  - **Bottom Marquee**: Real-time ticker for clinic announcements.
  - **Fullscreen Toggle**: Native browser Fullscreen API with keyboard shortcut (`F`).

### Alternatives Considered
- *In-page tab `/admin/queue?tab=tv`*: Strictly rejected by Constitution Principle V and Architectural Rule #001 (Nested routes over tabs for distinct views).
- *Popup modal inside admin portal*: Rejected because popups are easily dismissed and cannot run reliably on unattended smart TVs.

---

## Decision 3: Audio Announcement & Hospital Chime Synthesis

### Context
When a patient is called, an audible chime must play through the TV speakers to notify patients in the waiting area. Relying on external audio files (e.g., `/sounds/chime.mp3`) frequently causes 404s, CORS blocks, caching anomalies, and decoding latency on embedded TV browsers.

### Decision
Use the browser-native **Web Audio API** (`AudioContext`) to synthesize an elegant, dual-tone harmonic sine chime:
- Tone 1: Fundamental frequency $739.99\text{ Hz}$ ($F\#5$), exponentially sweeping to $1108.73\text{ Hz}$ ($C\#6$) over $350\text{ms}$.
- Tone 2: Harmonic resolution $1479.98\text{ Hz}$ ($F\#6$) decaying over $1000\text{ms}$ with smooth exponential gain envelope.
- **Autoplay Handling**: In modern browsers, audio playback requires an initial user interaction. The TV view includes an unobtrusive audio initialization button/toggle (`انقر لتفعيل جرس النداء الصوتي 🔔`), which unlocks the `AudioContext` for the rest of the day.

### Alternatives Considered
- *HTML5 `<audio>` tag with MP3*: Rejected due to asset missing risks, network latency on slow clinic Wi-Fi, and audio element concurrency issues.

---

## Decision 4: Display Wake Lock API for Continuous TV Operation

### Context
Smart TVs and PC monitors running web browsers in waiting rooms frequently activate screensavers or go into energy-saving sleep mode after 10–15 minutes of inactivity.

### Decision
Integrate the standard **Screen Wake Lock API** (`navigator.wakeLock.request('screen')`) in the TV view:
- Requests a screen wake lock upon entering fullscreen or loading the display.
- Automatically re-acquires the lock if the window becomes visible again after being minimized.
- Gracefully falls back if unsupported without throwing errors.

---

## Decision 5: Live Synchronization Strategy

### Context
The TV display must reflect changes instantly when a doctor or receptionist calls a patient or marks an exam complete.

### Decision
- **Primary Mechanism**: SWR or dynamic polling interval (configurable 3–5 seconds) calling `getLiveQueueAction(clinicId)` to fetch current and upcoming queue state.
- **Audio Chime Trigger**: State comparison hook `useQueueChimeTrigger(currentTicketNumber)`:
  - Tracks previous active ticket vs. new active ticket.
  - When `newTicket && newTicket !== prevTicket`, triggers `playHospitalChime()` and flashes the hero ticket border.
