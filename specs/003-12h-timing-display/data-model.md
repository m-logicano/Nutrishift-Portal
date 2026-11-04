# Data Model: 12-Hour View for Timing Across System

**Feature**: [spec.md](./spec.md)
**Status**: Completed

## Overview

The 12-hour timing feature is a presentation-layer capability. The canonical data models (stored in ERPNext Doctypes, Redis caches, and PostgreSQL tables) remain untouched as 24-hour time strings or ISO timestamps. This document details the presentation interfaces, formatting options, and transformation contracts.

---

## TypeScript Interfaces & Types

### 1. `TimeFormatOptions`

Configuration options passed to formatting functions:

```typescript
export interface TimeFormatOptions {
  /**
   * Target locale for period markers ('ar' | 'en' | string).
   * Defaults to 'ar'.
   * 'ar', 'sa', 'eg', 'ae' resolve to Arabic ('ص' / 'م').
   * All other locales resolve to English ('AM' / 'PM').
   */
  locale?: string;

  /**
   * If true, pads hours 1-9 with a leading zero (e.g. '09:30 ص' instead of '9:30 ص').
   * Defaults to false (natural readable format).
   */
  padZero?: boolean;

  /**
   * If true, includes seconds in the formatted output (e.g. '02:30:45 م').
   * Defaults to false.
   */
  showSeconds?: boolean;

  /**
   * Fallback string to return if input is null, undefined, empty, or unparseable.
   * Defaults to '—'.
   */
  fallback?: string;
}
```

### 2. `ParsedTimeParts`

Internal structure returned by the deterministic parser:

```typescript
export interface ParsedTimeParts {
  /** 24-hour hour value (0–23) */
  rawHours: number;
  /** Minutes (0–59) */
  rawMinutes: number;
  /** Seconds (0–59) */
  rawSeconds: number;
  /** 12-hour display hour (1–12) */
  hours12: number;
  /** Whether the time is in the afternoon/evening (>= 12:00) */
  isPM: boolean;
  /** Localized period indicator ('ص' | 'م' or 'AM' | 'PM') */
  period: 'ص' | 'م' | 'AM' | 'PM';
  /** Zero-padded minutes string (e.g. '05', '30') */
  minutesStr: string;
  /** Zero-padded seconds string (e.g. '00', '45') */
  secondsStr: string;
}
```

### 3. `TimeRangeFormatOptions`

Options for formatting start-to-end time ranges (e.g. working hours):

```typescript
export interface TimeRangeFormatOptions extends TimeFormatOptions {
  /**
   * Separator string between start and end times.
   * Defaults to ' – ' (en-dash with spaces).
   */
  separator?: string;
}
```

---

## Affected Presentation Entities

The following UI entity views and view-models consume the 12-hour presentation format:

| Entity / View Model | Field | Underlying Format | Displayed Format |
|---|---|---|---|
| `TodayAppointmentItem` | `appointmentTime` | `"14:30:00"` / `"14:30"` | `2:30 م` / `2:30 PM` |
| `Slot` | `startTime` | ISO (`"2026-11-01T14:30:00+02:00"`) | `2:30 م` / `2:30 PM` |
| `ClinicDefaults` | `workingHoursStart`, `workingHoursEnd` | `"09:00"`, `"21:00"` | `9:00 ص – 9:00 م` |
| `WorkingWindow` | `fromTime`, `toTime` | `"10:00"`, `"16:00"` | `10:00 ص – 4:00 م` |
| `ReceiptData` | `time` | Generated 12-h string | `2:30 م` / `2:30 PM` |
| `LateArrivalAppointment` | `appointmentTime` | `"14:30:00"` | `2:30 م` / `2:30 PM` |
| `NotificationTemplateData` | `startTime` | `"14:30"` | `2:30 م` / `2:30 PM` |

---

## Validation & Invariant Rules

1. **Storage Immutability**: No database column, ERPNext payload, or Redis cache key will store 12-hour strings. Storage is always 24-hour ISO or `HH:mm[:ss]`.
2. **Deterministic Fallback**: If an invalid or unparseable time string (e.g. `"foo"`, `""`, `null`) is passed, the formatter must return `"—"` and never crash or default to `12:00`.
3. **Leading Zero Preservation in Minutes**: Minutes must always be 2 digits (e.g. `2:05 م`, not `2:5 م`).
4. **Hour 12 Semantics**:
   - `00:00` -> `12:00 ص` / `12:00 AM`
   - `12:00` -> `12:00 م` / `12:00 PM`
   - `13:00` -> `1:00 م` / `1:00 PM`
