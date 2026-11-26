# Quickstart: 073-centralized-form-validation

## Validation Scenarios

### Scenario 1: Inline Client-Side Error on Invalid Egyptian Phone
1. Open `http://localhost:3001/book`.
2. Advance through Steps 1, 2, and 3 (Select Doctor, Service, and Slot).
3. On Step 4, enter an invalid Egyptian mobile number: `01312345678`.
4. Click Submit or blur the field.
5. **Expected Outcome**:
   - The field highlights with a red border.
   - Inline message below the phone input displays: `"رقم الهاتف المحمول المصري غير صحيح"`.
   - The form is NOT submitted to the server action.

### Scenario 2: Server Action Rejection Returns Human Arabic Message
1. In a unit test or terminal, invoke `publicBookAppointmentAction` with an invalid phone:
   ```typescript
   const res = await publicBookAppointmentAction({
     patientName: 'أحمد علي',
     phone: '01312345678',
     practitionerId: 'dr-mahmoud-mostafa',
     catalogItemId: 'srv-consultation',
     appointmentDate: '2026-11-20',
     slotStartTime: '10:00',
   });
   ```
2. **Expected Outcome**:
   - `res.success` is `false`.
   - `res.error` is `"رقم الهاتف المحمول المصري غير صحيح"`.
   - Zero raw JSON (`[{ origin: ... }]`) present in `res.error`.

### Scenario 3: Verification Gate
Run test suite to verify no regressions:
```bash
pnpm test test/modules/appointments/public-booking.test.ts
pnpm type-check
```
