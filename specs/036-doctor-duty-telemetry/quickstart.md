# Quickstart & Verification Guide: Doctor Duty Telemetry Cockpit Refinements

## 1. Automated Test Verification
Run unit and contract tests verifying compact layout, metrics relocation, string removal, and doctor selector integration:
```bash
pnpm test src/components/admin/queue/DoctorDutyTelemetryCard.test.tsx
```

## 2. Interactive Manual Validation Scenario
1. Navigate to `/admin/queue` in the browser.
2. Verify visual density:
   - The cockpit card has reduced padding (`p-4 sm:p-5`) and sleeker proportions.
   - The subtitle text `"تحديث فوري عبر نظام البصمة وجدول المواعيد"` is completely gone.
3. Verify metrics relocation:
   - "مسار الدوام الفعلي اليوم" card contains the live status pills (`حالات الانتظار الحالية`, `الحالات المتبقية`, `مؤشر الالتزام`).
   - The separate bottom strip is removed.
4. Verify doctor selector & data loading:
   - Header shows a doctor select dropdown.
   - On `"جميع الأطباء"`, room displays `كافة العيادات` (no `[--]`), schedule reflects aggregated clinic hours, and metrics show clinic-wide totals.
   - Switch to an individual doctor: cockpit immediately loads that doctor's room, schedule bounds, and actual timestamps, while simultaneously filtering the queue cards below.
