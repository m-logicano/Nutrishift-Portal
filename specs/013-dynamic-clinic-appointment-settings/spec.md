# Feature Specification: Dynamic & Scalable Clinic Appointment Settings

**Feature Branch**: `013-dynamic-clinic-appointment-settings`  
**Created**: 2026-11-04  
**Status**: In Planning  
**Input**: Audit appointments and queue modules for hardcoded settings and make them dynamic, scalable, and compliant with Rule §2 (No Hardcoded Values) and Rule §1 (Fail Loud).

---

## 1. Context & Problem Statement

Following the dynamic refactoring of the clinic timezone formatter, an audit of the appointment desk, background jobs, and queue modules revealed several hardcoded values, magic numbers, and silent error traps:

1. **Hardcoded Pagination & Query Limits**:
   - `src/modules/admin/appointment-desk.ts`: `limit_page_length=100` hardcoded.
   - `src/modules/appointments/infrastructure/appointment.repo.ts`: `limit_page_length=200` hardcoded.
   - `src/modules/appointments/application/recalculate-queue.job.ts`: `limit_page_length=200` hardcoded.
   - `src/modules/appointments/application/process-no-shows.job.ts`: `limit_page_length=200` hardcoded.

2. **Hardcoded Fallback Durations & Constants**:
   - `duration: rec.duration ?? 30` scattered across `appointment-desk.ts`, `appointment.repo.ts`, `get-available-slots.action.ts`, and `queue.cache.ts` instead of dynamically sourcing from `clinicDefaults.defaultAppointmentDurationMinutes` with a centralized fallback constant.

3. **Hardcoded Magic Strings & Fallbacks**:
   - `practitionerName: rec.practitioner_name || 'طبيب استشاري'` (hardcoded Arabic string).
   - `patientName: patient.patient_name || 'عزيزي العميل'`.
   - Magic sorting index: `position_in_queue ?? 9999` in `recalculate-queue.job.ts`.

4. **Hardcoded Redis TTLs**:
   - Slot hold `90s`, queue state `60s`, doctor delay `300s`, alert dedup `21600s` inline in `queue.cache.ts`.

5. **Silent Error Absorption (Violating Rule §1: Fail Loud)**:
   - In `src/modules/admin/appointment-desk.ts`, `getAppointmentsList` catches fetch errors and returns `[]`. This hides ERPNext outages, network disconnects, or authentication failures, confusing staff with an empty table instead of an error alert.

---

## 2. Goals & Success Criteria

1. **Rule §2 (No Hardcoded Values) Compliance**:
   - All pagination limits, cache TTLs, and fallback durations are consolidated into `src/config/appointments.ts` and `src/config/queue.ts`.
2. **Dynamic Clinic Defaults Integration**:
   - Appointment durations and currency dynamically resolve from `getClinicDefaults()`, allowing multi-branch and operational configuration without code deployments.
3. **Domain Status Constants Alignment**:
   - Background jobs (`recalculate-queue.job.ts`, `process-no-shows.job.ts`) strictly import status constants (`ACTIVE_STATUSES`, `NO_SHOW_ELIGIBLE_STATUSES`) from `appointment.types.ts` rather than duplicating raw string arrays.
4. **Rule §1 (Fail Loud) Compliance**:
   - `getAppointmentsList` surfaces errors to callers/actions, allowing `AppointmentsDirectory` and `LiveQueueBoard` to display an error state rather than masking failures.

---

## 3. User Scenarios & Acceptance Criteria

### User Story 1 - Centralized Appointments Configuration (Priority: P1)
As a developer and sysadmin, I want all appointment limits, pagination thresholds, and cache tags declared in `src/config/appointments.ts`, so that system thresholds can be adjusted centrally.
- **AC 1.1**: `src/config/appointments.ts` exports `APPOINTMENTS_CONFIG` covering desk pagination, revalidation TTLs, and fallback defaults.
- **AC 1.2**: `getAppointmentsList` respects configurable `limit` and `pageSize` options.

### User Story 2 - Dynamic Queue Engine & Redis TTLs (Priority: P1)
As an infrastructure engineer, I want all Redis queue TTLs, lock expiries, and key prefixes centralized in `src/config/queue.ts`.
- **AC 2.1**: `src/config/queue.ts` exports `QUEUE_CONFIG` with configurable TTLs for slot holds, queue state, doctor delay, and alert deduplication.
- **AC 2.2**: `queue.cache.ts` and background jobs consume `QUEUE_CONFIG` with zero inline numeric literals.

### User Story 3 - Domain Status & Dynamic Duration Resolution (Priority: P1)
As a clinic administrator, I want appointment duration and status invariants to respect clinic defaults and domain definitions.
- **AC 3.1**: Appointment slots and desk views derive duration from `clinicDefaults.defaultAppointmentDurationMinutes` before falling back to `APPOINTMENTS_CONFIG.defaults.durationMinutes`.
- **AC 3.2**: `recalculate-queue.job.ts` and `process-no-shows.job.ts` consume `ACTIVE_STATUSES` and `NO_SHOW_ELIGIBLE_STATUSES` from `appointment.types.ts`.

### User Story 4 - Fail Loud on Appointment Fetch (Priority: P1)
As a receptionist, when the connection to ERPNext fails, I want to see an immediate error notification instead of an empty appointments table.
- **AC 4.1**: `getAppointmentsList` throws typed errors on unhandled API failures.
- **AC 4.2**: `getAppointmentsListAction` catches the failure, logs it server-side, and returns `{ success: false, error: ... }` to display a toast/banner in `AppointmentsDirectory`.
