# Quickstart Validation Guide: Multi-Layout Queue Cards Switcher

**Feature**: `012-multi-layout-queue-cards`  
**Date**: 2026-11-04  
**Surface**: `http://localhost:3001/admin/queue`

---

## 1. Quick Verification Steps

1. Open `http://localhost:3001/admin/queue`.
2. Inspect the page header:
   - Verify the main title reads purely: `شاشة انتظار المرضى` (without `(Customers Waiting List)`).
   - Verify the section header reads purely: `قائمة الانتظار`.
   - Verify the top pulse badge reads purely: `قائمة الانتظار المباشرة`.
3. Locate the layout switcher in the header (Grid icon, Rows icon, Ticket icon).
4. Click **`شريط طولي` (Longitudinal Rows)**:
   - Verify all cards switch into full-width horizontal strips.
   - Verify the linear timeline arrow flow: `10:30 ص ➔ +15 د تأخير ➔ 10:45 ص (المحدث) | 25 دقيقة انتظار`.
   - Test clicking `إدخال للكشف` on rank #1.
5. Click **`تذكرة طبية` (Split Tickets)**:
   - Verify all cards switch into two-tone perforated boarding passes.
   - Right stub shows large digital clock, delay badge, and countdown.
   - Left body shows patient bio, service, and action buttons.
6. Click **`شبكة` (Elevated Bento)**:
   - Verify all cards return to the multi-column Bento grid.
7. Reload the page:
   - Verify the last selected layout persists.

---

## 2. Quality Gate

Run:
```bash
pnpm lint && pnpm type-check && pnpm test && pnpm build
```
All must pass with 0 errors.
