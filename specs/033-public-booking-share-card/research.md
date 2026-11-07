# Phase 0: Research & Technical Decisions

**Feature**: `033-public-booking-share-card`  
**Date**: 2026-11-06  
**Status**: Completed  

---

## 1. Technical Unknowns & Investigations

### Unknown 1: Centralized Route & Domain Configuration
* **Question**: How should the public booking URL be constructed and referenced in client-side components to avoid hardcoded strings per Constitution Principle II?
* **Decision**: Add a `routes` section to `APPOINTMENTS_CONFIG` in `src/config/appointments.ts`:
  ```typescript
  routes: {
    publicBooking: '/book',
  }
  ```
* **Rationale**: Adheres to Constitution Principle II (No Hardcoded Values). In client components, the absolute URL can be dynamically derived via `window.location.origin + APPOINTMENTS_CONFIG.routes.publicBooking`, while falling back to the relative `/book` if `window` is not yet mounted.
* **Alternatives considered**:
  - Hardcoding `https://portal.nutri-shift.com/book` or `/book` inside the component: Rejected (violates Constitution Principle II and breaks local dev / staging environments).
  - Using an environment variable like `NEXT_PUBLIC_APP_URL`: Good for server-side generation, but in client components `window.location.origin` automatically reflects the exact protocol, domain, and port currently active.

---

### Unknown 2: Clipboard Copy & Feedback Mechanism
* **Question**: What is the most robust, accessible method to copy text to clipboard with operator feedback in Next.js 16 / React 19?
* **Decision**: Use `navigator.clipboard.writeText()` wrapped in a try/catch block with fallback to `document.execCommand('copy')` if clipboard permissions are restricted, accompanied by a 2000ms temporary state change `copied: boolean` and an accessible ARIA announcement (`role="status" aria-live="polite"`).
* **Rationale**: Ensures seamless UX on desktop and mobile browsers while conforming to web accessibility (a11y) standards.
* **Alternatives considered**:
  - Relying exclusively on external toast libraries: Rejected for the inline button state because an in-place icon/label morph (`Copy` → `Copied ✓`) provides immediate tactile feedback without polluting the notification stream.

---

### Unknown 3: Direct WhatsApp Share Protocol
* **Question**: How should the WhatsApp sharing action be structured to format bilingual invitation copy with the booking link?
* **Decision**: Generate an encoded intent link using `https://wa.me/?text=${encodeURIComponent(message)}`, where `message` is retrieved from `APPOINTMENTS_COPY[locale].publicBookingShare.whatsappMessage(url)`.
* **Rationale**: Works universally across WhatsApp Web on desktop browsers and the native WhatsApp mobile app on iOS/Android. Leaving the phone number parameter empty (`wa.me/?text=...`) allows the receptionist to select any customer/patient or chat thread in their WhatsApp client.
* **Alternatives considered**:
  - Prompting receptionist for a phone number first: Rejected as overly complex; opening WhatsApp with pre-filled text lets receptionists instantly send it to an active chat with zero extra dialogs.

---

### Unknown 4: UI Placement & Visual Hierarchy in Reception Desk
* **Question**: Where should the Public Booking Link card be rendered within `AppointmentsDeskManager` without disrupting the high-density appointment directory and calendar views?
* **Decision**: Position `PublicBookingShareCard` as a dismissible/collapsible informative banner immediately below the executive reception header in `AppointmentsDeskManager.tsx`.
* **Rationale**:
  - Receptionists immediately notice it when looking at the desk.
  - Features a toggle/collapse control so staff can minimize it once familiar, storing state locally (`localStorage`) or via React state.
  - Matches the aesthetic design tokens (Emerald / Slate palette, rounded-2xl, border-slate-200/90) of the existing reception cockpit.
* **Alternatives considered**:
  - Putting it only inside `QuickBookingForm`: Rejected because receptionists managing the directory or calendar views wouldn't see it.
  - Putting it in a modal dialog: Rejected because it requires an extra click and hides the immediate utility of having the link ready to copy.

---

## 2. Localization & Copy Architecture (Constitution Principle II)

All UI strings and templates are placed in `src/copy/appointments.ts` under `publicBookingShare` for both `ar` and `en`:

| Key | Arabic (`ar`) | English (`en`) |
|---|---|---|
| `badge` | `خدمة الحجز الذاتي للمرضى` | `Patient Self-Booking Service` |
| `title` | `رابط حجز المواعيد العام` | `Public Appointment Booking Link` |
| `note` | `أرسل هذا الرابط للعملاء والمرضى لحجز مواعيدهم واستشاراتهم الطبية ذاتياً أونلاين دون الحاجة للتسجيل اليدوي.` | `Send this link to patients and customers so they can book their medical consultations online directly without manual reception entry.` |
| `copyLinkBtn` | `نسخ الرابط` | `Copy Link` |
| `copiedFeedback` | `تم النسخ ✓` | `Copied ✓` |
| `openPageBtn` | `معاينة صفحة الحجز` | `Open Booking Page` |
| `shareWhatsappBtn` | `إرسال عبر واتساب` | `Share via WhatsApp` |
| `whatsappMessage` | `احجز استشارتك الطبية أونلاين بكل سهولة عبر منصة نوتري شفت من الرابط التالي:\n${url}` | `Easily book your medical consultation online with NutriShift Clinics via the following link:\n${url}` |
