# Data Model: Appointment Lifecycle States

## State Machine Definition

```mermaid
stateDiagram-v2
    [*] --> Scheduled: Booking
    Scheduled --> CheckedIn: تسجيل الحضور (Check-In)
    Open --> CheckedIn: تسجيل الحضور (Check-In)
    CheckedIn --> InExamination: إدخال للكشف (Admit to Doctor)
    InExamination --> Closed: إنهاء الكشف (Complete Consultation)
    Scheduled --> Cancelled: إلغاء الموعد
    CheckedIn --> Cancelled: إلغاء الموعد
    Scheduled --> NoShow: تسجيل غياب (No-Show)
    CheckedIn --> Scheduled: إعادة للانتظار (Revert)
    InExamination --> CheckedIn: إعادة للانتظار (Revert)
```

## Status Values & Arabic Labels

| English Code | Canonical Status | Arabic Label | UI Action Trigger |
|---|---|---|---|
| `Scheduled` | Scheduled | مجدول | — |
| `Open` | Open | مفتوح | — |
| `Checked In` | Checked In | حاضر بالعيادة | `تسجيل الحضور` |
| `In Examination` | In Examination | داخل غرفة الكشف | `إدخال للكشف` |
| `Closed` | Closed | مكتمل | `إنهاء الكشف` |
| `Cancelled` | Cancelled | ملغي | `إلغاء الموعد` |
| `No-Show` | No Show | غياب (لم يحضر) | `تسجيل غياب` |
| `Rescheduled` | Rescheduled | معاد جدولته | `إعادة جدولة` |

---

## ERPNext Dual-Field Mapping & Storage Specs

| Domain Status | ERPNext `status` (Standard) | ERPNext `custom_clinical_status` | Timestamp / Extra Fields |
|---|---|---|---|
| `Scheduled` | `Scheduled` | `null` | — |
| `Checked In` | `Checked In` | `Waiting` | `custom_check_in_timestamp`: `YYYY-MM-DD HH:mm:ss` |
| `In Examination` | `Checked In` | `In Examination` | — |
| `Closed` | `Closed` | `Completed` | — |
| `Cancelled` | `Cancelled` | `null` | — |
| `No-Show` | `No Show` | `null` | — |

### MariaDB Datetime Field Invariant
- **Column**: `tabPatient Appointment.custom_check_in_timestamp`
- **MariaDB Type**: `DATETIME`
- **Format Constraint**: `YYYY-MM-DD HH:mm:ss` (Strict regex: `/^\d{4}-\d{2}-\d{2} \d{2}:\d{2}:\d{2}$/`)
- **Timezone**: Africa/Cairo (`CLINIC_TIMEZONE`)
- **Prohibited**: ISO-8601 strings containing `'T'`, `'Z'`, or millisecond fractions (causes MariaDB error 1292).
