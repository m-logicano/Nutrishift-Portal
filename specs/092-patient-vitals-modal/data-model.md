# Data Model: Patient Vitals Modal, Abdominal Measurements & Appointment Integration

**Branch**: `092-patient-vitals-modal` | **Date**: 2026-11-25 | **Status**: Complete

---

## 1. Domain Entities & Schemas

### 1.1 `VitalSignsRecord` (Application Domain Model)

```typescript
export interface VitalSignsRecord {
  readonly id: string; // ERPNext Vital Signs name (e.g. HLC-VTS-2026-00008)
  readonly patientId: string; // e.g. PAT-2026-00008
  readonly patientName: string;
  readonly patientPhone?: string;
  readonly appointmentId?: string | null; // Linked Patient Appointment (e.g. APT-2026-00012)
  readonly recordedDate: string; // YYYY-MM-DD
  readonly recordedTime?: string; // HH:mm:ss
  readonly recordedBy?: string; // Staff user email
  readonly source: 'physical-clinic' | 'online-care' | 'inbody_scan';

  // Anthropometrics
  readonly weightKg?: number | null;
  readonly heightCm?: number | null;
  readonly bmi?: number | null;
  readonly bmiClassification?: string | null;

  // Abdominal Circumferences (cm)
  readonly upperWaistCm?: number | null; // محيط البطن العلوي
  readonly lowerWaistCm?: number | null; // محيط البطن السفلي
  readonly midWaistCm?: number | null;   // محيط البطن المتوسط (auto-calculated: (upper + lower) / 2)
  readonly waistToHeightRatio?: number | null; // WHtR
  readonly visceralRisk?: 'Normal' | 'Elevated' | 'High Risk' | null;

  // Medical Vitals
  readonly bpSystolic?: number | null; // SBP (mmHg)
  readonly bpDiastolic?: number | null; // DBP (mmHg)
  readonly pulse?: number | null; // HR (bpm)
  readonly respiratoryRate?: number | null; // RR (breaths/min)
  readonly temperature?: number | null; // Temp (°C)
  readonly rbs?: number | null; // Random Blood Sugar (mg/dL)

  readonly notes?: string | null;
  readonly inbodyAttachmentUrl?: string | null;
}
```

### 1.2 `QuickVitalsInput` (Ingestion / Form Input Schema)

```typescript
export const QuickVitalsInputSchema = z.object({
  patientId: z.string().min(1, 'Patient ID is required'),
  appointmentId: z.string().optional(),
  weightKg: z.number().positive('Weight must be greater than 0'),
  heightCm: z.number().positive('Height must be greater than 0'),
  upperWaistCm: z.number().positive().optional(),
  lowerWaistCm: z.number().positive().optional(),
  midWaistCm: z.number().positive().optional(),
  bpSystolic: z.number().int().positive().optional(),
  bpDiastolic: z.number().int().positive().optional(),
  pulse: z.number().int().positive().optional(),
  respiratoryRate: z.number().int().positive().optional(),
  temperature: z.number().positive().optional(),
  rbs: z.number().positive().optional(),
  notes: z.string().optional(),
  inbodyFileUrl: z.string().url().optional(),
});
```

---

## 2. ERPNext DocType Mapping (`Vital Signs`)

| ERPNext Field | Type | Origin | Description |
|---|---|---|---|
| `name` | Data | Native | Primary ID (e.g. `HLC-VTS-2026-00008`) |
| `patient` | Link (Patient) | Native | Foreign Key to `Patient` |
| `appointment` | Link (Patient Appointment) | Native | Foreign Key to `Patient Appointment` |
| `signs_date` | Date | Native | Recording date `YYYY-MM-DD` |
| `signs_time` | Time | Native | Recording time `HH:mm:ss` |
| `weight` | Float | Native | Weight in kg |
| `height` | Float | Native | Height in meters (`heightCm / 100`) |
| `bmi` | Float | Native | Calculated BMI |
| `upper_waist` | Float | Custom Field | Upper waist circumference in cm |
| `lower_waist` | Float | Custom Field | Lower waist circumference in cm |
| `mid_waist` | Float | Custom Field (Provisioned) | Average / mid waist in cm |
| `waist_to_height_ratio`| Float | Custom Field | Calculated WHtR |
| `bmi_class` | Select | Custom Field | WHO BMI class |
| `body_mass_classification` | Select | Custom Field | Body composition category |
| `bp_systolic` | Data | Native | Systolic blood pressure |
| `bp_diastolic` | Data | Native | Diastolic blood pressure |
| `pulse` | Data | Native | Heart rate / pulse (bpm) |
| `respiratory_rate` | Data | Native | Respiratory rate |
| `temperature` | Data | Native | Body temperature (°C) |
| `rbs` | Float | Custom Field (Provisioned) | Random Blood Sugar (mg/dL) |
| `vital_signs_note` | Small Text | Native | Clinical notes & structured telemetry summary |
| `nutrition_note` | Small Text | Native | Nutrition / InBody file marker notes |

---

## 3. Appointment Desk Item Projection

```typescript
export interface AppointmentItem {
  id: string; // APT-2026-XXXXX
  patientId: string;
  patientName: string;
  appointmentDate: string;
  appointmentTime: string;
  status: AppointmentStatus;
  practitionerName: string;
  assessmentSummary?: AppointmentAssessmentSummary;
  hasVitals?: boolean; // True if a Vital Signs record is linked to this appointment
  vitalsRecordId?: string; // ID of the linked Vital Signs record
}
```

---

## 4. State Transitions & Validation Rules

```mermaid
stateDiagram-v2
    [*] --> FormOpened: Triggered from Profile or Appointment
    FormOpened --> FormValidated: Inputs Passed Zod Schema
    FormValidated --> MetricsComputed: Live BMI, Mid-Waist, WHtR, Risk
    MetricsComputed --> ERPNextSynced: POST /api/resource/Vital Signs
    ERPNextSynced --> ViewUpdated: Local State Update + HTTP GET Cache Sync
    ViewUpdated --> [*]
```

- **Validation Rules**:
  - `weightKg > 0` and `heightCm > 0` are mandatory for any recording.
  - If `upperWaistCm` and `lowerWaistCm` are both present:
    $$\text{midWaistCm} = \text{round}\left(\frac{\text{upperWaistCm} + \text{lowerWaistCm}}{2}, 1\right)$$
  - If systolic BP is provided, diastolic BP is recommended, and values are validated within human physiological ranges ($40 \le SBP \le 280$, $30 \le DBP \le 180$).
  - If temperature is provided: $32.0 \le Temp \le 43.0\ ^\circ\text{C}$.
  - If RBS is provided: $20 \le RBS \le 800\ \text{mg/dL}$.
