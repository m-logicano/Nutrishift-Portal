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
