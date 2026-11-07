# Data Model: Public Booking Share Card

**Feature**: `033-public-booking-share-card`  
**Date**: 2026-11-06  
**Status**: Completed  

---

## 1. Entities & Types

### `PublicBookingShareProps`
Component properties contract for `src/components/admin/PublicBookingShareCard.tsx`.

```typescript
export interface PublicBookingShareProps {
  /** Optional custom CSS class name for container styling */
  className?: string;
  /** Initial collapsed state (defaults to false / expanded) */
  defaultCollapsed?: boolean;
}
```

---

## 2. Component Internal State

| Field | Type | Description |
|---|---|---|
| `copied` | `boolean` | Temporary flag set to `true` for 2000ms upon successful clipboard copy |
| `isCollapsed` | `boolean` | Controls whether the card is fully expanded or minimized to a single-line pill |
| `origin` | `string` | Resolved client-side origin (e.g. `https://portal.nutri-shift.com` or `http://localhost:3000`) |

---

## 3. Configuration & Constants Schema

```typescript
export interface PublicBookingRouteConfig {
  /** Relative web route for self-service public booking */
  publicBooking: string;
}

export interface AppointmentsConfigExtension {
  routes: PublicBookingRouteConfig;
}
```

---

## 4. Copy Dictionary Schema (`APPOINTMENTS_COPY`)

```typescript
export interface PublicBookingShareCopy {
  badge: string;
  title: string;
  note: string;
  copyLinkBtn: string;
  copiedFeedback: string;
  openPageBtn: string;
  shareWhatsappBtn: string;
  whatsappMessage: (url: string) => string;
}
```

---

## 5. State Lifecycle & Transitions

```
[Default: Expanded Card]
       │
       ├── (Click "نسخ الرابط") ────> [Copied State (2000ms)] ───> [Revert to "نسخ الرابط"]
       │
       ├── (Click "إرسال عبر واتساب") ─> [Open wa.me/?text=... in new tab]
       │
       ├── (Click "معاينة صفحة الحجز") ─> [Open /book in new tab]
       │
       └── (Click Collapse/Expand) ───> [Collapsed Pill State]
```
