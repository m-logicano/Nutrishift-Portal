# Quickstart & Verification Guide: 048-Clinical Services Color Coding & Localization

This guide provides end-to-end verification procedures to confirm that service presentation, localization, and centralized color coding function correctly across all appointment views.

---

## Prerequisites

- Node.js 20+
- Dependencies installed: `pnpm install`
- Working directory: `c:\wamp64\www\Nutrishift-Portal`

---

## Verification Scenarios

### Scenario 1: Automated Unit & Contract Test Execution

Run the dedicated test suite for service presentation, localization, and color coding:

```bash
pnpm test test/modules/catalog/service-presentation.test.ts
```

**Expected Outcome**:
- `resolveServicePresentation('new_visit', 'ar')` returns:
  - `name`: "كشف تغذية"
  - `category`: "consultation"
  - `badgeClass` contains `emerald`
- `resolveServicePresentation('new_visit', 'en')` returns:
  - `name`: "Nutrition Consultation"
- `resolveServicePresentation('1st_revisit', 'ar')` returns:
  - `name`: "متابعة تغذية أولى"
  - `category`: "follow_up_1"
  - `badgeClass` contains `sky`
- `resolveServicePresentation('2nd_revisit', 'ar')` returns:
  - `name`: "متابعة تغذية ثانية"
  - `category`: "follow_up_2"
  - `badgeClass` contains `indigo`
- `resolveServicePresentation('prod_VGuLP2wWqCwfU4', 'ar')` returns:
  - `name`: "باقة VIP للمتابعة الشاملة"
  - `category`: "package"
  - `badgeClass` contains `purple`
- All tests pass with 0 failures.

---

### Scenario 2: Appointments Table Directory Visual Verification

1. Start the development server or open the appointment desk:
   ```bash
   pnpm dev
   ```
2. Navigate to `/admin/appointments` (Reception Desk Directory tab).
3. Observe the "الخدمة والرسوم" (Service & Fee) column for appointments:
   - Appointments with `billingItem: "new_visit"` must display the badge:
     `[● كشف تغذية]` with an Emerald accent background and border.
   - Appointments with `billingItem: "1st_revisit"` must display the badge:
     `[● متابعة تغذية أولى]` with a Sky accent background and border.
   - Appointments with `billingItem: "2nd_revisit"` must display the badge:
     `[● متابعة تغذية ثانية]` with an Indigo accent background and border.
   - Package bookings display a Purple package badge.
4. Verify that raw internal identifiers (e.g. `new_visit`, `1st_revisit`) are nowhere visible in the rendered table cells.

---

### Scenario 3: Appointments Calendar & Queue Card Parity

1. Switch to the Calendar tab `/admin/appointments?tab=calendar`.
2. Click any appointment event in the day or week grid.
3. Verify that the event popover displays the localized service name (e.g., "كشف تغذية") with the corresponding category styling instead of raw `new_visit`.
4. Navigate to the Live Queue Cockpit `/admin/queue`.
5. Verify that patient queue cards display the unified `<ServiceBadge />` with proper color coding matching the directory.

---

### Scenario 4: Global Verification Quality Gate

Run the mandatory non-negotiable quality gate:

```bash
pnpm lint && pnpm type-check && pnpm test && pnpm build
```

**Expected Outcome**:
All commands exit with code `0`. Zero type errors, zero lint warnings.
