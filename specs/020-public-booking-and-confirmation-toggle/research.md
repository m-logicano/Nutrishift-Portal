# Phase 0: Architectural Research & Technical Decisions

**Feature**: `020-public-booking-and-confirmation-toggle`  
**Status**: Completed  

---

## Decision 1: Confirmation Status Persistence & Reception Toggle UX

### Context
In ERPNext Healthcare, `Patient Appointment` contains a custom field `custom_confirmation_status` (`'Confirmed' | 'Unconfirmed' | 'Declined'`).
In legacy `mdiprove-local`, appointments were marked as Confirmed (`is_confirmed = 1`) or Unconfirmed (`is_confirmed = 0`).
When a receptionist books an appointment at the front desk, the patient is either standing at the desk or on the phone, meaning attendance is almost always confirmed. However, sometimes receptionists register tentative requests that require a follow-up confirmation call.

### Decision
1. Add `isConfirmed?: boolean` (defaulting to `true`) to `ReceptionBookingInput` in `src/actions/admin.ts`.
2. Map `isConfirmed !== false` to `custom_confirmation_status = 'Confirmed'` and pass it into `bookAppointment(...)`.
3. In `QuickAppointmentDialog.tsx` and `QuickBookingForm.tsx`, add a modern Switch/Toggle:
   - State: `const [isConfirmed, setIsConfirmed] = useState(true);`
   - Label: `تأكيد الموعد فوراً (Confirmed Attendance)`
   - Checked visual: Emerald badge with `✓ مؤكد`
   - Unchecked visual: Yellow badge with `⏳ قيد التأكيد`
   - Subtitle/Hint: *"يظهر الموعد باللون الأحمر (مشغول) عند التأكيد، أو باللون الأصفر (قيد التأكيد) إذا لم يتم التأكيد بعد."*

---

## Decision 2: Public Booking Route & Authentication Configuration

### Context
`src/auth.config.ts` currently protects all portal routes (`/dashboard`, `/appointments`, etc.) by checking `if (!isLoggedIn) return false;`, which redirects unauthenticated visitors to `/login`.
The clinic needs a customer-facing public URL where anyone (prospective clients from Facebook/Instagram/TikTok ads, WhatsApp broadcast links, Google Business profile, or existing patients) can book an appointment directly.

### Decision
1. Place the public booking page at `/book` (`src/app/book/page.tsx` or `src/app/(portal)/book/page.tsx`).
2. In `src/auth.config.ts`, verify that `/book` is explicitly recognized as public:
   - Notice: `pathname.startsWith('/book')` is NOT matched by `isAdminRoute` or `isPortalRoute`, so it is allowed through publicly by default!
   - We will explicitly verify and whitelist `/book` in `auth.config.ts`.
3. The page will be rendered as a standalone, distraction-free, high-converting booking wizard with the clinic's luxury dark/gold aesthetic (`#C59B48` and `#0f172a`), Arabic RTL default, and an English language toggle.

---

## Decision 3: Patient Resolution & Creation for Public Unauthenticated Users

### Context
Public visitors do not have an active session or a known `patientId`. If a returning patient enters their phone number `01012345678`, the appointment must link to their existing ERPNext patient record. If a new prospective client books, a new patient record must be created seamlessly.

### Decision
1. Implement a specialized public booking server action: `publicBookAppointmentAction` in `src/actions/public-booking.ts`.
2. **Patient Lookup**:
   - Query ERPNext for an existing patient matching the normalized Egyptian phone number:
     ```typescript
     const existingPatient = await findPatientByPhone(normalizedPhone);
     ```
   - If found: Use `existingPatient.name` (`PAT-XXXXX`).
   - If not found: Create a new walk-in patient record in ERPNext with `patient_name`, `mobile`, `sex`, `customer_group = 'Individual'`, and generate a unique dummy portal email `patient-${normalizedPhone}@portal.nutri-shift.com`.
3. **Confirmation Status for Public Online Bookings**:
   - Public online bookings are set to `custom_confirmation_status: 'Unconfirmed'` (`pending` - Soft Yellow `#fef7e0`).
   - Reception staff will see the appointment in the `/admin/appointments` directory with status `قيد التأكيد ⏳`, allowing them to verify attendance or confirm upon advance deposit/payment.

---

## Decision 4: Slot Hold Strategy & Anti-Spam Protection for Public Users

### Context
Public endpoints are vulnerable to concurrent booking collisions (race conditions) and bot/spam submissions.

### Decision
1. **Public Slot Lease**:
   - Expose `acquirePublicSlotLeaseAction(practitionerId, date, slotStartTime, phone)` which creates an atomic Redis hold `slot:hold:{doctor}:{date}:{slot}` with a 120-second TTL.
   - The hold prevents other users (both reception and online visitors) from booking the same slot while the user is completing the form.
2. **Submission Idempotency Lock**:
   - In `publicBookAppointmentAction`, acquire an idempotency lock in Redis `public_lock:{phone}:{date}:{slot}` for 30 seconds to reject double-clicks or repeated submissions.
3. **Strict Validation**:
   - Full Zod schema validation: Egyptian mobile number format (`01[0125][0-9]{8}`), sanitized patient name (2-100 characters), valid practitioner ID, valid future date, and valid HH:mm time slot.
