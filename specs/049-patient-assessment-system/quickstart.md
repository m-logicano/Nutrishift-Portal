# Quickstart & Verification Guide: Patient Assessment & Customer Onboarding System

**Feature**: `049-patient-assessment-system`  
**Date**: 2026-11-11  
**Status**: Completed (Phase 1)

---

## 1. Prerequisites & Environment Setup

Verify the required environment variables in `.env.local`:

```bash
ERPNEXT_BASE_URL="https://erpn.nutri-shift.com"
ERPNEXT_API_KEY="your_api_key"
ERPNEXT_API_SECRET="your_api_secret"
FILLOUT_WEBHOOK_SECRET="your_fillout_signing_secret"
GHOST_ADMIN_API_KEY="your_ghost_admin_key_id:your_ghost_admin_hex_secret"
GHOST_URL="https://nutri-shift.com"
UPSTASH_REDIS_REST_URL="http://localhost:8079"
UPSTASH_REDIS_REST_TOKEN="dev_token"
```

---

## 2. End-to-End Validation Scenarios

### Scenario 1: Customer Registration on Zite (Single Entry Point)

Simulate a new visitor registering via the single entry point registration route:

```bash
curl -X POST http://localhost:3000/api/auth/register \
  -H "Content-Type: application/json" \
  -d '{
    "name": "سارة أحمد",
    "email": "sara.ahmed@example.com",
    "password": "Password123!",
    "phone": "01012345678",
    "country": "مصر"
  }'
```

**Expected Outcome**:
- Returns HTTP 200: `{ "success": true, "message": "تم إنشاء الحساب بنجاح", "user": { "email": "sara.ahmed@example.com", "patient_id": "" } }`.
- ERPNext `Lead` created with status `Lead`.
- ERPNext `Customer` created with name `سارة أحمد`.
- ERPNext `Patient` is **NOT** created yet (decoupled clean CRM).
- Ghost CMS member is provisioned with label `Portal-User`.

---

### Scenario 2: Customer Ghost SSO & Free Digital Book Access

Simulate customer clicking "Read Free Digital Guides" in their portal:

```bash
curl -X GET http://localhost:3000/api/portal/sso/ghost \
  -H "Cookie: next-auth.session-token=..."
```

**Expected Outcome**:
- Returns HTTP 302 Redirect to Ghost authenticated member URL:
  `https://nutri-shift.com/ghost/api/admin/members/.../signin_urls/?r=/free-books/`
- User enters Ghost member pages authenticated without typing a password.

---

### Scenario 3: Customer Books Appointment & Registers as Patient

Customer selects clinical service and schedules an appointment:

```bash
# Server Action: registerPatientAndBookAppointment
```

**Expected Outcome**:
- ERPNext `Patient` created (`PAT-00150`) linked to `Customer` (`CUST-00220`).
- `Patient Appointment` scheduled (`APT-2026-0088`).
- Domain event `appointment.scheduled` fires.
- Assessment Dispatcher generates personalized link:
  `https://forms.fillout.com/t/evu5SnvQzaus?code=PAT-00150&appointment=APT-2026-0088&phone=01012345678&name=سارة%20أحمد`
- Link is dispatched via WhatsApp and Email to the patient.

---

### Scenario 4: Automated Pre-filled Assessment Submission (Zero-Conflict)

Patient clicks the link and submits the assessment survey:

```bash
curl -X POST http://localhost:3000/api/webhooks/assessments \
  -H "Content-Type: application/json" \
  -H "x-fillout-signature: your_fillout_signing_secret" \
  -d '{
    "submissionId": "sub_test_auto_01",
    "formId": "evu5SnvQzaus",
    "formName": "1 - Primary Assessment Survey",
    "submittedAt": "2026-11-11T12:00:00Z",
    "urlParameters": {
      "code": "PAT-00150",
      "appointment": "APT-2026-0088"
    },
    "questions": [
      { "id": "juFLKPhHPwitQcn4PWtEFm", "name": "وزنك الحالي (كجم)", "type": "NumberInput", "value": 72 },
      { "id": "kv37", "name": "طولك كام سنتي متر ؟", "type": "NumberInput", "value": 165 },
      { "id": "qg1B5gzqfYsoYd3uQFMup1", "name": "السن", "type": "NumberInput", "value": 29 },
      { "id": "q_gender", "name": "الجنس", "type": "MultipleChoice", "value": "أنثى" }
    ]
  }'
```

**Expected Outcome**:
- Returns HTTP 200 in < 1500ms.
- Response contains `{ "success": true, "status": "Submitted", "patientId": "PAT-00150", "vitalsRecorded": true }`.
- ERPNext `Patient Assessment` record created linked to `patient: PAT-00150` and `appointment: APT-2026-0088`.
- ERPNext `Vital Signs` created with height=165, weight=72, bmi=26.4.
- **Zero conflict! Automatic resolution.**

---

### Scenario 5: Rogue Unregistered Submission Queued as Conflict (Decision B)

Simulate an unverified submission arriving without a `code` or known phone:

```bash
curl -X POST http://localhost:3000/api/webhooks/assessments \
  -H "Content-Type: application/json" \
  -H "x-fillout-signature: your_fillout_signing_secret" \
  -d '{
    "submissionId": "sub_test_unregistered_99",
    "formId": "evu5SnvQzaus",
    "formName": "1 - Primary Assessment Survey",
    "submittedAt": "2026-11-11T12:05:00Z",
    "urlParameters": {},
    "questions": [
      { "id": "epUeujBqgnAPFFc3mQGyJk", "name": "الاسم", "type": "ShortAnswer", "value": "طارق محمود" },
      { "id": "uLGaRgaWL9N6MuwWLSoddE", "name": "رقم الهاتف", "type": "PhoneNumber", "value": "01099887766" },
      { "id": "juFLKPhHPwitQcn4PWtEFm", "name": "وزنك الحالي (كجم)", "type": "NumberInput", "value": 90 }
    ]
  }'
```

**Expected Outcome**:
- HTTP 200 returned acknowledging receipt.
- Response contains `{ "success": true, "status": "Conflict", "patientId": null, "conflictReason": "UNREGISTERED_PATIENT" }`.
- Zero phantom patient records created in ERPNext.
- Appears in `/admin/online-care/assessments?status=conflict` for staff review.

---

### Scenario 6: Clinical File Download Governance (Downloadable vs. View-Only)

Test secure file proxy access controls:

1. **View-Only File (`custom_allow_download: 0`)**:
   - `GET /api/storage/files/FILE-001?action=view` $\rightarrow$ **200 OK** (Streams PDF with `Content-Disposition: inline` and CSP frame-ancestors headers).
   - `GET /api/storage/files/FILE-001?action=download` $\rightarrow$ **403 Forbidden** (`{ "error": "Download is disabled by clinic administration" }`).

2. **Downloadable File (`custom_allow_download: 1`)**:
   - `GET /api/storage/files/FILE-002?action=download` $\rightarrow$ **200 OK** (Streams PDF with `Content-Disposition: attachment; filename="Diet_Plan.pdf"`).

---

### Scenario 7: URL Parameter Tampering Detection (Cross-Validation Guard)

Simulate a submission where the patient modified the query param `code=PAT-00999` while the appointment `APT-2026-0088` belongs to `PAT-00150`:

```bash
curl -X POST http://localhost:3000/api/webhooks/assessments \
  -H "Content-Type: application/json" \
  -H "x-fillout-signature: your_fillout_signing_secret" \
  -d '{
    "submissionId": "sub_tampered_attack_01",
    "formId": "evu5SnvQzaus",
    "formName": "1 - Primary Assessment Survey",
    "submittedAt": "2026-11-11T12:10:00Z",
    "urlParameters": {
      "code": "PAT-00999",
      "appointment": "APT-2026-0088"
    },
    "questions": [
      { "id": "juFLKPhHPwitQcn4PWtEFm", "name": "وزنك الحالي (كجم)", "type": "NumberInput", "value": 85 }
    ]
  }'
```

**Expected Outcome**:
- Cross-validation check detects mismatch between `appointment.patient` (`PAT-00150`) and submitted code (`PAT-00999`).
- Returns HTTP 200 with `{ "success": true, "status": "Conflict", "patientId": null, "conflictReason": "CODE_APPOINTMENT_MISMATCH" }`.
- Prevents clinical data corruption of PAT-00999's chart.

---

### Scenario 8: Ghost SSO Just-In-Time (JIT) Member Reconciliation

Simulate a customer accessing Ghost SSO when initial registration failed to create the Ghost member due to a temporary network blip:

```bash
curl -X GET http://localhost:3000/api/portal/sso/ghost \
  -H "Cookie: next-auth.session-token=..."
```

**Expected Outcome**:
- Endpoint detects missing Ghost member via `findOrCreateGhostMember` fallback.
- Member is provisioned immediately with labels `['Portal-User', 'Free-Member']`.
- Calls `buildGhostSSOUrl` and responds with HTTP 302 redirecting to member-only content.

---

### Scenario 9: Receptionist Registers a Child Under Mother's Family Account (FR-012)

Simulate receptionist registering a walk-in child with the family account toggle enabled:

1. Open `QuickPatientCreateDialog` in Reception Desk.
2. Enter Patient Name: "يوسف أحمد", Age: `8`, Gender: `Male`.
3. Toggle `[x] تابع لحساب عائلي موجود؟ (Part of an existing family account?)`.
4. Search primary phone `01012345678` -> select Mother "سارة أحمد" (`PAT-00100`, `CUST-0020`).
5. Select Family Role: `Child`.
6. Click "تسجيل المريض وإتمام الحجز".

**Expected Outcome**:
- `createWalkInPatientAction` executes with `isFamilyMember: true`, `primaryCustomerId: 'CUST-0020'`, `primaryPatientId: 'PAT-00100'`, `familyRole: 'Child'`.
- ERPNext `Patient` document created with:
  - `patient_name: 'يوسف أحمد'`
  - `customer: 'CUST-0020'`
  - `custom_family_role: 'Child'`
  - `custom_primary_patient: 'PAT-00100'`
- Zero new ERPNext `Customer` accounts created (reuses `CUST-0020`).
- Dialog returns successfully and auto-selects newly created child for the scheduled appointment.

---

## 3. Automated Verification Script

Run the automated test suite covering all modules:

```bash
# Unit & Integration tests for identity resolution, vitals extraction, and download governance
pnpm test src/modules/patients src/modules/assessments src/modules/storage

# Full repository verification gate
pnpm lint && pnpm type-check && pnpm test && pnpm build
```
