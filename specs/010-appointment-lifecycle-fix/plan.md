# Implementation Plan: Appointment Lifecycle Harmonization & Loud Error Handling

**Branch**: `010-appointment-lifecycle-fix` | **Date**: 2026-11-04 | **Spec**: [specs/010-appointment-lifecycle-fix/spec.md](specs/010-appointment-lifecycle-fix/spec.md)

**Status**: Ready for Implementation  

---

## 1. Summary

Fix the appointment status state machine across reception and clinical views, eliminate silent rollback failures, and establish a dual-field mapping with ERPNext. By creating a `custom_clinical_status` custom field in ERPNext, we keep ERPNext's standard Healthcare validator happy (`status = 'Checked In'`) while tracking `In Examination` in Nutrishift Portal. Furthermore, we eliminate the silent rollback in `AppointmentStatusBtn.tsx` by introducing loud toast notifications on server action errors (complying with Rule §1: Fail Loud), and harmonize `PatientQuickCardModal.tsx` so that `تسجيل الحضور`, `إدخال للكشف`, and `إنهاء الكشف` have unified labels, guards, and behaviors.

---

## 2. Technical Context

**Language/Version**: TypeScript 5.x (`strict: true`, no `any`)  
**Framework**: Next.js 16 (App Router, Server Actions, Client Components)  
**Primary Dependencies**: Zod 3.x, Lucide React, Tailwind CSS, Sonner / Toast  
**Storage**: ERPNext Healthcare MariaDB (`Patient Appointment`), Redis cache  
**Testing**: Vitest (`test/appointment-state-guards.test.ts`)  
**Target Platform**: Web (Desktop Receptionist & Tablet / Mobile Quick Views)  
**Project Type**: Clinical Management SaaS Web Application  
**Performance Goals**: Optimistic UI transition < 16ms; server action roundtrip < 250ms  
**Constraints**: Rule §1 Fail Loud (zero silent error absorption); Zero hardcoded values; Dual-field ERPNext compatibility  

---

## 3. Constitution & Engineering Principles Check

*GATE: Evaluated post-design.*

| Principle / Rule | Compliance Status | Implementation Detail |
|---|---|---|
| **Fail Loud (Rule §1)** | ✅ PASS | Every status transition failure surfaces an explicit error toast/banner displaying `res.error`. Silent rollbacks removed. |
| **No Hardcoded Values (Rule §2)** | ✅ PASS | Status values, error messages, and field names derived from central schema enums and i18n copy dictionaries. |
| **Plan Before Act (Rule §3)** | ✅ PASS | Formal specification, research, data model, contracts, quickstart, and plan completed. |
| **Backward Compatibility & ERPNext Alignment** | ✅ PASS | Standard ERPNext `status` field stays within standard Healthcare enums (`Scheduled`, `Checked In`, `Closed`); sub-state tracked in `custom_clinical_status`. |
| **Single Responsibility (SOLID §5)** | ✅ PASS | `AppointmentStatusBtn` handles quick inline table transitions; `PatientQuickCardModal` handles multi-tab clinical details; shared logic backed by `updateAppointmentStatusAction`. |

---

## 4. Project Structure

### Documentation (this feature)
```text
specs/010-appointment-lifecycle-fix/
├── spec.md              # Requirements and problem analysis
├── plan.md              # Implementation plan (this file)
├── research.md          # Live reproduction, decisions, and ERPNext constraint analysis
├── data-model.md        # State machine, dual-field mapping, and transition guards
├── quickstart.md        # Step-by-step verification scenarios
├── contracts/
│   └── appointment-lifecycle.contract.ts # Typed contracts & Zod schemas
└── tasks.md             # (To be generated via /speckit-tasks)
```

### Source Code Files Affected
```text
scripts/
└── erpnext-finance/
    └── 05-create-clinical-status-custom-field.js   # NEW: Creates custom_clinical_status on Patient Appointment

src/
├── actions/
│   └── admin.ts                                    # UPDATED: Loud error logging and dual-field payload mapping
├── components/
│   └── admin/
│       ├── AppointmentStatusBtn.tsx                # UPDATED: Loud toast error surfacing, prevent silent rollback
│       └── PatientQuickCardModal.tsx               # UPDATED: Harmonize labels (تسجيل الحضور vs إدخال للكشف vs إنهاء)
├── lib/
│   ├── timezone.ts                                 # UPDATED: Add formatClinicDateTime() producing YYYY-MM-DD HH:mm:ss
│   └── erpnext/
│       └── types.ts                                # UPDATED: Include custom_clinical_status in DeskAppointmentDocSchema
└── modules/
    ├── admin/
    │   └── appointment-desk.ts                     # UPDATED: Read & write custom_clinical_status, send safe MariaDB datetime
    └── appointments/
        └── domain/
            └── appointment.types.ts                # UPDATED: Add ClinicalStatus and transition guards
```

---

## 5. Implementation Phases & Architecture

### Phase 1: ERPNext Custom Field Synchronization
1. Create `scripts/erpnext-finance/05-create-clinical-status-custom-field.js` to ensure `custom_clinical_status` (`Waiting\nIn Examination\nCompleted`) exists on `Patient Appointment`.
2. Run script with `--execute` against live ERPNext instance.

### Phase 2: Domain Schema & Desk Mapper Extension
1. Update `DeskAppointmentDocSchema` in `src/modules/admin/appointment-desk.ts` to include `custom_clinical_status: z.string().optional().nullable()`.
2. Update `getAppointmentsList` fields array to include `custom_clinical_status`.
3. Update `mapped` appointment transformation:
   ```typescript
   let status = rec.status || 'Open';
   if (rec.status === 'Checked In' && rec.custom_clinical_status === 'In Examination') {
     status = 'In Examination';
   } else if (rec.status === 'No Show') {
     status = 'No-Show';
   }
   ```
4. In `updateAppointmentStatus`:
   - When `newStatus === 'Checked In'`: send `{ status: 'Checked In', custom_clinical_status: 'Waiting', custom_check_in_timestamp: formatClinicDateTime() }`. **CRITICAL**: MariaDB `DATETIME` rejects ISO-8601 strings (causing MySQL error 1292). Must strictly be `YYYY-MM-DD HH:mm:ss` anchored to `Africa/Cairo`.
   - When `newStatus === 'In Examination'`: send `{ status: 'Checked In', custom_clinical_status: 'In Examination' }`.
   - When `newStatus === 'Closed'`: send `{ status: 'Closed', custom_clinical_status: 'Completed' }`.
   - When `newStatus === 'No-Show'`: send `{ status: 'No Show', custom_clinical_status: null }`.

### Phase 3: Fail Loud UI in `AppointmentStatusBtn.tsx`
1. Inject toast/error notification into `handleStatusTransition`:
   ```tsx
   startTransition(async () => {
     const res = await updateAppointmentStatusAction(appointmentId, targetStatus);
     if (!res.success) {
       setLocalStatus(previousStatus);
       onStatusChange?.(previousStatus);
       toast.error(res.error || 'تعذر تحديث حالة الموعد');
     }
   });
   ```
2. Disable buttons and show active loading spinner during transition to prevent double clicks.

### Phase 4: Harmonize `PatientQuickCardModal.tsx`
1. Re-label button transitioning to `Checked In` as `تسجيل الحضور` (`UserCheck` icon).
2. Add dedicated `إدخال للكشف` button visible when `status === 'Checked In'`, transitioning to `In Examination` (`Stethoscope` icon).
3. Connect `إنهاء الكشف` button when `status === 'In Examination'`, transitioning to `Closed` (`CheckCircle2` icon).
4. Display loud banner notice on failure.

### Phase 5: Verification
1. Run Vitest suite: `pnpm test test/appointment-state-guards.test.ts`.
2. Manual end-to-end check through the 3 clinical stages.
