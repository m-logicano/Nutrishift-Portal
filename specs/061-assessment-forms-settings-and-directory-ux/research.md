# Research & Architectural Decisions: Assessment Forms Settings, Seeded Rules, Internal/External Forms & Directory UX Overhaul

**Feature**: `061-assessment-forms-settings-and-directory-ux`  
**Date**: 2026-11-12  
**Status**: Phase 0 Complete — Updated with WhatsApp Dual-Pathway & DB Postponement Boundary

---

## 1. Root Cause Analysis of Current UX & Multi-Form Gaps

### 1.1 Why `"جاهز للإرسال"` Appeared Incorrectly on Every Row
- `AppointmentsDirectory.tsx` (`src/components/admin/AppointmentsDirectory.tsx:1142-1148`) mounts `<AssessmentLinkActions variant="inline" appointmentId={appt.id} patientId={appt.patientId} patientName={appt.patientName} patientPhone={appt.patientPhone} />` **without** `dispatchStatus` or `submittedAssessmentId`.
- `getAppointmentsList()` and `getTodayAppointments()` (`src/modules/admin/appointment-desk.ts`) never query `appointment_assessment_dispatches` or `patient_assessments`.
- Inside `AssessmentLinkActions.tsx`, `initialStatus` defaults to `'pending'`, which maps to `assessmentsCopyAr.dispatch.statuses.pending` (`"جاهز للإرسال"`). As a result, completed (`Closed`), cancelled, and already-submitted appointments all falsely displayed `"جاهز للإرسال"`.
- In `src/app/admin/patients/[id]/page.tsx:21`, `<PatientAppointmentsList appointments={appointments} />` was rendered without passing `patientId`, `patientName`, `patientPhone`, or `dispatchesByAppointment`.

### 1.2 Phone Normalization Fragmentation & Ad-hoc `wa.me` URL Scatter
- **6 independent phone normalization implementations** existed across the codebase (`AssessmentLinkActions.tsx`, `PatientQuickCardModal.tsx`, `AppointmentsCalendarView.tsx`, `ReceiptPrintModal.tsx`, `CareSessionCard.tsx`, `CareTaskCard.tsx`, `public-booking.validator.ts`).
- Some functions normalize TO local (`201X` → `01X`), others normalize TO E.164 (`01X` → `201X`), and some slice leading zeroes without validating Egyptian prefixes.
- `wa.me` base URL string (`"https://wa.me/"`) was hardcoded in 8+ component files, violating Constitution Principle II (No Hardcoded Values).

### 1.3 Manual WhatsApp Pathway Gated Behind Automatic Failure
- In `AssessmentLinkActions.tsx` (L220, L305), the manual `wa.me` link was only rendered if `status === 'skipped_no_provider' || status === 'failed'`.
- Receptionists and coordinators had no way to choose the manual pathway directly when they preferred to send via WhatsApp Web/Desktop.
- When `dispatchAssessmentLinkAction` threw because MariaDB pool was unavailable outside the test runner, the component crashed or showed an unhandled error rather than offering the manual link.

### 1.4 Duration Mismatch in Confirmation Panels
- `QuickAppointmentDialog.tsx` L473 read `selectedEffectiveItem?.effective_duration_minutes` instead of `res.durationMinutes` returned by the server.
- `QuickBookingForm.tsx` (`buildQuickBookingFormSuccessData`) used `params.totalDurationMinutes` instead of `res.durationMinutes`.
- As a result, bookings with persisted duration adjustments showed local pre-booking estimates on the success screen.

---

## 2. Architectural Decisions

### Decision 1: Confirmation Indicator + Action Popover in `AppointmentsDirectory.tsx`
- **Choice**: Keep the confirmation column ultra-compact (`~56px`) displaying a single circular icon button (`32x32` px / `w-8 h-8 rounded-full`) with:
  - **Confirmed**: emerald background/border + checkmark icon (`Check` from `lucide-react`), native/accessible hover tooltip `"مؤكد — الحضور مؤكد"` (`title` + Radix/CSS tooltip).
  - **Unconfirmed (`Pending`)**: amber background/border + clock icon (`Clock` from `lucide-react`), hover tooltip `"قيد التأكيد — بانتظار تأكيد الموعد"`.
  - Clicking toggles a compact floating popover (Radix `DropdownMenu` already installed via `@radix-ui/react-dropdown-menu` `^2.2.1` in `package.json`) with:
    - Confirm action (`APPOINTMENTS_COPY[locale].directoryConfirmation.confirmActionBtn`, shown when unconfirmed)
    - Unconfirm action (`APPOINTMENTS_COPY[locale].directoryConfirmation.unconfirmActionBtn`, shown when confirmed)
    - Cancel appointment action (`APPOINTMENTS_COPY[locale].directoryConfirmation.cancelActionBtn`, shown for non-terminal appointments)
- **Rationale**: Reuses existing tested copy keys from `test/modules/appointments/directory-confirmation-actions.test.ts` and saves horizontal table space.

### Decision 2: Shared Multi-Form Modal Trigger (`AppointmentAssessmentsTrigger` & `AppointmentAssessmentsModal`)
- **Choice**: Create reusable widget components in `src/components/assessments/`:
  - `AppointmentAssessmentsTrigger.tsx`: Compact `"نماذج التقييم"` button with dynamic progress badge (`completed/total`) and color state:
    - `total === 0`: neutral slate (`نماذج التقييم` + subtle `0` badge — zero fake `"جاهز للإرسال"`!)
    - `completed === 0 && total > 0`: amber/sky indicator (`0/N` + sent vs unsent indicator)
    - `0 < completed < total`: blue/sky partial progress (`K/N`)
    - `completed === total && total > 0`: emerald complete indicator (`N/N ✓`)
  - `AppointmentAssessmentsModal.tsx`: Controlled Radix `Dialog` (`@/components/ui/dialog`) organized into:
    1. Header: Patient name/ID, Appointment ID/date, progress bar + `K/N` summary.
    2. **Requires Filling (`بانتظار التعبئة`)**: Card list where each form displays localized title, platform badge (`داخلي` vs `Fillout / خارجي`), assignment source, truthful dispatch state badge (`pending` -> `"لم يُرسل بعد"`, `sent`, `partial`, `skipped_no_provider`, `failed`), last sent timestamp / failure reason, **Copy URL**, **Open Form**, and **WhatsAppSendButton** for sending/resending.
    3. **Completed (`النماذج المكتملة`)**: Card list where each completed form displays localized title, `submittedAt`, review status (`Submitted`, `In_Review`, `Conflict`, `Approved`), and **View / Review Assessment** link.
    4. **Request / Assign Additional Form (`طلب / إضافة نموذج تقييم`)**: Select dropdown of active catalog forms + action buttons.
- **Rationale**: Replaces crowded inline buttons with a truthful, scalable container.

### Decision 3: Reusable Dual-Pathway `WhatsAppSendButton` Component
- **Choice**: Create `src/components/communications/WhatsAppSendButton.tsx`:
  - Offers **both manual (wa.me link) AND automatic (server action dispatch)** side-by-side.
  - When `onAutoSend` is provided: renders a dropdown or button group with "⚡ إرسال تلقائي" (Server Action) and "🔗 فتح في واتساب" (`wa.me` with pre-filled message).
  - When `onAutoSend` is omitted: renders a direct `wa.me` button (used in patient cards, receipts, calendar, etc.).
  - Supports shapes (`default`, `pill`, `compact`, `icon` with hover tooltip) and sizes (`default`, `sm`, `lg`, `icon`).
  - Provides inline states: idle, sending (spinner), success feedback ("تم الإرسال"), error feedback ("تعذر الإرسال — استخدم الرابط اليدوي").
- **Rationale**: Adheres to SOLID (Single Responsibility: WhatsApp sending is decoupled from assessment business logic). Allows reusability across all 14+ UI surfaces.

### Decision 4: Centralized Phone & WhatsApp URL Infrastructure
- **Choice**:
  - `src/lib/phone/phone-utils.ts`:
    - `toWhatsAppE164(raw: string): string | null` — Canonical international format without `+` (e.g., `201012345678`). Handles Egyptian prefixes `01X`, `201X`, `002X`. Fails loud on invalid numbers.
    - `toEgyptianLocal(raw: string): string` — Canonical local format `01XXXXXXXXX`.
  - `src/lib/whatsapp/url-builder.ts`:
    - `buildWhatsAppUrl(phone: string, message?: string): string` — Uses `WHATSAPP_CONFIG.waBaseUrl` from `src/config/communications.ts`.
  - Centralized config in `src/config/communications.ts`:
    ```typescript
    export const WHATSAPP_CONFIG = {
      waBaseUrl: 'https://wa.me',
      defaultCountryCode: '20',
    } as const;
    ```
- **Rationale**: Constitution Principle II (No Hardcoded Values) and Principle V (SOLID). Single source of truth for all phone normalization and WhatsApp links.

### Decision 5: Postponement of Database Changes (The "2 DB Things Held for Review")
- **Choice**:
  - **DB Item 1**: MariaDB local provisioning (`nutrishift_portal` on 3307, migrations `034`, `035`) is **held for separate review**.
  - **DB Item 2**: Architecture decision on dedicated MariaDB vs ERPNext / PostgreSQL schema storage is **held for separate review**.
  - **Implementation Boundary for this Phase**:
    - ZERO code in this phase shall require or execute local MariaDB migrations.
    - All server actions (`dispatchAssessmentLinkAction`, etc.) MUST operate with a **resilient fail-safe wrapper**:
      - `buildPersonalizedAssessmentUrl` is purely deterministic (computed in memory from `appointmentId`, `patientId`, `patientName`, `patientPhone`, and `ASSESSMENT_CONFIG.filloutBaseUrl`). It requires ZERO database calls!
      - If MariaDB pool is null or queries throw (DB unavailable), the action catches the error and returns `{ success: false, error: 'Database ledger currently in review', recoverable: true, assessmentUrl }`.
      - The UI never crashes; it immediately offers the deterministic URL, the Copy action, and the manual `wa.me` pathway!
- **Rationale**: Direct user instruction ("all thing except 2 db thing keep it for more review check other fixes"). Decouples client-side UX fixes and resilience from database infrastructure decisions.

---

## 3. Alternatives Considered and Rejected

| Decision | Alternative Considered | Why Rejected |
|---|---|---|
| Dual WhatsApp Pathway | Gate `wa.me` behind auto-send failure | Restricts operator flexibility; forces an artificial network failure before allowing manual WhatsApp send |
| Reusable WhatsApp Button | Extend `AssessmentLinkActions` to non-assessment screens | Violates SRP; `AssessmentLinkActions` contains clinical assessment URLs and statuses that have nothing to do with receipts or patient quick cards |
| Phone Normalization | Leave existing 6 inline implementations | High regression risk; fragmented behavior across Egyptian vs international numbers; violates Principle II |
| Server Action Error Handling | Let MariaDB throws propagate as 500 errors | Crashes UI when DB is offline; violates Constitution Principle I (Fail Loud with Graceful Operational Recovery) |
| Database Provisioning | Run MariaDB migrations 034-035 now | User explicitly requested keeping the 2 DB topics for further architectural review |
