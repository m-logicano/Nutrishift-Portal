# Feature Specification: Doctor Duty Statistics Card (Design B) and Patient TV Waiting Room Signage Display

**Feature Branch**: `025-doctor-duty-card-and-tv-signage`  
**Created**: 2026-11-06  
**Status**: In Planning  
**Input**: User selected Design B (Modular Glass Telemetry Card) for the Doctor Duty & Statistics div component, and approved the Dual-Screen Live Signage Hub for the Patient Waiting Room TV display with synthesized audio chime.

---

## 1. Executive Summary & Problem Statement

Clinical operations in the clinic portal have two distinct presentation requirements that cannot be served by generic administrative tables:

1. **Doctor Duty & Statistics Component (`<div>` Widget - لوحة متابعة دوام الطبيب والطابور)**:
   - Receptionists, clinic administrators, and doctors need an immediate, high-density telemetry widget showing doctor presence, scheduled shift hours, actual punch-in timestamp, shift progress gauge, completed vs. remaining patient count, and consultation pace.
   - **Positioning**: Must be placed at the very top of the live queue view, **above the "شاشة انتظار المرضى" header**, serving as the operational cockpit.
   - **Content & Clarity**: The redundant 3-stage patient flow (Current/Next/After next) is removed because it already exists in the live queue table below. In its place, the component features spacious, modern, high-contrast metric cards with clearly distinguished title styling and large values (`text-base` to `text-2xl`), eliminating all squinty sub-12px micro-text.
   - **Labeling**: Prominently titled **لوحة متابعة دوام الطبيب والطابور**.

2. **Patient TV Waiting Room Signage Display (شاشة العرض التلفزيونية لصالة الانتظار - /display/queue)**:
   - Patients in the waiting hall need a high-glanceability digital signage board viewable on wall-mounted smart TVs and monitors from 5–10 meters away.
   - **Dual Theme Support**: Must support both **Light Mode** (clean white/slate clinical look) and **Dark Mode** (ambient lounge cinema look) with an interactive theme toggle in the header.
   - **Real Live Data**: Must fetch and render actual live appointments from the clinic database (supporting `clinic=all` or specific practitioner ID) rather than hardcoded mock tickets.
   - **High Contrast & Readability**: All labels, ticket numbers, and times must be easily distinguishable against backgrounds without low-contrast or faded text.
   - **Live Updates & Audio**: Polls live queue data periodically (every 10 seconds) and automatically triggers the Web Audio API synthesized hospital chime when the active ticket changes.
   - Fullscreen toggle and Screen Wake Lock API integration to prevent display sleep.

---

## 2. User Scenarios & Prioritized User Stories

### User Story 1 — Doctor Duty Telemetry Card (Design B) (Priority: P1)
**As a** receptionist or clinical supervisor,  
**I want** a dedicated, modular Doctor Duty & Statistics card (Design B) embedded in the queue board and doctor workspace,  
**So that** I can instantly inspect the doctor's shift status, punch-in punctuality, elapsed shift progress, and case load pacing at a glance.

- **Acceptance Scenario 1.1 (Duty Progress & Punctuality)**:
  - **Given** Doctor Tariq is scheduled from `09:00 AM` to `03:00 PM` and clocked in at `08:52 AM` (+8 min early).
  - **When** viewing the Doctor Duty Telemetry card.
  - **Then** the card displays:
    1. Doctor Avatar, Name, Speciality, and Room badge (`C-03`).
    2. Active status badge (`● دوام نشط / في الكشف`).
    3. Shift timeline gauge: `65% منجز` with dual-color gradient bar and start/current/end timestamps.
    4. Metrics grid: Completed visits (`14`), Waiting patients (`8`), Punctuality index (`97%`).
    5. Average examination speed (`16.4 دقيقة/مريض`).

- **Acceptance Scenario 1.2 (Operational State Switcher)**:
  - **Given** the doctor needs a short break or finishes duty.
  - **When** triggering state actions (`طلب استراحة 10د`, `تسجيل خروج`).
  - **Then** the status pill and operational indicators update immediately with appropriate alerts.

---

### User Story 2 — Patient Waiting Room TV Display View (Priority: P1)
**As a** patient waiting in the clinic reception lounge,  
**I want** a clear, high-contrast TV display showing which ticket number is being served in room 3 and who is next,  
**So that** I know exactly when to walk to the examination room without confusion or missing my turn.

- **Acceptance Scenario 2.1 (Glanceability & Giant Ticket Display)**:
  - **Given** Ticket `#A-42` (Mr. Meshal Al-Ajmi) is currently called into Clinic 03.
  - **When** viewing the TV monitor from 8 meters away.
  - **Then** `#A-42` is rendered in ultra-large bold typography (`text-7xl` or `text-8xl`) with glowing emerald/teal accent and clear door instruction (`➔ يرجى التوجه إلى الباب رقم 3 مباشرة`).

- **Acceptance Scenario 2.2 (Next in Line & Upcoming Stream)**:
  - **Given** Ticket `#A-43` is next in line, and `#A-44`, `#A-45` are scheduled later.
  - **When** observing the right half of the TV display.
  - **Then** `#A-43` is highlighted in a distinct cyan box labeled `التالي للدخول مباشرة (يرجى الاستعداد)` with estimated wait time (`~4 د`), while subsequent tickets are listed in an orderly upcoming queue.

---

### User Story 3 — Audio Chime Announcement & TV Hardware Mode (Priority: P2)
**As a** clinic receptionist,  
**I want** the TV display to play a clear hospital chime when calling a patient and support kiosk fullscreen without screen sleep,  
**So that** waiting patients hear their call and the TV operates continuously during working hours.

- **Acceptance Scenario 3.1 (Synthesized Hospital Chime)**:
  - **Given** a new ticket is called.
  - **When** the event fires.
  - **Then** a synthesized two-tone harmonic sine chime (`F#5` to `C#6` to `F#6`) plays cleanly through the TV speakers via Web Audio API without requiring external audio downloads or codecs.

- **Acceptance Scenario 3.2 (Kiosk Mode & Wake Lock)**:
  - **Given** the TV display runs on a smart TV browser or wall-mounted PC.
  - **When** the staff activates `ملء الشاشة (Fullscreen TV)`.
  - **Then** the browser enters native fullscreen mode and requests the Screen Wake Lock API (`navigator.wakeLock.request('screen')`) to prevent the display from sleeping or dimming.

---

## 3. Edge Cases & Handling

1. **No Active Patient in Examination**:
   - If the doctor is in the room between patients, the hero ticket shows `العيادة جاهزة لاستقبال المريض` with a call-next pulse prompt instead of an empty or broken ticket.
2. **Doctor on Break or Delayed**:
   - The TV room header badge automatically shifts to `🟡 استراحة قصيرة` or `قيد انتظار الطبيب` so waiting patients are kept transparently informed.
3. **Audio Autoplay Policy Restrictions**:
   - If the browser blocks automated audio before first user interaction, the UI displays a clean one-click prompt: `انقر لتفعيل جرس النداء الصوتي` to unlock Web Audio API seamlessly.
4. **Network Disconnection / Offline Resilience**:
   - The TV view caches the last known queue state and displays a subtle offline indicator while retrying connection in the background without clearing the screen.

---

## 4. Requirements & Non-Functional Gates

### Functional Requirements
- **FR-001**: Component `DoctorDutyTelemetryCard` MUST implement the Design B (Modular Glass Telemetry Card) layout.
- **FR-002**: Component MUST calculate elapsed shift percentage: $\frac{\text{now} - \text{shift\_start}}{\text{shift\_end} - \text{shift\_start}} \times 100\%$, capped at 100%.
- **FR-003**: TV Display route MUST live at `/admin/queue/display` (or `/display/queue/[clinicId]`), maintaining App Router nested route architecture.
- **FR-004**: TV Display MUST format dates and times in Cairo clinic timezone (`Africa/Cairo`) and Arabic 12-hour format with AM/PM (`ص/م`).
- **FR-005**: All UI labels, status strings, and announcements MUST reside in centralized copy files (`src/copy/queue.ts` or `src/copy/tv-display.ts`).

---

## 5. Success Criteria
- **SC-001**: Ticket numbers on the TV display are legible from $\ge 8$ meters on a 55" 1080p/4K television.
- **SC-002**: Audio chime latency is $< 50\text{ms}$ upon call trigger using Web Audio API synthesis.
- **SC-003**: Doctor Duty Telemetry Card can be imported and rendered in any admin view without layout thrashing.
- **SC-004**: Passes full verification gate: `pnpm lint && pnpm type-check && pnpm test && pnpm build`.
