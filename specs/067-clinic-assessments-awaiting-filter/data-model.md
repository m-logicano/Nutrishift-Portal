# Data Model: Clinic Care Assessments Awaiting Filling Filter & Review Workflow

**Feature**: `067-clinic-assessments-awaiting-filter`  
**Status**: Ready  

---

## 1. Entities & Schema Extensions

### 1.1 `AppointmentAssessmentDispatch` (MariaDB: `appointment_assessment_dispatches`)
Existing table created in migration `034-create-patient-assessments-table.sql` and altered in `035-assessment-forms-and-rules.sql`.

| Column | Type | Nullable | Description |
|---|---|---|---|
| `id` | `VARCHAR(36)` | No | PK UUID |
| `appointment_id` | `VARCHAR(140)` | No | Indexed reference to ERPNext `Patient Appointment` |
| `patient_id` | `VARCHAR(140)` | No | ERPNext `Patient` ID |
| `patient_name` | `VARCHAR(255)` | No | Patient full name |
| `patient_phone` | `VARCHAR(50)` | Yes | Patient mobile phone for WhatsApp |
| `patient_email` | `VARCHAR(255)` | Yes | Patient email |
| `form_id` | `VARCHAR(64)` | No | Target form ID (e.g. `evu5SnvQzaus`) |
| `assessment_url` | `TEXT` | No | Deterministic Fillout personalized link |
| `primary_channel` | `ENUM('whatsapp', 'email')` | No | Primary delivery channel |
| `dispatch_status` | `ENUM('pending', 'sent', 'partial', 'skipped_no_provider', 'failed')` | No | Outbound delivery outcome |
| `submitted_assessment_id` | `VARCHAR(36)` | Yes | **Crucial Key**: NULL until patient completes form; populated with UUID from `patient_assessments` |
| `created_at` | `DATETIME` | No | Cairo timestamp of creation/dispatch |

---

### 1.2 `CareAssessmentListItem` (Domain Contract)

Extended in `src/modules/care/domain/care-gateway.interface.ts`:

```typescript
export interface CareAssessmentListItem {
  name: string;
  id?: string;
  assessment_name?: string;
  assessment_date?: string;
  patient: string | null;
  patientName?: string | null;
  patientPhone?: string | null;
  customer: string | null;
  appointment: string | null;
  status: string; // 'Submitted' | 'In_Review' | 'Approved' | 'Conflict' | 'Archived' | 'Sent_Awaiting'
  weight_kg: number | null;
  height_cm: number | null;
  bmi: number | null;
  conflictReason?: string | null;
  warnings?: string[];
  clinicalFlags?: ClinicalFlags;
  version?: number;
  
  // Dispatched awaiting fields
  isDispatchedAwaiting?: boolean;
  dispatchStatus?: DispatchStatus;
  assessmentUrl?: string;
  formId?: string;
}
```

---

## 2. State Transitions & Lifecycle

```mermaid
stateDiagram-v2
    [*] --> Sent_Awaiting: Appointment Scheduled & Form Dispatched
    
    state "مرسل وبانتظار التعبئة (Sent_Awaiting)" as Sent_Awaiting {
        [*] --> Dispatched: Link Generated (WhatsApp/Email)
        Dispatched --> Resent: Manual Staff Resend
    }

    Sent_Awaiting --> Submitted: Webhook Received (Form Completed)
    
    state "استبيانات بانتظار التدقيق (Intake Audit)" as IntakeAudit {
        Submitted --> In_Review: Doctor Opens & Starts Review
        In_Review --> Approved: Doctor Approves with Clinical Notes
        Submitted --> Approved: Direct Approval
        Submitted --> Conflict: Patient Identity Unmatched
        Conflict --> Submitted: Conflict Resolved
        Approved --> Archived: Consultation Cycle Complete
    }

    Approved --> [*]: Medical Record & Vitals Synced to ERPNext
```

---

## 3. Query Logic for `Sent_Awaiting`

```sql
SELECT 
  id,
  appointment_id,
  patient_id,
  patient_name,
  patient_phone,
  form_id,
  assessment_url,
  primary_channel,
  dispatch_status,
  created_at
FROM appointment_assessment_dispatches
WHERE submitted_assessment_id IS NULL
  AND dispatch_status IN ('pending', 'sent', 'partial')
ORDER BY created_at DESC
LIMIT 100;
```
Filtered in-memory against `cohort.clinicAppointmentIds` (for `/admin/clinic-care/assessments`) or `cohort.onlineAppointmentIds` (for `/admin/online-care/assessments`).
