# Implementation Plan: Multi-Layout Queue Cards Switcher & Pure Arabic Headers

**Branch**: `012-multi-layout-queue-cards` | **Date**: 2026-11-04 | **Spec**: [specs/012-multi-layout-queue-cards/spec.md](specs/012-multi-layout-queue-cards/spec.md)

**Input**: User request:
1. Keep current design (Elevated Bento Card).
2. Create both designs:
   - "2. Longitudinal Row Strip (الشريط الطولي الأفقي — نمط لوحات الطيران)"
   - "3. Split Medical Ticket (التذكرة الطبية المقسمة — نمط بطاقة الصعود)"
3. Allow fast layout switching directly from header "شاشة انتظار المرضى".
4. Remove English "(Customers Waiting List)" and "(Live Waiting List)" from Arabic titles.

---

## Summary

This feature enriches the Live Queue Board (`http://localhost:3001/admin/queue`) with multi-layout agility:
1. **Header Layout Switcher**: A modern segmented button control in the header allowing staff to switch instantly between:
   - `bento`: Elevated Bento Card (multi-column grid)
   - `row`: Longitudinal Row Strip (single-column horizontal timeline flow)
   - `ticket`: Split Medical Ticket (perforated two-tone boarding pass)
   - Preference saved in `localStorage`.
2. **Longitudinal Row Strip Component (`QueueRowStripCard.tsx`)**: Full-width horizontal strip featuring a linear timeline arrow flow (`الموعد الأصلي ➔ التأخير ➔ الموعد المحدث | مدة الانتظار`).
3. **Split Medical Ticket Component (`QueueSplitTicketCard.tsx`)**: Perforated ticket with a dedicated timing stub on the right and patient bio/actions on the left.
4. **Pure Arabic Header**: Purging parenthetical English subtitles (`(Customers Waiting List)`, `(Live Waiting List)`) from all titles on the board.

---

## Technical Context

**Language/Version**: TypeScript 5.x (`strict: true`)  
**Primary Dependencies**: Next.js 16, Tailwind CSS 4, Lucide React (`LayoutGrid`, `Rows3`, `Ticket`, `ArrowLeft`), Zod  
**Storage**: Client `localStorage` for view preference (`nutrishift_queue_view_layout`)  
**Testing**: Vitest (`pnpm test`)  
**Target Platform**: Responsive Web (Desktop, High-density reception monitors, Tablets)  
**Project Type**: Healthcare/Clinical SaaS  
**Constraints**:
- Same unified `QueuePatientCardProps` across all card variants.
- Zero layout shift, instant client-side switching.
- Pure Arabic typography, RTL-first.

---

## Constitution Check

| Principle / Rule | Requirement | Status | Evidence |
|---|---|---|---|
| **Rule §1: Fail Loud** | Surfacing errors | **PASS** | Action buttons retain optimistic loading and loud error alerts. |
| **Rule §2: No Hardcoded Values** | Clean copy and keys | **PASS** | Keys and strings centralized. |
| **Rule §4: No Breaking Changes** | Backward compatible | **PASS** | Default layout remains `bento`; no database or API breaks. |
| **Rule §5: SOLID Principles** | Component isolation | **PASS** | Each card design is an isolated component in `src/components/admin/queue/`. |
| **Rule §8: Components vs Views** | Reusable widgets | **PASS** | Placed in `src/components/admin/queue/` as pure presentation widgets. |

---

## Project Structure

### Documentation (this feature)

```text
specs/012-multi-layout-queue-cards/
├── spec.md              # Feature specification
├── plan.md              # This file
├── research.md          # Research on card layouts & switching
├── data-model.md        # Types and prop contracts
├── contracts/           # Layout contracts
│   └── queue-layout.contract.ts
└── quickstart.md        # Validation guide
```

### Source Code (repository root)

```text
src/
├── components/admin/
│   ├── queue/
│   │   ├── QueuePatientCard.tsx      # Paradigm 1: Elevated Bento Card (kept & active)
│   │   ├── QueueRowStripCard.tsx     # Paradigm 2: Longitudinal Row Strip (NEW)
│   │   ├── QueueSplitTicketCard.tsx  # Paradigm 3: Split Medical Ticket (NEW)
│   │   ├── QueueTimingStrip.tsx      # Shared 4-cell telemetry widget
│   │   └── QueueFinancialBadge.tsx   # Shared financial badge widget
│   └── LiveQueueBoard.tsx            # Header layout switcher + pure Arabic titles + dynamic renderer
```

---

## Phase Execution Plan

1. **Phase 1: Pure Arabic Header Cleanup**
   - Clean titles in `LiveQueueBoard.tsx`.
2. **Phase 2: Layout Switcher in Header**
   - Add segmented layout toggle (`bento`, `row`, `ticket`) in `LiveQueueBoard.tsx` header with `localStorage` persistence.
3. **Phase 3: Longitudinal Row Strip Component**
   - Implement `src/components/admin/queue/QueueRowStripCard.tsx`.
4. **Phase 4: Split Medical Ticket Component**
   - Implement `src/components/admin/queue/QueueSplitTicketCard.tsx`.
5. **Phase 5: Dynamic Queue Rendering Integration**
   - Connect dynamic card selection and responsive container classes in `LiveQueueBoard.tsx`.
6. **Phase 6: Verification Gate**
   - Run `pnpm test`, `pnpm type-check`, `pnpm eslint`, and `pnpm build`.
