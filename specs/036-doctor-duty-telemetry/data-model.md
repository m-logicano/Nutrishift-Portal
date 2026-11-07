# Data Model: Doctor Duty Telemetry Cockpit & Practitioner Filter

## Entity: DoctorDutyTelemetry

Extended props and state types for `DoctorDutyTelemetryCard` and `DoctorDutyTimelineGauge`.

```typescript
export interface DoctorDutyTelemetry {
  practitionerId: string;
  practitionerName: string;
  specialityArabic: string;
  roomNumber: string;
  avatarUrl?: string;
  status: 'in_consultation' | 'break' | 'delayed' | 'duty_ended';
  statusLabel?: string;
  shiftStart: string;
  shiftEnd: string;
  actualClockIn?: string;
  firstExamStartTime?: string | null;
  doctorDelayMinutes?: number;
  doctorDelayFormatted?: string;
  elapsedShiftMinutes: number;
  totalShiftMinutes: number;
  progressPercentage: number;
  totalBookedCount?: number;
  completedVisitsCount: number;
  waitingQueueCount: number;
  remainingCount?: number;
  punctualityPercentage: number;
  avgConsultationMinutes: number;
  currentPatientInExam?: PatientFlowPreviewItem | null;
  nextPatient?: PatientFlowPreviewItem | null;
  afterNextPatient?: PatientFlowPreviewItem | null;
}
```

## Component Contracts & Extended Props

```typescript
export interface DoctorDutyTimelineGaugeProps {
  shiftStart: string;
  shiftEnd: string;
  currentTimeText?: string;
  progressPercentage: number;
  dateText?: string;
  waitingQueueCount?: number;
  remainingCount?: number;
  punctualityPercentage?: number;
}

export interface DoctorDutyTelemetryCardProps {
  telemetry: DoctorDutyTelemetry;
  actions?: DoctorDutyTelemetryActions;
  className?: string;
  dateText?: string;
  practitioners?: Array<{ id: string; name: string; specialty?: string }>;
  selectedPractitionerId?: string;
  onSelectPractitioner?: (id: string) => void;
}
```
