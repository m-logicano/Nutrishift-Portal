# Research: 12-Hour View for Timing Across System

**Feature**: [spec.md](./spec.md)
**Status**: Completed

## Executive Summary

The Nutrishift portal currently displays time values in heterogeneous ways across admin and patient portals: some components use a local helper `formatSlotTime`, some slice strings as 24-hour military times (`14:30`, `14:00:00`), some use `toLocaleTimeString`, and others display raw database strings. This causes cognitive friction for patients and staff in Egypt/MENA where 12-hour notation (`2:30 م` / `2:30 PM`) is the clinical and societal standard.

This research establishes the architectural decisions, formatting standards, and migration plan to unify all time presentation across the application into a consistent, robust 12-hour view without impacting backend 24-hour / ISO storage.

---

## Technical Decisions

### Decision 1: Architecture and Location of the Formatting Utility

- **Decision**: Create a dedicated, pure formatting module at `src/lib/formatters/time.ts` with comprehensive unit tests in `test/time-formatter.test.ts`.
- **Rationale**:
  - `src/lib/timezone.ts` handles timezone anchoring (`Africa/Cairo`), date extraction, and Redis TTL calculations. Merging presentation-layer string transformations into it would violate Single Responsibility.
  - A dedicated formatter module can be imported safely in both Client Components (`'use client'`) and Server Components/Server Actions without pulling in server-specific modules or heavy dependencies.
  - Backward compatibility: We will re-export `formatSlotTime` from `ReceptionSlotGrid.tsx` pointing to the centralized utility so existing callers do not break.
- **Alternatives Considered**:
  - *Keep `formatSlotTime` inside `ReceptionSlotGrid.tsx` and import it everywhere*: Rejected because importing a heavy UI component containing React hooks and sub-components into server actions or other components causes bundle bloat and client-server dependency issues.
  - *Use external library (e.g. `date-fns` or `dayjs`)*: Unnecessary dependency overhead. Nutrishift already avoids date library bloat; time string transformation is lightweight and deterministic.

---

### Decision 2: Parsing and Formatting Engine (Deterministic vs Intl.DateTimeFormat)

- **Decision**: Implement a deterministic string parser and formatter for time-only strings (`HH:mm`, `HH:mm:ss`, and ISO datetime strings), combined with safe `Date` fallback.
- **Rationale**:
  - **Zero SSR/Client Hydration Mismatch**: `Intl.DateTimeFormat` with locale strings can produce subtle differences between Node.js server runtime (ICU data) and varied browser clients (e.g., narrow no-break space `\u202F` before `AM/PM` vs regular space `\u0020`, or `ص` vs `صباحاً`).
  - **Zero Timezone Drift on Time-Only Strings**: Constructing a `new Date("14:30")` or `new Date("1970-01-01T14:30:00")` interprets time in the runtime's local timezone. If the server is in UTC and client in UTC+2, time shifting or hydration errors occur. A deterministic parser directly maps hour `14` -> `2` and period `م` / `PM` with zero ambiguity.
  - **Extreme Performance**: String splitting and math is ~50x faster than instantiating `Intl.DateTimeFormat` instances on every render of 50+ slot buttons or queue table rows.
- **Alternatives Considered**:
  - *Use `Intl.DateTimeFormat('ar-EG-u-nu-latn')` for all strings*: Rejected due to cross-platform whitespace variance and invalid Date parsing for `HH:mm:ss` strings.

---

### Decision 3: Locale Representation & Numeral System

- **Decision**: Arabic locale uses Latin numerals (`0-9`) with Arabic period markers (`ص` for صباحاً / AM, `م` for مساءً / PM). English locale uses Latin numerals with `AM` / `PM`.
- **Rationale**:
  - All numbers in the Nutrishift design system (patient codes, queue numbers, amounts, EGP currency, and dates) consistently utilize Latin numerals with Arabic typography.
  - Latin numerals preserve mono-font alignment in tables, queue tokens, and slot buttons.
  - `ص` and `م` are the universal clinical and mobile convention in Egypt and the Arab world.
- **Alternatives Considered**:
  - *Eastern Arabic digits (`١`, `٢`, `٣`)*: Rejected because the entire admin portal uses Latin digits; mixing numeral sets creates visual discord and breaks tabular alignment.

---

### Decision 4: Range Formatting for Shifts and Clinic Hours

- **Decision**: Implement `formatTimeRange12h(start, end, locale)` returning `9:00 ص – 9:00 م` (or `9:00 AM – 9:00 PM`).
- **Rationale**:
  - Working hours are currently displayed in headers and summaries as `09:00 – 21:00`.
  - Transforming both endpoints to 12-hour format makes clinic working hours and practitioner shifts immediately comprehensible.
- **Alternatives Considered**:
  - *Leave working hours in 24-hour format*: Rejected because the user requirement explicitly mandates "12-h view for timing across system".

---

### Decision 5: Boundary & Error Handling Specifications

| Input | Locale `ar` | Locale `en` | Note |
|---|---|---|---|
| `"00:00"` / `"00:00:00"` | `12:00 ص` | `12:00 AM` | Midnight |
| `"12:00"` / `"12:00:00"` | `12:00 م` | `12:00 PM` | Noon |
| `"09:05"` / `"09:05:00"` | `9:05 ص` | `9:05 AM` | Zero-padded minute preserved |
| `"14:30:00"` | `2:30 م` | `2:30 PM` | Seconds omitted by default |
| `"2026-11-01T14:30:00+02:00"` | `2:30 م` | `2:30 PM` | ISO string parsed directly |
| `""` / `null` / `undefined` | `"—"` | `"—"` | Safe placeholder fallback |
| `"invalid"` | `"—"` | `"—"` | Never throws or returns `12:00 م` |

---

### Decision 6: Backend & Transport Invariance

- **Decision**: All storage formats and API contracts remain strictly 24-hour canonical (`HH:mm` or `HH:mm:ss`).
- **Rationale**:
  - ERPNext `Patient Appointment` doc requires `appointment_time` in 24-hour format.
  - Redis slot leasing keys use `slot:${practitionerId}:${date}:${time}`. Changing key structures would invalidate active locks and cause booking collision bugs.
  - Sorting appointments by time is trivial with `HH:mm:ss` (lexicographical string comparison).
  - Therefore, 12-hour conversion is purely a presentation layer responsibility.
