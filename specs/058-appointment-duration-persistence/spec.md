# Feature Specification: Accurate Appointment Duration Persistence & Slot Availability

**Feature Branch**: `058-appointment-duration-persistence`

**Created**: 2026-11-12

**Status**: Draft

**Input**: User description: "Persist custom and doctor-overridden appointment durations accurately so that 15-minute, 10-minute, and multi-service appointments never expand to 30 minutes, block adjacent available slots, lose duration on reschedule, or display raw service codes in conflict popovers."

## User Scenarios & Testing *(mandatory)*

### User Story 1 - Preserve Booked Duration & Keep Adjacent Slots Bookable (Priority: P1)

When receptionists, doctors, or patients book an appointment whose service duration differs from the clinic's fallback consultation duration (such as a 15-minute nutrition consultation, a 10-minute first follow-up, or a combined multi-service visit totaling 25 minutes), the system must preserve that exact calculated duration in the scheduling backend and reflect that true time span in slot availability. As a result, a 15-minute appointment booked at 1:45 AM occupies only 1:45 AM–2:00 AM, leaving the 2:00 AM slot open, unconflicted, and successfully bookable by the next patient.

**Why this priority**: Incorrectly expanding 10- or 15-minute appointments into 30-minute blocks halves practitioner booking capacity, causes false conflict warnings on free slots, and directly prevents reception and patients from booking valid adjacent appointments.

**Independent Test**: Can be fully tested by booking a 15-minute visit at 1:45 AM for a practitioner configured with a 15-minute service override (while the generic consultation type defaults to 30 minutes), refreshing availability for that same practitioner and date, confirming the 1:45 AM slot shows 15 minutes (1:45 AM–2:00 AM) and the 2:00 AM slot shows as available, and successfully completing a second booking at 2:00 AM.

**Acceptance Scenarios**:

1. **Given** a practitioner offers a 15-minute consultation while the default consultation category uses 30 minutes, **When** a receptionist books the 15-minute consultation at 1:45 AM, **Then** the saved appointment records a 15-minute duration (1:45 AM–2:00 AM) and does not silently revert to 30 minutes.
2. **Given** a 15-minute appointment is booked at 1:45 AM with zero post-visit buffer, **When** anyone views available slots for that practitioner on that date, **Then** the 1:45 AM slot is blocked for 15 minutes and the 2:00 AM slot is shown as free and bookable without conflict notices.
3. **Given** a 15-minute appointment already exists at 1:45 AM in the scheduling backend, **When** a receptionist or patient submits a booking for 2:00 AM on the same practitioner and date, **Then** both the portal and the scheduling backend accept and persist the 2:00 AM appointment without raising a false time-overlap error.
4. **Given** a practitioner offers a 10-minute follow-up service booked at 1:45 AM on a 15-minute slot grid, **When** availability is loaded, **Then** the booked interval reflects 10 minutes (1:45 AM–1:55 AM) and the 2:00 AM slot remains open and bookable.
5. **Given** a receptionist books multiple services in one appointment whose total resolved duration is 25 minutes (or 45 minutes), **When** the appointment is saved and availability reloads, **Then** the saved appointment and slot availability both reflect the exact summed duration (25 or 45 minutes) rather than falling back to 30 minutes.

---

### User Story 2 - Fail-Loud Duration Provisioning & Consistent Read Paths Across Operations (Priority: P2)

Across rescheduling, multi-day availability ranges, reception directories, live patient queues, patient quick cards, public booking confirmations, and doctor shift utilization telemetry, every view and action must read and preserve the authoritative persisted appointment duration rather than falling back to stale defaults or compensating for corrupted records via mutable current catalog settings. If required scheduling backend duration metadata cannot be written or verified, or differs from the expected duration after creation, the system must surface an explicit error instead of silently accepting a 30-minute corruption.

**Why this priority**: Fixing only the initial slot grid while leaving rescheduling, queue countdowns, confirmation responses, or silent backend drops unaddressed perpetuates inconsistent durations across clinic workflows and re-introduces 30-minute expansion when an appointment is rescheduled.

**Independent Test**: Can be tested by: (a) attempting to write an appointment when duration persistence metadata is missing/misconfigured and verifying a loud, actionable failure is surfaced; (b) rescheduling an existing 15-minute appointment to a new time and verifying the new appointment preserves 15 minutes (not 30); and (c) checking directory, live queue, patient quick card, multi-day range availability, and public booking confirmation outputs all report 15 minutes consistently.

**Acceptance Scenarios**:

1. **Given** the scheduling backend lacks required custom duration metadata or overwrites the submitted duration on save, **When** a booking or reschedule is attempted, **Then** the system detects the discrepancy and surfaces an explicit error (and prevents an unverified wrong-duration record from masquerading as valid) instead of silently succeeding with 30 minutes.
2. **Given** an existing 15-minute (or 25-minute multi-service) appointment, **When** staff reschedules it to another open slot, **Then** slot availability for the target time evaluates against 15 minutes (not 30) and the rescheduled appointment persists 15 minutes alongside its captured service and pricing snapshot.
3. **Given** a patient books online or via reception quick booking for a practitioner whose customized service duration is 15 minutes, **When** booking succeeds, **Then** the returned confirmation details report the effective 15-minute duration rather than the un-overridden base catalog duration.
4. **Given** reception opens multi-day range views, the appointments directory, live queue wait-time tracking, or practitioner shift telemetry, **When** durations are computed for booked visits, **Then** every view uses the persisted authoritative appointment duration snapshot rather than defaulting to 30 minutes or silently masking corrupted records with mutable catalog overrides.

---

### User Story 3 - Human-Readable Service Labels in Slot Conflict Details (Priority: P3)

When a receptionist hovers over an occupied or partially overlapping slot in the booking grid, or inspects conflict warnings, the conflict popover displays the clear, human-readable localized service name (for example, "كشف تغذية" for a single service or the combined service summary for multi-service appointments) along with the accurate visit duration, instead of displaying raw internal billing item codes.

**Why this priority**: Displaying raw internal codes forces reception staff to memorize billing identifiers to understand why a slot is busy, whereas displaying the localized service title and accurate duration improves clarity at a glance.

**Independent Test**: Can be tested by booking a consultation using an item whose internal identifier differs from its localized display name, hovering over the occupied slot in the quick booking grid, and verifying the conflict popover shows the localized service title and exact booked duration.

**Acceptance Scenarios**:

1. **Given** an appointment was booked for a service whose internal code differs from its localized Arabic display name, **When** a receptionist opens the conflict popover for that time window, **Then** the conflict card displays the localized human-readable service name and the actual booked duration in minutes.
2. **Given** a multi-service appointment occupies a slot, **When** a receptionist inspects the conflict popover for that slot, **Then** the conflict card presents the friendly service label(s) and total booked duration rather than displaying only an unformatted internal code.

---

### Edge Cases

- **Adjacent Back-to-Back Bookings with Zero Buffer**: When a 15-minute appointment at 1:45 AM ends at 2:00 AM and doctor buffer is 0 minutes, a second booking starting at 2:00 AM has zero overlap (`1:45–2:00` vs `2:00–2:15`) and must be allowed by both portal conflict checking and backend validation.
- **Short Visits Plus Non-Zero Buffer**: When a 10-minute appointment starts at 1:45 AM (`1:45–1:55`) and practitioner buffer is 10 minutes (`effective end = 2:05`), the 2:00 AM slot overlaps the buffer window and is correctly reported as blocked with the true `10 min + 10 min buffer` explanation rather than a phantom 30-minute visit.
- **Appointment Longer Than Default (e.g., 45- or 60-minute VIP/Multi-Service)**: Longer custom or combined durations must also persist faithfully without being truncated down to the 30-minute consultation-type default.
- **Historical Legacy Appointments Created Without Custom Duration Snapshot**: Existing historical records in the scheduling backend created before custom duration fields were provisioned may still carry legacy 30-minute values without custom duration metadata; reading them must remain deterministic and non-crashing while flagging missing snapshot provenance cleanly rather than fabricating current catalog durations for historical visits.
- **Custom Service Without Match in Live Catalog (Retired or Renamed Service)**: If an appointment references a retired service code whose catalog entry no longer exists, reading the appointment must still honor its persisted snapshot duration and stored label cleanly.
- **Backend Provisioning Drift**: If custom fields required for duration and snapshot persistence are not installed in a fresh or reset scheduling backend environment, an automated provisioning/verification check catches and fixes or fails loudly before production bookings silently lose duration accuracy.

## Requirements *(mandatory)*

### Functional Requirements

- **FR-001**: System MUST persist the exact resolved visit duration in minutes (covering practitioner overrides, service-specific durations, and summed multi-service durations, enforcing `>= 1` minute for schedulable bookings prior to persistence) durably in the scheduling backend on every new booking and reschedule, never allowing backend category defaults (such as a 30-minute consultation type default) to overwrite or inflate the effective occupancy window.
- **FR-002**: Scheduling backend overlap and time-window enforcement MUST honor each appointment's true resolved start and end time (derived from its actual booked duration), so that booking a slot immediately following a shorter-than-default visit (e.g., 2:00 AM after a 15-minute visit at 1:45 AM) succeeds in both the portal and the scheduling backend.
- **FR-003**: Slot availability and conflict-detection calculations for single-day and multi-day date ranges MUST read each existing appointment's persisted authoritative duration (with explicit snapshot precedence) so occupied intervals and conflict boundaries match what was actually booked.
- **FR-004**: Rescheduling workflows MUST preserve the original appointment's authoritative persisted duration, service selection, and pricing/duration snapshot both during target-slot conflict validation and when creating the rescheduled appointment record.
- **FR-005**: Downstream operational views — including reception appointment directory, live clinic queue countdowns, patient quick cards, patient portal upcoming appointments & reschedule widget, practitioner shift utilization telemetry, and booking confirmation responses (both reception and public online booking) — MUST consume and return the authoritative persisted/resolved duration consistently without silently substituting fallback defaults or mutable current catalog durations over persisted facts.
- **FR-006**: System MUST fail loudly with an explicit, actionable error whenever required duration-persistence metadata is missing/unprovisioned during verification or when the scheduling backend returns a persisted duration or end window incompatible with the submitted booking duration; post-create persistence verification and compensatory rollback MUST run immediately after record creation and before mutating counters, package quotas, notifications, or cancelling the source appointment during reschedule.
- **FR-007**: An idempotent setup and verification mechanism MUST exist to provision and validate all required appointment duration and snapshot metadata extensions in the scheduling backend without mutating core vendor schemas or breaking vendor upgrades.
- **FR-008**: Slot conflict popovers and occupied-interval summaries MUST display human-readable localized service labels derived from the captured appointment snapshot or catalog metadata rather than raw internal service codes.

### Key Entities *(include if feature involves data)*

- **Appointment Record (Scheduling Backend)**: Represents a booked patient visit at a start date/time with both vendor compatibility fields and non-destructive extension fields holding authoritative booked duration, primary service identifier, and immutable price/service/duration breakdown snapshot.
- **Service Catalog & Practitioner Override**: Represents each bookable clinical service (base duration and localized names) together with doctor-specific duration and fee customizations active at booking time.
- **Booked Interval & Conflict Detail**: Represents an occupied time range (`start` to `end`), authoritative visit duration, patient details, status, and human-readable service display label used to compute available grid slots and render conflict tooltips.
- **Duration Snapshot Breakdown**: Structured per-service snapshot captured on the appointment at booking/rescheduling time recording service code, localized name, individual duration, and price so historical appointments remain immune to later catalog changes.

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: Booking any 10-minute, 15-minute, or non-30-minute multi-service appointment persists the exact intended duration in 100% of verified bookings, with 0 occurrences of silent expansion or truncation to 30 minutes.
- **SC-002**: After booking a 15-minute visit at `HH:45` (zero buffer), the adjacent `HH+1:00` slot appears as `available` in slot availability responses and completes a subsequent booking end-to-end with 0 false overlap rejections.
- **SC-003**: Rescheduling a 15-minute or multi-service appointment preserves 100% duration fidelity across both conflict evaluation and the newly created appointment record.
- **SC-004**: All appointment duration displays and calculations (slot grid, conflict popover, multi-day range calendar, reception directory, live queue timer, quick patient card, patient portal upcoming appointments & reschedule widget, booking confirmation, and doctor shift telemetry) agree on the exact same duration in minutes for any newly booked appointment.
- **SC-005**: 100% of conflict popovers for catalog-backed appointments display localized friendly service labels instead of raw internal billing codes (except where a legacy record has no resolvable localized name).
- **SC-006**: Simulated or live backend misconfiguration where required duration metadata is absent or overwritten fails loudly with an explicit error instead of silently returning success with an altered duration.

## Assumptions

- Extending the scheduling backend strictly through non-destructive custom metadata extensions and standard master-data configuration (without altering vendor core field schemas or property overrides on core fields) is required for long-term upgrade safety.
- Pre-existing historical test or clinic appointments created prior to provisioning custom duration metadata will not automatically retroactively guess durations from mutable current catalog overrides at read time; any pre-existing test appointments on specific dates can be cleanly handled or backfilled explicitly as part of rollout verification.
- Clinic working-hour slot grid raster stays configurable (currently 15 minutes), and appointments shorter than the raster (such as 10 minutes) still follow the overlap rule (`[start, end + buffer)`) without blocking adjacent raster slots that start at or after `end + buffer`.
