# Research & Decision Log: Appointment Lifecycle Harmonization

## 1. Problem Root Cause Analysis

### Silent Rollback in `AppointmentStatusBtn.tsx`
```tsx
const res = await updateAppointmentStatusAction(appointmentId, targetStatus);
if (!res.success) {
  setLocalStatus(previousStatus);
  onStatusChange?.(previousStatus);
}
```
**Finding**: When `res.success` is false, `res.error` is ignored. The button optimistically changed and immediately reverted back without giving the user feedback. This violates the core system rule: **Fail Loud**.

### ERPNext DocType Status Field Constraint
In standard Frappe Healthcare, `Patient Appointment` has a Select field with:
`Scheduled\nOpen\nConfirmed\nChecked In\nChecked Out\nClosed\nCancelled\nNo Show`.
When Nutrishift sends `status: 'In Examination'`, Frappe's `validate_select` throws:
`Value In Examination is not in options`.
**Solution**:
1. Add a Property Setter in Frappe:
   - `DocType`: `Property Setter`
   - `doc_type`: `Patient Appointment`
   - `field_name`: `status`
   - `property`: `options`
   - `value`: `Scheduled\nOpen\nConfirmed\nChecked In\nIn Examination\nChecked Out\nClosed\nCancelled\nNo Show`
2. In `updateAppointmentStatus`: If Frappe still throws a validation error on `In Examination`, map or propagate the exact ERPNext response message loudly rather than throwing a generic error.

### Semantic Inconsistency in `PatientQuickCardModal.tsx`
`PatientQuickCardModal.tsx` had:
- Button labeled `إدخال للكشف` (Admit to Examination) calling `handleQueueStatusChange('Checked In')`.
- This caused confusion because `Checked In` is reception check-in (`تسجيل الحضور`), not room admission.
**Solution**:
- Button 1: `تسجيل الحضور` -> transitions to `'Checked In'` (disabled if already Checked In or past).
- Button 2: `إدخال للكشف` -> transitions to `'In Examination'` (enabled only when Checked In).
- Button 3: `إنهاء الكشف` -> transitions to `'Closed'` (enabled only when In Examination).
- Button 4: `تسجيل غياب` -> transitions to `'No-Show'`.
- Button 5: `إعادة للانتظار` -> transitions to `'Scheduled'`.
