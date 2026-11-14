# Verification Quickstart: Assessment Pathway, WhatsApp Dual-Pathway & Directory UX

**Feature**: `061-assessment-forms-settings-and-directory-ux`  
**Scope**: WhatsApp Send Button (Dual-Pathway), Phone Normalization, Resilient Assessment Dispatch, Duration Propagation & Directory UX Overhaul  
**Notice**: Database schema migrations and local MariaDB provisioning are held for separate review. Verification focuses on offline-first resilience, UI interactions, and deterministic utilities.

---

## 1. Phone Normalization & WhatsApp URL Builder Verification

Run the targeted unit test suite:
```bash
pnpm vitest run src/lib/phone/phone-utils.test.ts src/lib/whatsapp/url-builder.test.ts
```
Expected: All tests pass.
- Validates Egyptian local phones (`01012345678`), international formats (`201012345678`, `00201012345678`), and missing zeros (`1012345678`).
- Validates proper URL encoding for Arabic messages in `wa.me` links.

---

## 2. Reusable `WhatsAppSendButton` & Assessment Link Actions Verification

Run component test suites:
```bash
pnpm vitest run src/components/communications/WhatsAppSendButton.test.tsx src/components/assessments/AssessmentLinkActions.test.tsx
```
Expected: All tests pass.
- **Dual Pathway**: When `onAutoSend` is provided, clicking the trigger opens the dropdown menu with both `"إرسال تلقائي عبر النظام"` and `"فتح ومراسلة عبر واتساب"`.
- **Always Accessible Manual Send**: Manual `wa.me` link is always visible and functional, even when automatic dispatch has not run or has failed.
- **Single Pathway**: When `onAutoSend` is omitted, the button functions as a direct `wa.me` link.
- **Icon Shape**: When `shape="icon"`, renders a compact circular button with an accessible hover tooltip.

---

## 3. Server Action Resilience (Zero DB Crashes) Verification

1. Run server action test:
   ```bash
   pnpm vitest run test/actions/care-dispatch-resilience.test.ts
   ```
2. Verify that when `MARIADB_HOST` is unset or MariaDB pool is null:
   - `dispatchAssessmentLinkAction` does NOT throw an unhandled 500 exception.
   - It returns `{ success: false, recoverable: true, assessmentUrl: "https://..." }`.
   - The UI displays an alert and immediately keeps the manual WhatsApp link active.

---

## 4. Duration Persistence in Booking Confirmation

Run duration parity tests:
```bash
pnpm vitest run test/modules/appointments/action-duration-parity.test.ts
```
Verify:
- `QuickAppointmentDialog.tsx` uses `res.durationMinutes` in confirmation state.
- `QuickBookingForm.tsx` propagates `res.durationMinutes` to `successData`.
- Confirmation screen displays `<AssessmentLinkActions />` enabling immediate link sharing.

---

## 5. Appointments Directory UX Verification

1. Open `http://localhost:3001/admin/appointments?tab=directory`:
   - **Compact Confirmation Icon**:
     - Verify each row displays a compact `32x32` circular icon (emerald checkmark for confirmed, amber clock for unconfirmed).
     - Hover over the icon to verify the status tooltip.
     - Click the icon to open the action popover (`تأكيد الموعد`, `إلغاء التأكيد`, `إلغاء الموعد`).
   - **Elimination of False "جاهز للإرسال"**:
     - Confirm that `"جاهز للإرسال"` is never rendered on unhydrated or historical appointments.
   - **Multi-Form Trigger**:
     - Confirm the `"نماذج التقييم"` button displays accurate progress.

---

## 6. Full Verification Gate

Before completing any implementation step, execute the mandatory repository verification gate:
```bash
pnpm lint && pnpm type-check && pnpm test && pnpm build
```
All four checks must complete cleanly.
