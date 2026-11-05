# Feature Specification: Multi-Layout Queue Cards Switcher & Header Arabic Cleanup

**Feature Branch**: `012-multi-layout-queue-cards`  
**Created**: 2026-11-04  
**Status**: Ready for Implementation Plan  
**Target Surface**: `http://localhost:3001/admin/queue` (Live Queue Board)  
**Input**: Keep current design (Elevated Bento Card) and create both designs:
1. `Longitudinal Row Strip (الشريط الطولي الأفقي — نمط لوحات الطيران)`
2. `Split Medical Ticket (التذكرة الطبية المقسمة — نمط بطاقة الصعود)`
Allow fast change of layout directly from the header "شاشة انتظار المرضى", and remove English "(Customers Waiting List)" / "(Live Waiting List)" from Arabic titles.

---

## 1. Context & Problem Statement

Receptionists and doctors use `http://localhost:3001/admin/queue` under different operational constraints:
1. **Diverse Screen Sizes & Use Cases**:
   - Some reception desks have ultra-wide monitors where a multi-column grid is ideal.
   - Others operate on narrower laptop screens or TV monitors where a **longitudinal horizontal row (Flight Board style)** allows scanning 12–15 patients sequentially without scrolling.
   - Clinical offices prefer a tactile **Split Medical Ticket** presentation with large digital clocks and prominent admission buttons.
2. **Current Limitations**:
   - The queue board only offers one fixed grid card presentation.
   - The headers contain redundant English translation strings (`(Customers Waiting List)`, `(Live Waiting List)`), creating visual clutter for native Arabic clinic operators.

---

## 2. User Scenarios & Testing

### User Story 1 — Fast Layout Switcher in Queue Header (Priority: P1)

As a receptionist or doctor on the live queue board,  
I want to toggle between 3 card layouts (Grid Bento Cards, Longitudinal Rows, Split Medical Tickets) directly from the "شاشة انتظار المرضى" header,  
So that I can tailor the visual density to my current screen and workflow in a single click, with my preference saved.

**Why this priority**: Essential orchestration capability that unlocks both new card designs without breaking existing user workflows.

**Independent Test**:
- Open `http://localhost:3001/admin/queue`.
- In the top header next to "شاشة انتظار المرضى", click:
  1. `شريط طولي` (Longitudinal Rows) icon -> Board immediately rearranges into horizontal full-width strips.
  2. `تذكرة طبية` (Split Tickets) icon -> Board immediately rearranges into two-tone medical boarding passes.
  3. `كرت الشبكة` (Grid Bento Cards) icon -> Board reverts to current elevated bento cards.
- Refresh the browser -> selected layout persists from `localStorage`.

---

### User Story 2 — Longitudinal Row Strip Component (Priority: P1)

As a receptionist managing a high-volume waiting room,  
I want to view patients as longitudinal horizontal rows with a linear timeline arrow flow,  
So that I can read each patient's token, status, service, delay progression, and action button in a single horizontal line.

**Independent Test**:
- Switch to "شريط طولي".
- Verify each row renders:
  1. Token `#` badge in high-contrast square.
  2. Patient Name, ID code, doctor chip, and service type.
  3. Linear timeline strip: `[الموعد الأصلي] ➔ [+X د تأخير] ➔ [الموعد المحدث] | [مدة الانتظار]`.
  4. Payment status chip (`مسدد ✓` / `غير مسدد ✕`).
  5. Compact action buttons (`إدخال للكشف`, `غياب`).

---

### User Story 3 — Split Medical Ticket Component (Priority: P2)

As a clinic doctor or receptionist,  
I want each patient represented as a two-tone perforated ticket with a timing stub and a clinical body,  
So that key timing metrics (large digital clock, delay badge, elapsed wait) are visually separated from patient details and clinical actions.

**Independent Test**:
- Switch to "تذكرة طبية".
- Verify each ticket renders:
  1. Right Stub: Token `#`, queue status, large updated slot clock, delay badge, elapsed wait.
  2. Perforated dashed divider.
  3. Left Body: Patient Name, service, payment status badge, original slot, and prominent `إدخال للكشف` button.

---

### User Story 4 — Pure Arabic Header Cleanup (Priority: P3)

As a clinic user,  
I want the headers and titles to be pure, professional Arabic without redundant English parenthetical subtitles,  
So that the interface looks clean, localized, and uncluttered.

**Independent Test**:
- Inspect headers on `/admin/queue`:
  - `شاشة انتظار المرضى (Customers Waiting List)` becomes `شاشة انتظار المرضى`.
  - `قائمة الانتظار المباشرة (Live Waiting List)` becomes `قائمة الانتظار المباشرة`.
  - `قائمة الانتظار (Customers Waiting List)` becomes `قائمة الانتظار`.

---

## 3. Edge Cases

1. **LocalStorage Unavailable or SSR**:
   - Fallback safely to `'bento'` (Grid Bento Cards) default without hydration mismatch.
2. **Empty Queue in Any Layout**:
   - Empty state messages render gracefully regardless of the active layout mode.
3. **Responsive Mobile Breakpoint**:
   - On small screens (< 640px), Longitudinal Row Strip gracefully stacks sub-columns without text truncation.

---

## 4. Requirements

- **FR-001**: System MUST provide a 3-way layout switcher in the board header with options: `bento` (Grid Bento), `row` (Longitudinal Rows), and `ticket` (Split Tickets).
- **FR-002**: System MUST persist the user's selected layout preference in `localStorage` under `nutrishift_queue_view_layout`.
- **FR-003**: System MUST implement `QueueRowStripCard.tsx` displaying full queue telemetry in a horizontal linear timeline strip.
- **FR-004**: System MUST implement `QueueSplitTicketCard.tsx` displaying full queue telemetry in a two-tone perforated boarding pass layout.
- **FR-005**: All card components MUST accept the same unified `QueuePatientCardProps` interface contract for zero-overhead swapping.
- **FR-006**: System MUST remove `(Customers Waiting List)` and `(Live Waiting List)` from all Arabic titles across the queue board.
- **FR-007**: All actions (`onAdmit`, `onFinish`, `onNoShow`, `onConfirmationToggle`) MUST function identically across all 3 card designs with loud error handling.
