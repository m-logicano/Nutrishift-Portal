# Data Model: Multi-Layout Queue Cards & Layout Switcher

**Feature**: `012-multi-layout-queue-cards`  
**Date**: 2026-11-04  
**Target Surface**: `http://localhost:3001/admin/queue`

---

## 1. Types & Entities

### 1.1 `QueueViewLayout`
```typescript
export type QueueViewLayout = 'bento' | 'row' | 'ticket';

export const QUEUE_VIEW_STORAGE_KEY = 'nutrishift_queue_view_layout';
export const DEFAULT_QUEUE_VIEW_LAYOUT: QueueViewLayout = 'bento';
```

### 1.2 Unified Card Props Interface
All 3 card components (`QueuePatientCard`, `QueueRowStripCard`, `QueueSplitTicketCard`) implement the identical interface:

```typescript
export interface QueuePatientCardProps {
  appt: TodayAppointmentItem;
  rank: number;
  isFirst: boolean;
  timing: QueueCardTimingData;
  onAdmit: (id: string) => void;
  onFinish: (id: string) => void;
  onNoShow: (id: string) => void;
  onCheckIn?: (id: string) => void;
  onPatientClick?: (patientId: string, appointmentId: string) => void;
  onConfirmationToggle?: (id: string, currentStatus: ConfirmationStatus) => void;
  canManageConfirmation?: boolean;
  isPending: boolean;
  actionTarget: string | null;
}
```

---

## 2. Invariants & Rules

1. **Card Interoperability**:
   Any card component can be swapped at runtime without re-fetching data or recalculating timing telemetry.
2. **Persistence Guarantee**:
   User choice is saved immediately to `localStorage`. If `localStorage` is empty or disabled, defaults to `'bento'`.
3. **No Layout Shift**:
   Transition between layouts is instant and client-side via React state.
