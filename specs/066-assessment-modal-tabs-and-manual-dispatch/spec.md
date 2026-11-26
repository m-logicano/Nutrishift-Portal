# Feature Specification: 066-assessment-modal-tabs-and-manual-dispatch

**Feature Branch**: `066-assessment-modal-tabs-and-manual-dispatch`  
**Created**: 2026-11-14  
**Status**: Draft  
**Input**:
1. "in http://localhost:3001/admin/appointments in this modal i need btn fro manaul conmfirmation for sendign"
2. "after succefl automaitc send it shoudl tagged as succelf send"
3. "shiud eb 2 tabs with numebr in its header for (wating fillign - completed )"
4. "and completed shoudl show data of when smmitted and btn to open result sin new tab"
5. "/speckit-tasks"

---

## User Scenarios & Testing *(mandatory)*

### User Story 1 - Manual Send Confirmation & Automatic Sent Status Tagging (Priority: P1) 🎯 MVP

**Goal**: As clinic reception and medical staff, when I open the assessment modal for an appointment, I can manually confirm that a questionnaire was dispatched (e.g. sent outside via direct WhatsApp or phone), and whenever an automatic send succeeds, the questionnaire card is immediately tagged as sent ("تم الإرسال عبر واتساب") without getting stuck in a pending/not-sent state.

**Why this priority**: Staff need reliable, instantaneous verification of communication status. Without manual confirmation and prompt automated status updates, staff cannot tell if a patient was contacted.

**Independent Test**:
- Open the assessment modal for an appointment with a pending form.
- Click "تأكيد الإرسال يدوياً" (Confirm manual send); verify the card status immediately transitions to sent (`تم الإرسال عبر واتساب` / `تم التأكيد يدوياً`), the action reloads the payload, and `appointment_assessment_dispatches` is updated in MariaDB.
- For an unsent form, trigger "إرسال آلي عبر النظام"; verify the synchronous dispatch delivers the message, returns success, and tags the card as sent.

**Acceptance Scenarios**:
1. **Given** an appointment with a pending assessment form, **When** the staff clicks "تأكيد الإرسال يدوياً", **Then** `confirmManualAssessmentDispatchAction` updates `dispatch_status` to `'sent'` in `appointment_assessment_dispatches`, refreshes modal data, and updates the appointment list summary.
2. **Given** a user triggering automatic WhatsApp dispatch via `dispatchAssessmentFormAction`, **When** the message is dispatched, **Then** `dispatchMode: 'sync'` is enforced, provider adapter succeeds, and the modal card is tagged as sent.
3. **Given** an outbox background worker that dispatches an assessment message, **When** `dispatchOutboxMessage` completes, **Then** `appointment_assessment_dispatches` is updated from `'pending'` to `'sent'`.

---

### User Story 2 - Two Modal Tabs with Count Badges in Headers (Priority: P2)

**Goal**: As clinic staff, I want the modal to organize assessment forms into 2 distinct tabs in the dialog header: "بانتظار التعبئة ({count})" (Awaiting submission) and "المكتملة ({count})" (Completed), so that I can focus on actions needed without visual clutter.

**Why this priority**: Having separate tabs with counts prevents long vertical modal scrolling and clearly distinguishes outstanding clinical requirements from already fulfilled submissions.

**Independent Test**:
- Open the modal on an appointment having 1 pending form and 1 completed form.
- Verify two tab triggers appear with numbers: `بانتظار التعبئة (1)` and `المكتملة (1)`.
- Clicking each tab switches the visible content accordingly.

**Acceptance Scenarios**:
1. **Given** the assessment modal is opened, **When** viewing the header/tabs bar, **Then** two tab triggers are displayed: "بانتظار التعبئة ({pendingCount})" and "المكتملة ({completedCount})".
2. **Given** the "بانتظار التعبئة" tab is active, **When** viewing the content body, **Then** only pending forms and the assign additional form section are displayed.
3. **Given** the "المكتملة" tab is active, **When** viewing the content body, **Then** only completed forms are displayed.

---

### User Story 3 - Completed Tab Submission Details & Open Results in New Tab (Priority: P2)

**Goal**: As clinic staff and dietitians, when I switch to the "المكتملة" (Completed) tab, I can see the exact date and time the patient submitted the assessment, along with an explicit button to open the full submission results in a new browser tab.

**Why this priority**: Dietitians need immediate access to completed clinical responses without navigating away from the appointment calendar or losing their place in the modal.

**Independent Test**:
- On the "المكتملة" tab, verify each card displays `card.submittedAt` formatted in local Arabic/English date-time.
- Verify an "فتح النتائج في نافذة جديدة" (Open results in new tab) button is rendered with `target="_blank"` and `rel="noopener noreferrer"`.
- Clicking the button opens `/admin/online-care/assessments/[id]` in a new browser tab.

**Acceptance Scenarios**:
1. **Given** a completed form card, **When** rendered in the Completed tab, **Then** the submission date and time are clearly displayed.
2. **Given** a completed form card with a `submittedAssessmentId`, **When** clicking "فتح النتائج في نافذة جديدة", **Then** the assessment detail page `/admin/online-care/assessments/${submittedAssessmentId}` opens in a new browser tab.
3. **Given** a completed form card without a specific submission ID, **When** clicking the button, **Then** it opens the assessment review list filtered by the appointment.
