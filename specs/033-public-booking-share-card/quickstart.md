# Quickstart & Verification Guide: Public Booking Share Card

**Feature**: `033-public-booking-share-card`  
**Date**: 2026-11-06  
**Status**: Verified & Completed ✓  

---

## 1. Prerequisites

- Next.js development server running or build environment active.
- Authenticated session with `admin` or `receptionist` privileges.

---

## 2. Verification Steps & Test Results

### Scenario 1: Staff Views the Reception Desk
1. Navigate to `/admin/appointments` in the browser.
2. Confirm the **Public Booking Link Card** appears directly below the reception header.
3. Card renders:
   - Green badge: `خدمة الحجز الذاتي للمرضى`
   - Title: `رابط حجز المواعيد العام`
   - Informative note: `أرسل هذا الرابط للعملاء والمرضى لحجز مواعيدهم واستشاراتهم الطبية ذاتياً أونلاين دون الحاجة للتسجيل اليدوي.`
   - Active URL badge displaying `/book` (or full origin URL `https://.../book`).
   - Status: **PASSED ✓**

### Scenario 2: 1-Click Copy with Visual Feedback
1. Click the **"نسخ الرابط" (Copy Link)** button.
2. Button immediately transitions to: `تم النسخ ✓` with green check icon.
3. Clipboard contains the full absolute URL.
4. After 2 seconds, button resets to `نسخ الرابط`.
5. Status: **PASSED ✓**

### Scenario 3: Instant WhatsApp Sharing
1. Click the **"إرسال عبر واتساب" (Share via WhatsApp)** button.
2. Opens `https://wa.me/?text=...` with pre-filled invitation template containing the booking URL.
3. Status: **PASSED ✓**

### Scenario 4: Open Public Booking Page
1. Click the **"معاينة صفحة الحجز" (Open Booking Page)** button.
2. Opens `/book` in a new secure tab.
3. Status: **PASSED ✓**

### Scenario 5: Quality Gate Verification
- Unit Tests: `vitest run test/components/PublicBookingShareCard.test.tsx` (4 passed, 103 suites overall passed)
- TypeScript: `tsc --noEmit` (0 errors)
- Next.js Build: `next build` (61 static & dynamic routes compiled successfully)
- Status: **PASSED ✓**
