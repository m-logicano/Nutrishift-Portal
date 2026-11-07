# Phase 0: Research & Technical Decisions — Doctor Duty Telemetry Refinements

## 1. Decision: Compact Proportions & Layout Density
- **Decision**: Update `DoctorDutyTelemetryCard` and its subcomponents with a compact density scale (`p-4 sm:p-5`, inner spacing `space-y-4`, avatar `h-11 w-11 sm:h-12 sm:w-12`, cards `p-3 sm:p-3.5`, value numbers `text-lg sm:text-xl font-black`).
- **Rationale**: The previous card had large padding (`p-7`), large titles, and oversized cards that pushed critical queue rows down the screen. Compact layout preserves the executive aesthetic and high contrast while saving over 120px of vertical height.
- **Alternatives Considered**: Collapsible accordion (rejected because duty telemetry must remain visible at all times as an operational cockpit).

## 2. Decision: Relocation of Live Queue Metric Strip
- **Decision**: Move the operational metrics summary (`حالات الانتظار الحالية`, `الحالات المتبقية`, `مؤشر الالتزام`) from the isolated footer strip directly into the `DoctorDutyTimelineGauge` card (`مسار الدوام الفعلي اليوم`).
- **Rationale**: The shift progress gauge and the active queue workload are directly related (shift progress vs patient queue load). Placing them together makes "مسار الدوام الفعلي اليوم" a comprehensive shift gauge and completely eliminates the bottom footer, removing the redundant text `"تحديث فوري عبر نظام البصمة وجدول المواعيد"`.
- **Alternatives Considered**: Placing metrics inside the header bar (rejected because the header bar is crowded with doctor identity and fast action buttons).

## 3. Decision: Direct Cockpit Doctor Selector & Unified Schedule Bounds
- **Decision**:
  1. Add an interactive practitioner select dropdown directly inside the header of `DoctorDutyTelemetryCard`.
  2. Wire `onSelectPractitioner` to `setSelectedPractitioner` in `LiveQueueBoard`, synchronizing both top cockpit and bottom queue table.
  3. When `selectedPractitioner === 'all'`:
     - Render `كافة العيادات` instead of `عيادة [--]`.
     - Render `كافة التخصصات والعيادات النشطة اليوم` instead of `--`.
     - Calculate aggregated schedule bounds (earliest `schedStart` and latest `schedEnd` among all scheduled doctors, falling back to `defaults.workingHoursStart` and `workingHoursEnd`).
     - Calculate earliest clock-in and first exam across all active consultations.
- **Rationale**: Eliminates the "doesn't load doctors data" issue and allows instant single-click switching between doctors right at the top of the screen.
- **Alternatives Considered**: Modal picker (rejected as it adds friction compared to an inline select dropdown).
