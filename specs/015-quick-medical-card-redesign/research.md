# Research & Technical Decisions: Quick Medical Card Redesign

**Feature**: `015-quick-medical-card-redesign`  
**Date**: 2026-11-04  
**Context**: Modern, elegant, spacious redesign for "الملف الطبي السريع" (`PatientQuickCardModal.tsx`)

---

## Decision 1: Modal Geometry & Responsive Viewport Scaling

### Decision:
Use Radix Dialog with `w-[95vw] max-w-4xl lg:max-w-5xl max-h-[90vh]` combined with `flex flex-col rounded-3xl overflow-hidden shadow-2xl border border-slate-200/80`.

### Rationale:
- The previous `max-w-2xl` (672px) constrained the multi-faceted medical and financial workflow to a narrow tunnel, causing vertical bloat and visual crowding.
- Expanding to `max-w-5xl` (1024px) allows a natural 2-column bento grid on desktop displays (which clinic receptionists and doctors use) while `w-[95vw]` ensures graceful scaling on iPads/tablets without horizontal overflow.
- A fixed header + fixed tab bar + smooth scrollable body (`overflow-y-auto px-6 py-6 sm:px-8 sm:py-7`) maintains context so clinicians never lose track of patient identity while scrolling long histories or package quotas.

### Alternatives Considered:
- **Slide-over Drawer / Sheet**: Evaluated, but drawers take up excessive horizontal space on right-to-left (RTL) views and feel disorienting when switching between live queue columns. A centered, expansive modal provides focused, distraction-free modal context.
- **Full Screen Page (`/admin/patients/[id]`)**: Full page navigation causes loss of queue context and requires page reload. The quick card modal is explicitly designed for in-queue high-velocity inspection and fast micro-actions.

---

## Decision 2: Spatial Hierarchy & Bento Grid Architecture

### Decision:
In the Overview tab, arrange content into a responsive 12-column Bento Grid:
- **Clinical & Operational Station (`lg:col-span-7`)**:
  - Active appointment card with prominent doctor, service, and queue turn badge.
  - Tactile Action Stepper (Admit to Check-In, Admit to Exam, Finish Exam, Revert/No-Show) with enlarged touch targets (`h-11`, `rounded-xl`, clear icons).
  - Booking Audit Trail card with scheduled slot, arrival timestamp, and schedule variance chip.
- **Financial & Entitlement Station (`lg:col-span-5`)**:
  - Outstanding Debt Alert (amber glow card when debt > 0).
  - Lifetime Metrics Triad (Total visits, total spend, outstanding balance) in modern frosted cards.
  - Active Packages & Entitlements section with remaining quota chips and "إصدار باقة" trigger.

### Rationale:
- This separation reflects clinical reality: the doctor/nurse focuses primarily on the left operational column, while the receptionist/financial desk reviews the right financial column.
- Bento cards visually chunk information with clean borders (`border-slate-200/80`), subtle background tints, and generous whitespace (`gap-5 sm:gap-6`), eliminating cognitive clutter.

### Alternatives Considered:
- **Accordion Stacks**: Evaluated, but requires extra clicks to reveal information that doctors need at a glance.
- **Multi-Tab Fragmentation (3-4 tabs)**: Splitting into too many tabs hides critical debt warnings or active packages. A dual-column overview tab with a dedicated financial tab strikes the optimal balance.

---

## Decision 3: Centralized Configuration Pattern (Constitution §II)

### Decision:
Create `src/config/patient-quick-card.ts` containing:
- `PATIENT_QUICK_CARD_COPY`: All Arabic localization strings, headers, tooltips, and accessibility labels.
- `PATIENT_QUICK_CARD_STATUS_MAP`: Localized appointment status display text and styling variants.
- `PATIENT_QUICK_CARD_CONFIG`: Layout constants, max width classes, and default configuration.

### Rationale:
- Conforms directly to Constitution Principle II (No Hardcoded Values) and AGENTS.md rules.
- Makes future adjustments to terminology, status labels, or spacing thresholds effortless without touching JSX logic.

---

## Decision 4: Tactile Action Stepper for Clinical Progression

### Decision:
Redesign the queue action buttons into a prominent, visual progression stepper:
1. `تسجيل الحضور` (Check-In) — Emerald accent
2. `إدخال للكشف` (Admit to Examination) — Blue accent
3. `إنهاء الكشف` (Finish Examination) — Deep teal/emerald accent
4. `إعادة / إلغاء` (Revert / Cancel / No-Show) — Muted amber/rose outline button

Each button receives `h-11` height, clear SVG icons, bold Arabic typography, and loading spinner states tied to React 19 `useTransition`.

### Rationale:
- Reduces misclicks in busy clinic environments.
- High-contrast states make it obvious which stage the patient is currently in.
