# Data Model: Doctor Duty Telemetry & Patient TV Signage

**Feature**: `025-doctor-duty-card-and-tv-signage`  
**Date**: 2026-11-06  
**Status**: Completed  

---

## 1. Domain Entities

```
 ┌────────────────────────────────────────────────────────┐
 │                   DoctorDutyTelemetry                  │
 ├────────────────────────────────────────────────────────┤
 │ practitionerId: string                                 │
 │ practitionerName: string                               │
 │ specialityArabic: string                               │
 │ roomNumber: string                                     │
 │ avatarUrl?: string                                     │
 │ status: 'in_consultation' | 'break' | 'delayed' | 'off'│
 │ shiftStart: string (HH:mm)                             │
 │ shiftEnd: string (HH:mm)                               │
 │ actualClockIn?: string (HH:mm)                         │
 │ elapsedShiftMinutes: number                            │
 │ totalShiftMinutes: number                              │
 │ progressPercentage: number                             │
 │ completedVisitsCount: number                           │
 │ waitingQueueCount: number                              │
 │ punctualityPercentage: number                          │
 │ avgConsultationMinutes: number                         │
 └────────────────────────────────────────────────────────┘
                             │
                             ▼
 ┌────────────────────────────────────────────────────────┐
 │                   PatientTvQueueState                  │
 ├────────────────────────────────────────────────────────┤
 │ clinicId: string                                       │
 │ clinicNameArabic: string                               │
 │ roomBadge: string                                      │
 │ doctor: DoctorDutyTelemetry                            │
 │ nowServing: ActiveCallingTicket | null                 │
 │ nextInLine: UpcomingQueueTicket | null                 │
 │ upcomingStream: UpcomingQueueTicket[]                  │
 │ lastUpdatedTimestamp: string (ISO)                     │
 │ marqueeAnnouncements: string[]                         │
 │ mobileTrackingUrl: string                              │
 └────────────────────────────────────────────────────────┘
```

---

## 2. Field Specifications

### 2.1 `DoctorDutyTelemetry`

| Field | Type | Required | Description & Validation |
|---|---|---|---|
| `practitionerId` | `string` | Yes | Unique ID of the doctor (e.g. `PRAC-004`). |
| `practitionerName` | `string` | Yes | Full name in Arabic (e.g. `د. طارق عبد الرحمن المرزوقي`). |
| `specialityArabic` | `string` | Yes | Doctor's clinical specialty label. |
| `roomNumber` | `string` | Yes | Clinic room identifier (e.g. `304` or `C-03`). |
| `avatarUrl` | `string` | No | Optional profile photo URL. |
| `status` | `enum` | Yes | `'in_consultation'` \| `'break'` \| `'delayed'` \| `'off'`. |
| `shiftStart` | `string` | Yes | Scheduled shift start in `HH:mm` format (24h or 12h Arabic). |
| `shiftEnd` | `string` | Yes | Scheduled shift end in `HH:mm` format. |
| `actualClockIn` | `string` | No | Recorded biometric or manual check-in timestamp. |
| `progressPercentage` | `number` | Yes | $0 \le \text{percentage} \le 100$, derived from elapsed time. |
| `completedVisitsCount`| `number` | Yes | Count of patients marked completed today ($\ge 0$). |
| `waitingQueueCount` | `number` | Yes | Current patients waiting in queue ($\ge 0$). |
| `punctualityPercentage`| `number`| Yes | Calculated attendance score ($0–100$). |
| `avgConsultationMinutes`| `number`| Yes | Moving average duration per exam in minutes. |

---

### 2.2 `ActiveCallingTicket` (Now Serving)

| Field | Type | Required | Description |
|---|---|---|---|
| `ticketNumber` | `string` | Yes | Serialized queue code (e.g. `A-42` or `#T-108`). |
| `patientName` | `string` | Yes | Full patient name (masked if privacy mode enabled). |
| `patientFileNumber`| `string` | Yes | Medical Record Number (e.g. `MRN-88219`). |
| `callTimestamp` | `string` | Yes | Exact time called into the room. |
| `elapsedConsultationMinutes` | `number` | Yes | Live ticking minutes since entrance. |
| `targetDoorArabic`| `string` | Yes | Clear direction text (e.g. `الباب رقم 3 مباشرة`). |

---

### 2.3 `UpcomingQueueTicket` (Next & Queue Stream)

| Field | Type | Required | Description |
|---|---|---|---|
| `ticketNumber` | `string` | Yes | Serialized ticket identifier. |
| `patientName` | `string` | Yes | Patient name or display alias. |
| `scheduledTime` | `string` | Yes | Scheduled appointment time. |
| `estimatedWaitMinutes` | `number` | Yes | Dynamic projected wait time based on preceding exams. |
| `status` | `enum` | Yes | `'waiting_in_lounge'` \| `'vital_signs_ready'` \| `'arrived'`. |

---

## 3. State Transitions

```
[ Scheduled Shift Start ] ──(Doctor Clock-in)──► [ Duty Active: In Consultation ]
                                                            │
                 ┌──────────────────────────────────────────┴────────────────────────┐
                 ▼                                                                   ▼
       [ Short Break (10m) ]                                            [ Call Next Patient (A-42) ]
                 │                                                                   │
                 └───────────────(Resume Exam)──────────────┐                        ▼
                                                            │           [ Play Chime & Pulse TV Display ]
                                                            │                        │
                                                            │                        ▼
                                                            └─────────── [ Complete Exam & Ledger Record ]
```
