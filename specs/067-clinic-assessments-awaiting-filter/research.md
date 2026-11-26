# Research: Clinic Care Assessments Awaiting Filling Filter & Review Workflow

**Feature**: `067-clinic-assessments-awaiting-filter`  
**Status**: Completed  

---

## 1. Research Decisions & Findings

### Decision 1: Querying Dispatched But Unsubmitted Forms
- **Decision**: Query `appointment_assessment_dispatches` where `submitted_assessment_id IS NULL` and `dispatch_status IN ('pending', 'sent', 'partial')`, filtered by modality cohort from `ERPNextCareGateway.getModalityCohort()`.
- **Rationale**: 
  - `appointment_assessment_dispatches` is the authoritative MariaDB source of truth for all outbound intake form dispatches.
  - When a form is completed via Fillout webhook, `submitted_assessment_id` is linked immediately. When it is `NULL`, the patient is actively in the "Waiting to Fill Form" phase.
  - Reusing `getModalityCohort()` ensures zero mismatch between physical-clinic and online-care appointments.
- **Alternatives Considered**:
  - *Adding an ERPNext DocType for dispatches*: Rejected. MariaDB is the established transactional repository for assessment dispatches (Principle IV - Non-destructive external integration).
  - *Querying Fillout API directly*: Rejected. Slow, rate-limited, and violates fail-loud local MariaDB caching.

---

### Decision 2: Unified Interface Contract (`CareAssessmentListItem`)
- **Decision**: Extend `CareAssessmentListItem` with optional dispatch fields:
  ```ts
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
- **Rationale**: Reuses the clean `AssessmentsQueueView` component for both `/admin/clinic-care/assessments` and `/admin/online-care/assessments` without code duplication or competing view components.
- **Alternatives Considered**:
  - *Creating a separate `DispatchesQueueView`*: Violates DRY and introduces presentation fragmentation. A tabbed/filtered table in `AssessmentsQueueView` delivers a unified mental model for clinicians.

---

### Decision 3: Row Action Discrimination for Unsubmitted Forms
- **Decision**: In `AssessmentsQueueView`, check `item.isDispatchedAwaiting`:
  - If `true`: Render **Copy URL**, **Open Form**, and **WhatsApp Resend** buttons directly on the row. Do NOT render the link to `/admin/online-care/assessments/[id]` (which would 404 because no submission document exists).
  - If `false` (submitted): Render **View Assessment (عرض التقييم)** button linking to the review cockpit, plus **Resolve Conflict** button if `status === 'Conflict'`.
- **Rationale**: Fails loud and prevents broken navigation while providing high-utility actions right where clinic doctors and receptionists need them.

---

### Decision 4: Doctor Review & Approval Workflow Architecture
- **Decision**: Retain and document the existing, robust `transitionAssessmentStatusAction` and `AssessmentReviewActionsBar`:
  - Clinician opens submitted assessment -> inspects answers and alerts -> enters optional notes -> clicks **"اعتماد التقييم" (Approve)**.
  - Server action validates optimistic lock `version`, updates MariaDB `status = 'Approved'`, logs authenticated doctor email in `audit_logs`, and syncs vitals & assessment to ERPNext.
- **Rationale**: Architecture is already clean, secure, and compliant with Constitution Principles I (Fail Loud), II (No Hardcoded Values), and VI (Strict Type Safety).
