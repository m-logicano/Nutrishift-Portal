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

### ERPNext DocType Status Field Constraint & Dual-Field Strategy
In standard Frappe Healthcare, `Patient Appointment` has a Select field with:
`Scheduled\nOpen\nConfirmed\nChecked In\nChecked Out\nClosed\nCancelled\nNo Show`.
When Nutrishift sends `status: 'In Examination'`, Frappe's `validate_select` throws:
`Value In Examination is not in options`.
- **Evaluated Alternative (Property Setter)**: Extending `status` options via Property Setter risks breaking Frappe Healthcare's internal appointment status handlers, encounter creation flows, and standard reports.
- **Chosen Solution (Dual-Field Mapping)**: Keep standard ERPNext `status = 'Checked In'` and record examination room presence via custom field `custom_clinical_status` (`Waiting\nIn Examination\nCompleted`) created by `scripts/erpnext-finance/05-create-clinical-status-custom-field.js`. This guarantees full upstream compatibility.

### MariaDB Datetime Formatting Constraint (Error 1292)
- **Problem**: Passing `new Date().toISOString()` (`'2026-11-04T01:37:54.462Z'`) to MariaDB `DATETIME` columns (`custom_check_in_timestamp`) fails with:
  `MySQLdb.OperationalError: (1292, "Incorrect datetime value: '2026-11-04T01:37:54.462Z' for column ... custom_check_in_timestamp")`
  because MySQL/MariaDB in `STRICT_TRANS_TABLES` mode rejects ISO-8601 literals with `'T'`, millisecond fractions, and `'Z'`.
- **Solution**: MariaDB `DATETIME` requires `YYYY-MM-DD HH:mm:ss`. Use `formatClinicDateTime()` in `src/lib/timezone.ts`, which anchors to `Africa/Cairo` (clinic local time) and produces clean 19-char SQL datetime strings.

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
