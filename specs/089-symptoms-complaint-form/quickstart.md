# Quickstart: 3-Symptoms Complaint Form Integration

**Feature**: `089-symptoms-complaint-form`  
**Date**: 2026-11-22  
**Status**: Completed  

---

## Prerequisites

1. Local MariaDB running on port 3307 with database `nutrishift-portal`.
2. Redis running on localhost:6379 (or memory fallback enabled).
3. Webhook secret configured in `.env.local` (`ASSESSMENT_WEBHOOK_SECRET`).

---

## Step 1: Run Database Migration & Seeds

Execute migration 042 to seed the 3-Symptoms Complaint Form and its assignment rule:

```powershell
& "C:\wamp64\bin\mariadb\mariadb11.4.9\bin\mysql.exe" -h 127.0.0.1 -P 3307 -u root -D "nutrishift-portal" -e "source src/server/db/migrations/042-seed-3-symptoms-complaint-form-and-rules.sql;"
```

**Verification**:
```powershell
& "C:\wamp64\bin\mariadb\mariadb11.4.9\bin\mysql.exe" -h 127.0.0.1 -P 3307 -u root -D "nutrishift-portal" -e "SELECT form_id, title_ar, schema_adapter_key, is_active FROM assessment_forms WHERE form_id = '3-symptoms-complain-form';"
```
Expected output:
```text
form_id                   title_ar                                  schema_adapter_key      is_active
3-symptoms-complain-form  استمارة الأعراض والشكاوى الرئيسية (3 أعراض)  symptoms_complaint_v1   1
```

---

## Step 2: Run Automated Tests

Execute the unit tests for the schema adapter and webhook ingestion:

```bash
pnpm test src/config/forms/__tests__/symptoms-complaint.adapter.test.ts
```

Execute full verification suite:
```bash
pnpm lint && pnpm type-check && pnpm test
```

---

## Step 3: Test Webhook Ingestion Scenario

Send a mock Fillout webhook submission:

```bash
curl -X POST "http://localhost:3000/api/webhooks/assessments?secret=$ASSESSMENT_WEBHOOK_SECRET" \
  -H "Content-Type: application/json" \
  -d '{
    "submissionId": "test_symptoms_sub_001",
    "formId": "3-symptoms-complain-form",
    "formName": "3-Symptoms Complaint Form",
    "submittedAt": "2026-11-22T03:15:00.000Z",
    "urlParameters": {
      "code": "PAT-00001",
      "appointment": "APT-2026-0001",
      "phone": "01012345678",
      "name": "محمود أحمد"
    },
    "questions": [
      { "id": "q_symptom_1", "name": "الشكوى الأولى / العرض الأول", "type": "ShortAnswer", "value": "انتفاخ مستمر بعد الوجبات" },
      { "id": "q_severity_1", "name": "شدة العرض الأول (1-10)", "type": "Scale", "value": 8 },
      { "id": "q_duration_1", "name": "مدة استمرار العرض الأول", "type": "ShortAnswer", "value": "منذ أسبوعين" },
      { "id": "q_symptom_2", "name": "الشكوى الثانية", "type": "ShortAnswer", "value": "خمول وإرهاق شديد بعد العصر" },
      { "id": "q_severity_2", "name": "شدة العرض الثاني (1-10)", "type": "Scale", "value": 6 },
      { "id": "q_symptom_3", "name": "الشكوى الثالثة", "type": "ShortAnswer", "value": "صداع متكرر عند الاستيقاظ" },
      { "id": "q_severity_3", "name": "شدة العرض الثالث (1-10)", "type": "Scale", "value": 5 }
    ]
  }'
```

**Expected Response**:
```json
{
  "success": true,
  "assessmentId": "<uuid>",
  "status": "Submitted",
  "patientId": "PAT-00001",
  "message": "Assessment linked and synced cleanly"
}
```

---

## Step 4: Verify in Admin UI

1. Open `/admin/settings/assessments/forms` in the browser.
2. Confirm `3-symptoms-complain-form` appears in the catalog table with active status.
3. Open an appointment in `/admin/appointments` or the clinic desk.
4. Click **Assessments Modal** (`AppointmentAssessmentsModal`).
5. Verify `3-symptoms-complain-form` is listed among available forms and generating prefilled URLs with `code`, `appointment`, `phone`, and `name`.
