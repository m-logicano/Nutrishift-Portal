# Phase 1: Data Model — 3-Symptoms Complaint Form Integration

**Feature**: `089-symptoms-complaint-form`  
**Date**: 2026-11-22  
**Status**: Completed  

---

## Entity Definitions

### 1. `ChiefComplaintItem`
Represents an individual symptom or complaint extracted from the form.

| Field | Type | Required | Description |
|---|---|---|---|
| `order` | `number` (1, 2, or 3) | Yes | Complaint priority/order (Primary, Secondary, Tertiary) |
| `symptom` | `string` | Yes | Name or description of the symptom |
| `severity` | `number \| string \| null` | No | Numeric score (1–10) or qualitative grade ('mild' \| 'moderate' \| 'severe') |
| `duration` | `string \| null` | No | How long the symptom has been present (e.g. "3 days", "2 weeks") |
| `aggravatingFactors` | `string \| null` | No | Triggers or circumstances worsening the symptom |
| `relievingFactors` | `string \| null` | No | Factors or medications that alleviate the symptom |
| `notes` | `string \| null` | No | Additional patient observations |

---

### 2. `SymptomsComplaintSections`
The structured output produced by `SymptomsComplaintSchemaAdapter.extractSections()` and stored in `patient_assessments.sections_json`.

```typescript
export interface SymptomsComplaintSections {
  chiefComplaints: {
    items: ChiefComplaintItem[];
    submittedAt?: string;
    totalReported: number;
    patientGeneralRemarks?: string | null;
  };
  vitals?: {
    weightKg?: number | null;
    heightCm?: number | null;
    age?: number | null;
    gender?: 'Male' | 'Female' | 'Other' | null;
  };
  genericQA?: Record<string, unknown>;
}
```

---

### 3. `AssessmentFormDefinition` (Catalog Row in `assessment_forms`)
The persisted catalog entry in the MariaDB `assessment_forms` table.

```sql
INSERT INTO assessment_forms (
  form_id,
  form_kind,
  title_ar,
  title_en,
  description_ar,
  description_en,
  platform,
  base_url,
  url_params_json,
  erpnext_template_name,
  schema_adapter_key,
  allow_multiple_per_appointment,
  is_default_fallback,
  is_active,
  sort_order,
  updated_by
) VALUES (
  '3-symptoms-complain-form',
  'external',
  'استمارة الأعراض والشكاوى الرئيسية (3 أعراض)',
  '3-Symptoms & Chief Complaints Intake',
  'استمارة مخصصة لتقييم أهم 3 شكاوى إكلينيكية وأعراض يواجهها المريض مع قياس شدتها وتأثيرها.',
  'Focused clinical intake questionnaire capturing up to 3 chief complaints, severity, duration, and aggravating factors.',
  'fillout',
  'https://forms.fillout.com/t/3-symptoms-complain-form',
  JSON_OBJECT(
    'codeKey', 'code',
    'appointmentKey', 'appointment',
    'phoneKey', 'phone',
    'nameKey', 'name'
  ),
  'Nutrition Assessment Template',
  'symptoms_complaint_v1',
  1,
  0,
  1,
  25,
  'system_migration_042'
);
```

---

### 4. `AssessmentAssignmentRule` (Assignment Row in `assessment_assignment_rules`)

```sql
INSERT INTO assessment_assignment_rules (
  id,
  form_id,
  rule_name,
  assignment_mode,
  match_scope,
  match_value,
  priority,
  trigger_timing,
  dispatch_channels_json,
  is_active,
  updated_by
) VALUES (
  'rule_seed_symptoms_follow_up_attach',
  '3-symptoms-complain-form',
  'متابعة عيادة — إرفاق استمارة الأعراض الـ 3 وإرسال عند الطلب',
  'auto_attach_manual_send',
  'service_type',
  'follow_up',
  35,
  'on_booking',
  JSON_ARRAY('whatsapp'),
  1,
  'system_migration_042'
);
```

---

## State Transitions & Ledger Ingestion Flow

```mermaid
sequenceDiagram
    autonumber
    actor Patient
    participant Fillout as Fillout.com
    participant Webhook as /api/webhooks/assessments
    participant Action as ingestAssessmentAction
    participant Adapter as SymptomsComplaintSchemaAdapter
    participant DB as MariaDB (patient_assessments)
    participant ERPNext as ERPNext Healthcare API

    Patient->>Fillout: Submits 3-Symptoms Form
    Fillout->>Webhook: POST Webhook (signature header + body)
    Webhook->>Webhook: verifyFilloutWebhookRequest (HMAC check)
    Webhook->>DB: Check deduplication (existsByExternalSubmissionId)
    Webhook->>Action: ingestAssessmentAction(payload)
    Action->>Adapter: extractSections(questions)
    Adapter-->>Action: sections.chiefComplaints + vitals
    Action->>Action: resolvePatientIdentity(code, phone, name)
    Action->>DB: INSERT into patient_assessments (status = 'Submitted')
    Action->>ERPNext: Project to Patient Assessment
    ERPNext-->>Action: Sync confirmed (status = 'synced')
    Action->>DB: UPDATE syncStatus
    Action-->>Webhook: Return 200 OK (assessmentId)
```
