# Phase 0: Research & Technical Decisions

**Feature**: Centralized Patient Profile Link Component  
**Branch**: `088-patient-profile-link`  
**Date**: 2026-11-22  

---

## 1. Event Propagation in Clickable Containers (Tables & Cards)

### Context & Challenge
Multiple tables (e.g., `PatientDirectoryTable`, `AppointmentsDirectory`) and cards have container-level `onClick` handlers (such as `router.push(...)` or opening a modal). When an operator clicks on a patient's name to open their profile in a new tab, the event must not bubble up to the parent container, which would cause an unwanted navigation or modal popup in the current window.

### Decision
`PatientProfileLink` will provide an integrated `onClick` handler that executes `e.stopPropagation()` by default (configurable via `stopRowPropagation?: boolean = true`), while still allowing custom `onClick` callbacks to be passed.

### Alternatives Considered
- *Manual stopPropagation at every call site*: Fragile, violates DRY, and risks forgetting it in new views.
- *Window.open via button*: Loses standard HTML anchor semantics (cannot middle-click, right-click "Copy Link Address", or inspect URL). Native `<Link>` / `<a>` with `target="_blank"` and `e.stopPropagation()` is superior for accessibility and UX.

---

## 2. Centralized Route Configuration

### Context & Challenge
Constitution Principle II mandates: "No magic strings, numbers, API endpoints, timeouts, status labels, or hardcoded thresholds are permitted inline."
Currently, some components format the patient profile URL inline as `/admin/patients/${patientId}` while others use `/admin/patients/${encodeURIComponent(patientId)}`.

### Decision
Add a single canonical route generator function to `PATIENT_PROFILE_CONFIG.routes` in `src/config/patient-profile.ts`:
```typescript
profile: (patientId: string): string =>
  `/admin/patients/${encodeURIComponent(patientId.trim())}`,
```
All components, including `PatientProfileLink`, will consume this centralized function.

### Alternatives Considered
- *Hardcoding in component*: Direct violation of Constitution Principle II.
- *Using a new routes configuration file*: `src/config/patient-profile.ts` already houses `PATIENT_PROFILE_CONFIG.routes` (`patientsDirectory`, `bookAppointment`, `uploadDocument`), making it the authoritative domain home.

---

## 3. Graceful Fallbacks & Display Modes

### Context & Challenge
Across various entities (appointments, invoices, assessments, care tasks), patient representation varies:
- Some have both `patientId` and `patientName`.
- Some have `patient_name` or `customer_name` or only `patient`.
- Some display rich layouts (e.g., bold name + avatar or phone pill).

### Decision
`PatientProfileLink` will support:
1. `patientId: string` (required to form link; if absent/empty, renders children or name as inert text with a warning log, avoiding broken `href`).
2. `patientName?: string | null` (rendered by default when provided).
3. `children?: React.ReactNode` (takes precedence when custom layout/JSX is provided).
4. `showIcon?: boolean` (defaults to `false`; renders `ExternalLink` icon when explicit visual indicator is desired).
5. Automatic fallback: `children ?? patientName ?? patientId`.

### Alternatives Considered
- *Strict children-only*: Requires boilerplate at every call site.
- *Strict name-only*: Prevents custom wrapping in badges or avatars. Supporting both provides maximum flexibility while keeping standard usage one-line simple.

---

## 4. Accessibility and Security Best Practices

### Decision
- **Security**: Must always include `rel="noopener noreferrer"` alongside `target="_blank"` to protect against reverse tab-nabbing vulnerabilities.
- **Accessibility**: Include standard `title` and `aria-label` describing the destination (e.g. `فتح ملف المريض: أحمد محمد` or `Open patient profile: أحمد محمد`).
- **Styling**: Provide sensible defaults (`hover:underline text-slate-900 hover:text-emerald-700 transition-colors cursor-pointer`) while merging consumer-provided `className` via `cn()`.
