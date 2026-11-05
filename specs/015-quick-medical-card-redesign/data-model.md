# Data Model: Quick Medical Card Redesign

**Feature**: `015-quick-medical-card-redesign`  
**Date**: 2026-11-04  

---

## 1. Primary Entities & Interfaces

### 1.1 `PatientQuickCardData`
The consolidated snapshot loaded asynchronously when opening the modal.

```typescript
export interface PatientQuickCardData {
  patientId: string;
  patientName: string;
  phone?: string;
  age?: number;
  sex?: 'Male' | 'Female' | string;
  subscriptionTier: 'Standard' | 'Silver' | 'Gold' | 'VIP';
  insuranceCompany?: string;
  insurancePolicyNo?: string;
  currentAppointment?: {
    id: string;
    date: string;              // YYYY-MM-DD
    time: string;              // HH:mm:ss
    queueSequence?: number;    // Static registration sequence (#1, #2, ...)
    status: AppointmentStatus; // 'Scheduled' | 'Checked In' | 'In Examination' | 'Closed' | 'No-Show' | 'Cancelled'
    practitionerName: string;
    serviceName: string;
    checkInTimestamp?: string; // YYYY-MM-DD HH:mm:ss
    financial?: AppointmentFinancialSnapshot;
  };
  lifetimeStats: {
    totalAppointmentsCount: number;
    totalSpendEGP: number;
    outstandingBalanceEGP: number;
    hasOutstandingDebt: boolean;
    recentInvoices: Array<{
      name: string;
      postingDate: string;
      grandTotal: number;
      outstandingAmount: number;
    }>;
  };
}
```

### 1.2 `PatientPackageEntitlement`
Therapeutic packages issued to the patient.

```typescript
export interface PatientPackageEntitlement {
  id: string;
  patient_id: string;
  package_id: string;
  package_name: string;
  initial_quotas: Record<string, number>;
  remaining_quotas: Record<string, number>;
  valid_days: number;
  expires_at: string; // YYYY-MM-DD
  status: 'active' | 'exhausted' | 'expired';
}
```

### 1.3 `PatientQuickCardProps`
Component interface for invoking the modal.

```typescript
export interface PatientQuickCardModalProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  patientId: string | null;
  appointmentId?: string | null;
  onStatusUpdated?: () => void;
}
```

---

## 2. Clinical Status Transition State Machine

```mermaid
stateDiagram-v2
  [*] --> Scheduled: Appointment Booked
  Scheduled --> CheckedIn: Reception Check-In (تسجيل الحضور)
  Scheduled --> NoShow: Patient Absent (تسجيل غياب)
  CheckedIn --> InExamination: Admit to Clinic (إدخال للكشف)
  CheckedIn --> Scheduled: Revert Check-In (إلغاء الحضور)
  InExamination --> Closed: Consultation Complete (إنهاء الكشف)
  InExamination --> CheckedIn: Return to Waiting (إعادة للانتظار)
  Closed --> [*]
  NoShow --> [*]
```

---

## 3. Centralized UI Configuration Schema (`PatientQuickCardConfig`)

```typescript
export interface PatientQuickCardConfig {
  layout: {
    modalMaxWidth: string; // 'max-w-4xl lg:max-w-5xl'
    modalMaxHeight: string; // 'max-h-[90vh]'
    contentPadding: string; // 'p-6 sm:p-8'
    gridColumns: string; // 'grid-cols-1 lg:grid-cols-12'
  };
  copy: {
    title: string;
    subtitle: string;
    loadingText: string;
    errorFallback: string;
    tabs: {
      overview: string;
      financial: string;
    };
    clinicalStation: {
      title: string;
      currentStatusLabel: string;
      btnCheckIn: string;
      btnAdmit: string;
      btnFinish: string;
      btnRevertWait: string;
      btnCancelCheckIn: string;
      btnNoShow: string;
    };
    auditTrail: {
      title: string;
      appointmentIdLabel: string;
      scheduledDateLabel: string;
      scheduledTimeLabel: string;
      tokenSequenceLabel: string;
      actualCheckInLabel: string;
      varianceLabel: string;
      notCheckedInYet: string;
      onTimeText: string;
      lateText: (min: number) => string;
      earlyText: (min: number) => string;
    };
    financialStation: {
      debtAlertTitle: string;
      debtAlertMessage: (debt: number) => string;
      lifetimeStatsTitle: string;
      totalAppointments: string;
      totalSpend: string;
      outstandingBalance: string;
      activePackagesTitle: (count: number) => string;
      btnIssuePackage: string;
      noPackagesMessage: string;
      recentInvoicesTitle: string;
      paidInFull: string;
      remainingDebt: (amount: number) => string;
    };
  };
}
```
