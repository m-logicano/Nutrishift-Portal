# Implementation Plan: 032 - Appointment Overlap Resolution & Reception Financial UX

## Summary
Resolve ERPNext 417 OverlapError when booking appointments with customized durations (e.g. 15-minute consultation) by ensuring the ERPNext `Appointment Type` matches the exact duration. Additionally, refine reception booking UI spacing around the summary card, enhance labels in the financial section, modernize the discount selection row, and update the net payable badge to "المبلغ المطلوب دفعه: X ج.م".

---

## Constitution Check
- **Principle I: Fail Loud**: Any failure in resolving or creating an `Appointment Type` or booking with ERPNext throws immediately with full context.
- **Principle II: No Hardcoded Values**: Copy keys and Arabic texts are centralized in copy dictionaries.
- **Principle III: Plan Before Act**: Documented plan covering all 5 items before touching code.
- **Principle IV: Non-Destructive External Integration**: Uses standard Frappe Healthcare `Appointment Type` DocType with its standard `default_duration` field. No core ERPNext schema changes.
- **Principle V: SOLID Architecture**: `appointment-type.repo.ts` handles ERPNext appointment type resolution and caching. UI components in `src/components/admin/` focus purely on layout and presentation.
- **Principle VI: Strict Type Safety**: Full typing with Zod validation schemas.
- **Principle VII: Test-Driven Verification**: Automated unit tests for appointment type resolution and integration tests for reception booking.

---

## Technical Context
- **Primary Files**:
  - `src/modules/appointments/infrastructure/appointment-type.repo.ts` (New: resolves / provisions ERPNext `Appointment Type` by duration).
  - `src/modules/appointments/application/book-appointment.action.ts` (Update: use resolved `Appointment Type` matching `durationMinutes`).
  - `src/modules/appointments/infrastructure/appointment.repo.ts` (Update: ensure `practitionerId` is canonical doctor name for overlap checks).
  - `src/components/admin/QuickBookingForm.tsx` (Update: add top and bottom spacing to "ملخص الحجز والتأكيد الفوري" summary card).
  - `src/components/admin/FinancialPaymentControl.tsx` (Update: section label spacing, modern discount row design, and net amount badge label/size).
  - `src/copy/appointments.ts` (Update: copy tokens if needed).
- **Test Files**:
  - `test/modules/appointments/appointment-type-resolver.test.ts`
  - `test/components/admin/financial-payment-control-ux.test.tsx`

---

## Implementation Steps

### Phase 1: Dynamic Appointment Type Resolver
1. Create `src/modules/appointments/infrastructure/appointment-type.repo.ts`:
   - `ensureAppointmentTypeForDuration(durationMinutes: number): Promise<string>`
   - If `durationMinutes === 30`, return `'Nutrition Consultation'`.
   - If not 30, check cache or query ERPNext for `Nutrition Consultation - ${durationMinutes}m`.
   - If not found, create via `POST /api/resource/Appointment Type` with `default_duration: durationMinutes` and `allow_booking_for: 'Practitioner'`.
   - Cache results.
2. Update `book-appointment.action.ts`:
   - Resolve `appointment_type` via `ensureAppointmentTypeForDuration(durationMinutes)`.
   - Pass this `appointment_type` when posting to ERPNext.

### Phase 2: Reception UI Spacing & Ergonomics
1. In `src/components/admin/QuickBookingForm.tsx`:
   - Apply `mt-8 mb-6` to the invoice summary container around `{t.reception?.summaryTitle ?? 'ملخص الحجز والتأكيد الفوري'}`.
   - Enhance internal spacing and visual breathing room.
2. In `src/components/admin/FinancialPaymentControl.tsx`:
   - Increase bottom spacing under "توقيت التحصيل وحالة السداد:" (`mb-4`).
   - Increase bottom spacing under "طريقة الدفع:" (`mb-4`).
   - Redesign discount selection row "تطبيق خصم أو منحة:" with modern segmented pill buttons and `mb-4` space bottom.
   - Update tag text from `قيمة الخدمة: {netAmount} ج.م` to `المبلغ المطلوب دفعه: {netAmount} ج.م` and make it larger with prominent styling.

### Phase 3: Automated Testing & Verification Gate
1. Unit test `ensureAppointmentTypeForDuration` with duration variants.
2. Run `pnpm vitest run test/modules/appointments/ test/components/admin/`.
3. Run `pnpm eslint` on all modified files.
4. Run `pnpm tsc --noEmit` on modified files.
