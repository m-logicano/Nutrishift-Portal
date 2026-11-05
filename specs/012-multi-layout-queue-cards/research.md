# Research & Architectural Decisions: Multi-Layout Queue Cards Switcher

**Feature**: `012-multi-layout-queue-cards`  
**Date**: 2026-11-04  
**Target Surface**: `http://localhost:3001/admin/queue`

---

## 1. Card Layout Specifications & Paradigms

### Paradigm 1: Elevated Bento Card (`bento`) — *Current Standard*
- **Layout Container**: Multi-column responsive grid (`grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-2.5`).
- **Focus**: High density, 3-4 cards visible per row, 4-cell metric box.
- **Component**: `QueuePatientCard.tsx`.

### Paradigm 2: Longitudinal Row Strip (`row`) — *Flight Board Style*
- **Layout Container**: Single-column vertical stack of wide horizontal strips (`flex flex-col gap-2.5`).
- **Focus**: Linear readability from right to left (RTL):
  1. Token `#` + Status
  2. Patient name + ID + Doctor chip
  3. Service & payment chip
  4. Linear Timeline Telemetry Strip:
     $$\text{Original Slot} \xrightarrow{\quad} \text{Delay Badge} \xrightarrow{\quad} \text{Updated Slot} \;\Big|\; \text{Wait Duration}$$
  5. Compact Action dock (`إدخال`, `غياب`).
- **Component**: `src/components/admin/queue/QueueRowStripCard.tsx`.

### Paradigm 3: Split Medical Ticket (`ticket`) — *Boarding Pass Style*
- **Layout Container**: 1-column or 2-column ticket grid (`grid grid-cols-1 xl:grid-cols-2 gap-3`).
- **Focus**: Perforated boarding pass aesthetic:
  - **Right Stub (Timing)**: Large digital updated clock, token `#`, delay badge, and elapsed wait time.
  - **Dashed Divider**: Perforated vertical line (`border-l border-dashed border-slate-200`).
  - **Left Body (Clinical & Action)**: Full patient bio, medical file, doctor chip, original slot, payment status chip, and full-width admission button.
- **Component**: `src/components/admin/queue/QueueSplitTicketCard.tsx`.

---

## 2. Layout Switcher & State Management

### 2.1 State & Persistence
- State: `layoutMode`: `'bento' | 'row' | 'ticket'`.
- Default: `'bento'`.
- Storage Key: `nutrishift_queue_view_layout`.
- Synchronization: Read from `localStorage` in `useEffect` on mount; update state and `localStorage` on user click.

### 2.2 Segmented Control UI
Positioned in the header right next to `شاشة انتظار المرضى`:
```tsx
<div className="inline-flex items-center gap-1 p-1 bg-slate-100 rounded-xl border border-slate-200/80 shadow-2xs">
  <button onClick={() => setLayoutMode('bento')} title="عرض كرت الشبكة">
    <LayoutGrid className="w-3.5 h-3.5" />
    <span className="hidden sm:inline">شبكة</span>
  </button>
  <button onClick={() => setLayoutMode('row')} title="عرض شريط طولي">
    <Rows3 className="w-3.5 h-3.5" />
    <span className="hidden sm:inline">شريط طولي</span>
  </button>
  <button onClick={() => setLayoutMode('ticket')} title="عرض تذكرة طبية">
    <Ticket className="w-3.5 h-3.5" />
    <span className="hidden sm:inline">تذكرة</span>
  </button>
</div>
```

---

## 3. Header Text Cleanup (Pure Arabic)

All parenthetical English phrases will be removed from:
1. `src/components/admin/LiveQueueBoard.tsx:306`:
   `قائمة الانتظار المباشرة (Live Waiting List)` $\rightarrow$ `قائمة الانتظار المباشرة`
2. `src/components/admin/LiveQueueBoard.tsx:343`:
   `شاشة انتظار المرضى (Customers Waiting List)` $\rightarrow$ `شاشة انتظار المرضى`
3. `src/components/admin/LiveQueueBoard.tsx:754`:
   `قائمة الانتظار (Customers Waiting List)` $\rightarrow$ `قائمة الانتظار`
