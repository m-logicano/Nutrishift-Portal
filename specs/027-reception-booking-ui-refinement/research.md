# Research: Reception Desk & Quick Booking UI Refinement

**Feature**: `027-reception-booking-ui-refinement`  
**Date**: 2026-11-06  

---

## 1. Multi-Service Add-ons Accordion & 2-Column Architecture

### Context
In `QuickBookingForm.tsx`, the Multi-Service Add-ons section was implemented as a simple horizontal tag list underneath Step 2. As clinic service offerings expanded to 15+ catalog items, this caused significant vertical sprawl, lacked discovery tools (search/filter), and made reviewing selected add-ons difficult.

### Decision
Implement a custom accessible collapsible accordion in `QuickBookingForm.tsx` (default closed) containing a responsive 2-column layout:
- **Header**:
  - Prominent container with subtle border (`border-emerald-200/80 bg-emerald-50/40 hover:bg-emerald-50/70`).
  - Left/Right elements (in RTL):
    - Title: `"إضافة خدمات إضافية أو مساعدة (Add-ons)"` with `PlusCircle` icon.
    - Badges: Count of selected add-ons (`selectedAddonIds.length` e.g., `3 مختارة`), extra duration preview (`+45 دقيقة`), extra cost preview (`+350 ج.م`).
    - Collapsible toggle with animated `ChevronDown` rotation.
- **Content Panel (when expanded)**:
  - Responsive 2-column layout (`grid grid-cols-1 lg:grid-cols-12 gap-4 pt-3`):
    - **Selection & Discovery Column (5 cols / ~1/3-40%)**:
      - Top search bar (`Input` with search icon, filtering available catalog items in real-time).
      - Category filter pills (`الكل`, `كشوفات`, `متابعات`, `باقات`).
      - Scrollable item list (`max-h-72 overflow-y-auto space-y-1.5`): Each available item is a clear actionable row showing item name, duration badge, price badge, and a toggle check indicator.
    - **Selected Add-ons Review Column (7 cols / ~2/3-60%)**:
      - Dedicated inspection card (`bg-slate-50/80 border border-slate-200 rounded-xl p-3.5`).
      - Header showing `"الخدمات الإضافية المختارة (" + selectedAddonIds.length + ")"` and a `"مسح الكل"` (clear all) quick action when items are present.
      - If empty: Clear illustrative empty state (`لم تقم باختيار أي خدمات إضافية بعد`).
      - If non-empty: Card list of selected add-ons, each with title, duration, price, and a direct removal button (`X` button).
      - Summary footer showing aggregate additional duration and price added to the appointment.

### Alternatives Evaluated
- *Radix Accordion primitive*: Requires adding additional npm dependency `@radix-ui/react-accordion`. A controlled React state accordion with `ChevronDown` and native `aria-expanded` is cleaner, lighter, and zero-overhead.
- *Modal popup for add-ons*: Disrupts the linear booking flow and hides context. The in-place collapsible 2-column card keeps the operator oriented within the appointment form.

---

## 2. Payment Quick Presets & Alignment in Financial Payment Control

### Context
In `FinancialPaymentControl.tsx`, cashiers handle deposit collections and need quick percentage shortcuts. Previously, only 100%, 50%, and 0% were available, and they were rendered below the stepper amount input on a separate row.

### Decision
1. Add `.25` (25% / الربع) and `.75` (75% / ثلاثة أرباع) presets:
   - `كامل المبلغ (100%)`: `customPaidAmount = netAmount`
   - `75%`: `customPaidAmount = Math.round(netAmount * 0.75)`
   - `النصف (50%)`: `customPaidAmount = Math.round(netAmount * 0.5)`
   - `25%`: `customPaidAmount = Math.round(netAmount * 0.25)`
   - `تصفير (0 ج.م)`: `customPaidAmount = 0`
2. Row Alignment:
   - Place the preset pills and the stepper input group in the same horizontal row (`flex flex-wrap lg:flex-nowrap items-center justify-between gap-2`).
   - In RTL, preset buttons sit on the right (before the amount field in visual reading order), and the numeric stepper input sits on the left, creating a cohesive, single-line payment calculation bar.
   - Active preset detection highlights whichever percentage matches the current `customPaidAmount`.

### Alternatives Evaluated
- *Dropdown select for presets*: Slower for cashiers than single-click pills. Fast-paced clinic receptions require instant 1-click preset triggers.

---

## 3. Title Spacing & Header De-cluttering

### Context
User requested deleting:
1. `"متابعة حضور ومواعيد النهاردة، والبحث، وحجز المواعيد الفورية لفرع NutriShift Main Clinic"` from `AppointmentsDeskManager.tsx`.
2. `"تسجيل حضور فوري أو كشوفات أولى أو استشارات لفرع NutriShift Main Clinic"` from `QuickBookingForm.tsx`.

### Decision
- Remove the redundant `<p>` subtitle elements completely.
- In `AppointmentsDeskManager.tsx`, align the `h1` (`المواعيد و الحجوزات`) with the branch badge and view switcher.
- In `QuickBookingForm.tsx`, align the `CardTitle` (`حجز موعد جديد في العيادة`) with the `Badge` (`إجمالي المدة: X دقيقة`).
- Standardize all section step headers to `pb-3 mb-3 border-b border-slate-200/70` with consistent icon, number badge, and title alignment.
- Verify spacing and vertical rhythm using Chrome DevTools MCP full-page screenshot comparison.
