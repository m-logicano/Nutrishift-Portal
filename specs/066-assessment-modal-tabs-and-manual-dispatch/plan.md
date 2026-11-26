# Implementation Plan: 066-assessment-modal-tabs-and-manual-dispatch

**Feature Branch**: `066-assessment-modal-tabs-and-manual-dispatch`  
**Created**: 2026-11-14  
**Prerequisites**: `spec.md`, `specs/065-automated-whatsapp-fix/`  
**Constitutional Constraints**: Fail Loud (Principle I), No Hardcoded Values (Principle II), Plan Before Act (Principle III), SOLID (Principle V), Test-Driven Thinking (Principle VII).

---

## Technical Architecture & Design Decisions

### 1. Manual Dispatch Confirmation Action (`src/actions/care.ts`)
- **Server Action**: `confirmManualAssessmentDispatchAction(input: { appointmentId: string; formId: string })`
- **Security**: Guarded by `requireStaff('admin', 'dietitian', 'receptionist')`.
- **Database Mutation**: Updates `appointment_assessment_dispatches` with:
  - `dispatch_status = 'sent'`
  - `channel_results_json = { whatsapp: { status: 'sent', manual: true, confirmedAt: new Date().toISOString(), confirmedBy: session.email } }`
  - `last_dispatched_at = new Date()`
  - `last_error = null`
- **Revalidation**: Revalidates `/admin/appointments` and returns `{ success: true, dispatchStatus: 'sent' }`.

### 2. Reliable Automatic Send Tagging (`dispatch-assessment-link.service.ts`, `care.ts`, `communication.service.ts`)
- **Synchronous Modal Dispatch**: `dispatchFormForAppointmentAction` and `dispatchAssessmentLinkAction` invoke `dispatcher.dispatchAssessmentInvitation` with `dispatchMode: 'sync'`.
- **Targeted Outcome Update**: `dispatchAssessmentInvitation` calls `this.getDispatchRepository().markAttemptOutcome(payload.appointmentId, payload.formId, ...)` explicitly targeting the specific form instance.
- **Worker Bridge**: When `communicationService.dispatchOutboxMessage` dispatches a message whose `source_module === 'assessments'`, it also updates the matching `appointment_assessment_dispatches` record to `dispatch_status = 'sent'`.
- **Query Auto-Reconciliation**: `appointmentAssessmentsQueryService.getAppointmentAssessmentsModalPayload` checks whether pending dispatches have matching `communication_messages` in terminal dispatched status and heals the status to `'sent'`.

### 3. Two Modal Tabs with Count Headers (`AppointmentAssessmentsModal.tsx`)
- Render a two-tab selector inside the modal body:
  - Tab 1: `بانتظار التعبئة ({pendingCount})` (with Clock icon and count badge)
  - Tab 2: `النماذج المكتملة ({completedCount})` (with CheckCircle2 icon and count badge)
- Manage active tab state via `useState<'pending' | 'completed'>('pending')`. If pending count is 0 and completed count > 0, default to `'completed'`.
- Tab 1 displays: Pending forms cards + Assign additional form card.
- Tab 2 displays: Completed forms list.

### 4. Completed Tab Data Display & New Tab Action
- Display formatted date and time (`submittedAt`).
- Render a prominent button:
  - Text: `فتح النتائج في نافذة جديدة` (Open Results in New Tab)
  - Element: `<a href={targetUrl} target="_blank" rel="noopener noreferrer">` with `ExternalLink` icon and emerald outline styling.
  - URL: `/admin/online-care/assessments/${card.submittedAssessmentId}` (or `/admin/online-care/assessments?appointment=${appointmentId}` fallback).

---

## Files to Create / Modify

| Action | Path | Purpose |
|---|---|---|
| Modify | `src/copy/assessments.ar.ts` | Arabic copy for manual confirmation button, tab labels with count placeholders, and open in new tab action |
| Modify | `src/copy/assessments.en.ts` | English copy for manual confirmation button, tab labels, and open in new tab action |
| Modify | `src/actions/care.ts` | Add `confirmManualAssessmentDispatchAction`, ensure `dispatchMode: 'sync'` |
| Modify | `src/components/assessments/AppointmentAssessmentsModal.tsx` | Tab headers with numbers, manual confirmation button, new tab links |
| Modify | `src/components/communications/WhatsAppSendButton.tsx` | Add `onManualConfirm` callback to dropdown menu |
| Modify | `src/modules/assessments/application/dispatch-assessment-link.service.ts` | Pass `formId` to `markAttemptOutcome` |
| Modify | `src/modules/communications/application/communication.service.ts` | Update dispatch status upon successful outbox message delivery |
| Modify | `src/modules/assessments/application/appointment-assessments-query.service.ts` | Auto-reconcile pending status with dispatched communication messages |
| Add | `test/modules/assessments/appointment-assessment-modal-tabs.test.tsx` | Tests for tabs rendering, counts, manual confirmation, and new tab links |
