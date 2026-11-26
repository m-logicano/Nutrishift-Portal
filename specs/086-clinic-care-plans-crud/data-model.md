# Phase 1 Data Model: Clinic Care Plans CRUD

**Feature**: `086-clinic-care-plans-crud`  
**Date**: 2026-11-20

---

## 1. Domain Entities & Schemas

### ClinicNutritionPlan (Read Model)
Represents a finalized, uploaded nutrition plan attached to a clinic patient.

```typescript
export interface ClinicNutritionPlan {
  id: string; // ERPNext File name (e.g., 'FILE-2026-00042')
  fileName: string; // Display file name (e.g., 'Ahmed_Keto_Phase1.pdf')
  fileUrl: string; // Path or internal proxy URL
  patientId: string; // ERPNext Patient ID (e.g., 'PAT-2026-00123')
  patientName: string; // Full patient name
  patientPhone?: string; // Contact phone for WhatsApp dispatch
  category: 'Diet Plan'; // Fixed category
  status: 'approved' | 'pending_review' | 'archived';
  notes?: string; // Optional clinical notes or prescription instructions
  creation: string; // ISO datetime string or YYYY-MM-DD HH:mm:ss
  uploaderEmail?: string; // Clinician who uploaded the document
  fileSize?: number; // File size in bytes
}
```

### UploadClinicPlanInput (Mutation Input)
Payload submitted to `uploadClinicPlanAction`.

```typescript
import { z } from 'zod';

export const UploadClinicPlanSchema = z.object({
  patientId: z.string().min(1, 'Patient ID is required'),
  patientName: z.string().optional(),
  notes: z.string().max(1000).optional(),
  taskId: z.string().optional(), // If triggered from a due care task
  deliveryChannel: z.enum(['none', 'whatsapp', 'in_clinic']).default('in_clinic'),
});

export type UploadClinicPlanInput = z.infer<typeof UploadClinicPlanSchema>;
```

### DeleteClinicPlanInput
Payload for archiving or removing a plan.

```typescript
export const DeleteClinicPlanSchema = z.object({
  planId: z.string().min(1, 'Plan/File ID is required'),
  patientId: z.string().min(1, 'Patient ID is required'),
  reason: z.string().max(250).optional(),
});

export type DeleteClinicPlanInput = z.infer<typeof DeleteClinicPlanSchema>;
```

---

## 2. ERPNext Schema Mapping

| Portal Domain Field | ERPNext DocType | ERPNext Field | Notes |
|---|---|---|---|
| `id` | `File` | `name` | Primary key |
| `fileName` | `File` | `file_name` | Sanitized display name |
| `fileUrl` | `File` | `file_url` | Private storage path `/private/files/...` |
| `patientId` | `File` | `attached_to_name` | Foreign key to `Patient.name` |
| `category` | `File` | `file_category` | Set to `'Diet Plan'` |
| `status` | `File` | `custom_document_status` | `'approved'` \| `'archived'` |
| `notes` | `File` | `custom_notes` / `description` | Clinical notes |
| `creation` | `File` | `creation` | MariaDB timestamp |
| `uploaderEmail` | `File` | `owner` | Staff user email |
| `isPrivate` | `File` | `is_private` | Always `1` (strict private security) |

---

## 3. Server Action Contracts

```typescript
export interface ActionResponse<T = unknown> {
  success: boolean;
  data?: T;
  error?: string;
}

// Server Actions in src/actions/care.ts or src/actions/clinic-plans.ts:
// 1. uploadClinicPlanAction(formData: FormData): Promise<ActionResponse<ClinicNutritionPlan>>
// 2. listClinicPlansAction(filters?: { query?: string; patientId?: string }): Promise<ActionResponse<ClinicNutritionPlan[]>>
// 3. deleteClinicPlanAction(planId: string, patientId: string): Promise<ActionResponse<void>>
// 4. markPlanDeliveredAction(planId: string, channel: 'whatsapp' | 'in_clinic'): Promise<ActionResponse<void>>
```
