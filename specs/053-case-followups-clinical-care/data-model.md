# Data Model: Clinical Case Follow-ups & Multi-Channel Care Hub

**Feature**: `053-case-followups-clinical-care`  
**Date**: 2026-11-11  

---

## 1. Domain Entities & Type Definitions

```mermaid
classDiagram
    class BaseCareSession {
        +string id
        +string patientId
        +string patientName
        +string patientPhone
        +string practitionerId
        +string practitionerName
        +string appointmentDate
        +string slotStartTime
        +number durationMinutes
        +CareSessionStatus status
        +string notes
        +string linkedAssessmentId
    }

    class OnlineCareSession {
        +string modality = 'online-care'
        +string meetingLink
        +SubscriptionTier subscriptionTier
    }

    class ClinicCareSession {
        +string modality = 'physical-clinic'
        +string branchId
        +string branchName
        +string examinationRoom
        +number queueSequence
        +string checkInTimestamp
    }

    class CareAssessment {
        +string assessmentId
        +string patientId
        +string patientName
        +string patientPhone
        +CareModality modality
        +string submittedAt
        +AssessmentStatus status
        +VitalsSummary vitals
        +Record responsesSummary
        +string conflictReason
    }

    class VitalSignsRecord {
        +string id
        +string patientId
        +string patientName
        +string recordedDate
        +string recordedTime
        +string recordedBy
        +VitalsSource source
        +number weightKg
        +number heightCm
        +number bmi
        +string bmiClassification
        +number upperWaistCm
        +number lowerWaistCm
        +number waistToHeightRatio
        +VisceralRisk visceralRisk
        +number bpSystolic
        +number bpDiastolic
        +string notes
        +string inbodyAttachmentUrl
    }

    class NutritionPlanTask {
        +string taskId
        +string patientId
        +string patientName
        +string patientPhone
        +CareModality modality
        +SubscriptionTier tier
        +string dueDate
        +PlanPriority priority
        +PlanTaskStatus status
        +string assignedPractitionerId
    }

    BaseCareSession <|-- OnlineCareSession
    BaseCareSession <|-- ClinicCareSession
```

---

## 2. Enums and Value Types

### `CareModality`
```typescript
export type CareModality = 'online-care' | 'physical-clinic';
```

### `CareSessionStatus`
```typescript
export type CareSessionStatus =
  | 'scheduled'        // Booked, awaiting session time
  | 'waiting'          // In waiting room (online link opened or clinic receptionist checked in)
  | 'in_consultation'  // Video call active or doctor called patient into examination room
  | 'completed'        // Consultation finished
  | 'no_show';         // Patient did not attend
```

### `SubscriptionTier`
```typescript
export type SubscriptionTier =
  | 'free'
  | 'basic'
  | 'comprehensive'
  | 'intensive'
  | 'vip';
```

### `VitalsSource`
```typescript
export type VitalsSource =
  | 'physical-clinic'      // Recorded on-site by clinic doctor or triage nurse
  | 'online-care'          // Self-reported via Fillout online assessment
  | 'inbody_scan';         // Direct InBody bioimpedance device reading
```

### `VisceralRisk`
```typescript
export type VisceralRisk = 'Normal' | 'Elevated' | 'High Risk';
```

---

## 3. Entity Relationships & Storage Mapping

| Domain Entity | Primary Storage Source | Mapping Key / DocType | Synchronization |
|---|---|---|---|
| `OnlineCareSession` | ERPNext MariaDB | `Patient Appointment` (`custom_modality='Telehealth'`) | Read/Write via ERPNext REST API |
| `ClinicCareSession` | ERPNext MariaDB | `Patient Appointment` (`custom_modality='In-Clinic'`) | Read/Write via ERPNext REST API |
| `CareAssessment` | ERPNext MariaDB | `Patient Assessment` DocType | Dual-written via Fillout webhook + on-site clinical intake |
| `VitalSignsRecord` | ERPNext MariaDB | `Vital Signs` DocType | Auto-computed via `computeClinicalMetrics()`, cached in Redis tag `doctype-vital_signs` |
| `NutritionPlanTask` | ERPNext / Redis | `Clinical File` (`file_category='Diet Plan'`) & active appointments | Calculated from subscription cycle dates and clinical review schedule |

---

## 4. Validation Rules & State Transitions

### CareSession State Transitions:
```text
scheduled ──► waiting ──► in_consultation ──► completed
    │             │
    └──► no_show ◄┘
```
- A session cannot transition to `completed` without passing through `in_consultation` or `waiting`.
- Status updates must emit an immutable audit log entry capturing actor, previous state, and new state.

### Vitals Metrics Calculation:
- **BMI**: $\text{BMI} = \frac{\text{weight (kg)}}{(\text{height (m)})^2}$.
- **WHtR**: $\text{WHtR} = \frac{\text{waist (cm)}}{\text{height (cm)}}$.
  - $\text{WHtR} < 0.50 \implies \text{Normal}$
  - $0.50 \le \text{WHtR} < 0.60 \implies \text{Elevated}$
  - $\text{WHtR} \ge 0.60 \implies \text{High Risk}$
- **BMR (Mifflin-St Jeor)**:
  - Males: $10 \times \text{weight} + 6.25 \times \text{height} - 5 \times \text{age} + 5$
  - Females: $10 \times \text{weight} + 6.25 \times \text{height} - 5 \times \text{age} - 161$
