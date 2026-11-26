# Feature Specification: 087-food-recall-google-form-portal-integration

**Feature Branch**: `087-food-recall-google-form-portal-integration`  
**Created**: 2026-11-21  
**Status**: Ready for Planning  
**Input**: User description: "Record 72-Hour Food Recall Google Form (1ly3BoekCJ9OmoGIP6yIbAsJVxkYAqrOauy4-y77s02w) in Nutrishift Portal and configure auto-assign manual send assignment rule for registered patients"

---

## 1. Executive Summary

In a prior automation workflow (conversation `2710cc9c-226d-42cb-890d-8d93bc463a08`), Nutrishift created a streamlined, zero-friction 72-Hour Food Recall Google Form:
- **Title**: `جدول الاسترجاع الغذائي لـ 72 ساعة | عيادات نيوترشيفت (72-Hour Food Recall)`
- **Google Form ID**: `1ly3BoekCJ9OmoGIP6yIbAsJVxkYAqrOauy4-y77s02w`
- **Public URL**: `https://docs.google.com/forms/d/e/1FAIpQLSdtLkQHqwsoDzsrWTx7SzO-R3wCzPOPcVvlJfdZF7kUAfY9MA/viewform`

However, this form was never recorded into `Nutrishift-Portal`'s assessment form catalog (`assessment_forms`), and the existing seed in `assessment_forms` currently points to an obsolete Fillout placeholder (`https://forms.fillout.com/t/nutrishift-food-recall-72h`). Furthermore, the existing assignment rule is set to `manual_only`, meaning the form is never automatically associated with incoming registered patients or appointments.

This feature integrates the live Google Form into Nutrishift Portal and establishes an **`auto_attach_manual_send`** rule:
1. **Catalog Registration**: Register the live Google Form in `assessment_forms` (and `src/config/forms/seed-catalog.ts`) with `platform: 'google_forms'` and field-level URL parameter prefilling for patient code, name, phone, and email.
2. **Auto-Attach, Manual-Send Rule**: Update/seed `assessment_assignment_rules` so that when a registered patient books an appointment, the 72-hour recall form is automatically attached as an assessment dispatch record in `pending` status, but **not** sent immediately via automated bots. Clinicians or receptionists can review and trigger the WhatsApp dispatch manually with one click.
3. **Idempotent DB Migration & Seeding**: Provide migration `040-seed-google-forms-food-recall-and-rule.sql` ensuring existing MariaDB instances reflect these changes safely without breaking existing records.

---

## 2. User Scenarios & Testing *(mandatory)*

### User Story 1 - Auto-Attach Food Recall Form on Patient Booking (Priority: P1)

As a clinic receptionist or dietitian,  
I want the 72-Hour Food Recall Google Form to automatically attach to newly booked patient appointments without being blasted automatically,  
So that the form instance is immediately ready in the patient's record and appointment dispatch list, waiting for clinical staff to manually dispatch it when appropriate.

**Why this priority**: Core clinical workflow requirement. Eliminates manual searching and attaching of forms while honoring the clinic's policy of personal clinician-to-patient communication.

**Independent Test**:  
1. Book an appointment for a registered patient via reception desk or `bookAppointmentAction`.
2. Inspect `appointment_assessment_dispatches` in the database.
3. Verify a dispatch row is generated for form `nutrishift-food-recall-72h` with `assignment_source = 'rule_auto'`, `dispatch_status = 'pending'`, and a personalized URL.
4. Verify no automated message is dispatched immediately to WhatsApp outbox for this form.

**Acceptance Scenarios**:
1. **Given** an active rule with `assignment_mode: 'auto_attach_manual_send'` for `nutrishift-food-recall-72h`, **When** an appointment is created for a patient, **Then** `appointment_assessment_dispatches` contains an attached record for the appointment and form.
2. **Given** the form is attached via `auto_attach_manual_send`, **When** the booking action completes, **Then** the auto-dispatch channel logic skips sending this form (unlike `auto_on_booking` forms).

---

### User Story 2 - Personalized Google Forms URL Generation (Priority: P1)

As a clinic staff member,  
I want the generated assessment URL for the 72-Hour Food Recall to pre-fill the patient's full name, phone number, client code, and email in Google Forms,  
So that the patient does not need to re-type their personal information and submissions map 1:1 with their clinical records.

**Why this priority**: Eliminates data entry errors and friction for the patient, ensuring downstream AI analysis maps accurately to the right patient ID.

**Independent Test**:  
1. Call `buildPersonalizedAssessmentUrl` with patient ID `NS-10492`, patient name `محمود الشريف`, phone `+201012345678`, and form `nutrishift-food-recall-72h`.
2. Verify the output URL contains Google Form prefill query parameters (`entry.1c90b87f`, `entry.33728e0c`, `entry.25e2f1d5`).

**Acceptance Scenarios**:
1. **Given** patient metadata and form config for `nutrishift-food-recall-72h`, **When** generating the personalized link, **Then** the resulting URL targets `https://docs.google.com/forms/d/e/1FAIpQLSdtLkQHqwsoDzsrWTx7SzO-R3wCzPOPcVvlJfdZF7kUAfY9MA/viewform` with valid prefill entry IDs.

---

### User Story 3 - Manual Dispatch from Appointments Modal / Patient Profile (Priority: P2)

As a dietitian or receptionist,  
I want to view the attached 72-Hour Food Recall in the Appointment Assessments Modal and click "إرسال عبر واتساب" (Send via WhatsApp),  
So that the patient receives their personalized link at the exact time decided by the clinical team.

**Why this priority**: Gives clinicians full control over timing (e.g. sending before an initial consultation or after a follow-up assessment).

**Independent Test**:  
1. Open the Appointment Assessments modal for a booking that has the attached food recall.
2. Verify the form is displayed with status "قيد الانتظار" (Pending).
3. Click "إرسال الرابط" (Send Link).
4. Verify the link is dispatched to the communications outbox and the status updates to "تم الإرسال" (Sent).

**Acceptance Scenarios**:
1. **Given** an appointment with an attached pending food recall form, **When** staff triggers manual dispatch, **Then** `dispatchAssessmentAction` queues the WhatsApp message and transitions the dispatch row to `sent` or `queued`.

---

## 3. Edge Cases

- **Missing Patient Phone Number**: If a patient has no recorded WhatsApp number, manual dispatch must fail loud with an explicit error alert advising staff to update the patient's phone number first.
- **Duplicate Booking Rules**: If both a general rule and a modality-specific rule match the appointment, the rule resolver must deduplicate by `formId`, applying the rule with the lowest priority number.
- **Existing Fillout Dispatch Records**: Any existing historical dispatch rows pointing to the old Fillout URL must remain unchanged; new dispatches will use the updated Google Form URL.

---

## 4. Requirements *(mandatory)*

### Functional Requirements

- **FR-001**: System MUST record the 72-Hour Food Recall Google Form in `assessment_forms` with `platform: 'google_forms'` and `base_url: 'https://docs.google.com/forms/d/e/1FAIpQLSdtLkQHqwsoDzsrWTx7SzO-R3wCzPOPcVvlJfdZF7kUAfY9MA/viewform'`.
- **FR-002**: System MUST configure `url_params_json` for `nutrishift-food-recall-72h` mapping `nameKey` -> `entry.1c90b87f`, `phoneKey` -> `entry.33728e0c`, `codeKey` -> `entry.25e2f1d5`, and `emailKey` -> `entry.37105763`.
- **FR-003**: System MUST provide an assignment rule in `assessment_assignment_rules` (`rule_seed_food_recall_auto_attach`) with `assignment_mode: 'auto_attach_manual_send'`, `match_scope: 'all_appointments'`, `priority: 45`, `trigger_timing: 'on_booking'`, and `is_active: 1`.
- **FR-004**: System MUST ensure `buildPersonalizedAssessmentUrl` correctly appends Google Forms prefill parameters without breaking existing Fillout or internal forms.
- **FR-005**: System MUST provide an idempotent SQL migration `040-seed-google-forms-food-recall-and-rule.sql` and update `src/config/forms/seed-catalog.ts` to maintain single source of truth across fresh seeds and production migrations.
- **FR-006**: System MUST pass the full verification gate (`pnpm lint && pnpm type-check && pnpm test && pnpm build`).
