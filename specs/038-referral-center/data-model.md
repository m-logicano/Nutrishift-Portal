# Data Model: Referral Center (Feature 038)

## 1. Enums
- **ReferralScope**: `THIS_TENANT`, `INTERNAL_NETWORK`, `CONTRACTED`, `KNOWN_EXTERNAL`, `EXTERNAL`
- **ReferralStatus**: `PENDING`, `ACCEPTED`, `REJECTED`, `SCHEDULED`, `ATTENDED`, `CLOSED_LOOP`, `CANCELLED`
- **UrgencyLevel**: `ROUTINE`, `URGENT`, `EMERGENCY`
- **FacilityType**: `HOSPITAL`, `CLINIC`, `LAB`, `IMAGING_CENTER`, `SPECIALIST_CENTER`, `EMERGENCY`, `PHYSIOTHERAPY`, `OTHER`

## 2. Core Entities

### ClinicalReferral
- `id`: string (UUID)
- `referralNumber`: string (e.g. `REF-20261108-001`)
- `patientId`: string
- `patientName`: string
- `patientPhone`: string
- `orderingPractitionerId`: string
- `orderingPractitionerName`: string
- `scope`: ReferralScope
- `targetFacilityType`: FacilityType
- `targetOperatorId`?: string | null
- `targetOperatorName`?: string | null
- `targetTenantId`?: string | null
- `contractedFacilityId`?: string | null
- `externalFacilityName`?: string | null
- `externalFacilityAddress`?: string | null
- `externalContact`?: string | null
- `specialtiesRequired`: string[]
- `reasons`: string[]
- `referralGoal`: string
- `clinicalNotes`?: string
- `urgency`: UrgencyLevel
- `status`: ReferralStatus
- `sla`: SlaTracking
- `preAuth`?: PayerPreAuth
- `response`?: ReferralResponse
- `createdAt`: string (ISO 8601)
- `updatedAt`: string (ISO 8601)

### SlaTracking
- `orderedAt`: string
- `targetResponseDeadline`: string
- `targetAppointmentDeadline`: string
- `isEscalated`: boolean

### ReferralResponse
- `respondedAt`: string
- `respondedBy`: string
- `responseNotes`?: string
- `scheduledAppointmentId`?: string
- `findingsSummary`?: string
- `findingsDocumentUrl`?: string
