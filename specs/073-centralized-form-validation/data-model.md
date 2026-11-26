# Data Model: 073-centralized-form-validation

## 1. Entities & Validation Schemas

### PublicBookingInputSchema (Canonical Source of Truth)
Defined in `src/modules/appointments/domain/public-booking.validator.ts`:

```typescript
import { z } from 'zod';

export const EgyptianMobileRegex = /^(\+?20|0)?1[0125][0-9]{8}$/;

export const PublicBookingInputSchema = z.object({
  patientName: z
    .string()
    .trim()
    .min(2, 'الاسم يجب أن يحتوي على حرفين على الأقل')
    .max(100, 'الاسم طويل جداً'),
  phone: z
    .string()
    .trim()
    .min(10, 'رقم الهاتف غير صحيح')
    .max(20, 'رقم الهاتف غير صحيح')
    .regex(EgyptianMobileRegex, 'رقم الهاتف المحمول المصري غير صحيح'),
  email: z.string().trim().email('صيغة البريد الإلكتروني غير صحيحة').optional().or(z.literal('')),
  sex: z.enum(['Female', 'Male']).default('Female'),
  practitionerId: z.string().min(1, 'يرجى اختيار الطبيب'),
  catalogItemId: z.string().min(1, 'يرجى اختيار نوع الاستشارة'),
  appointmentDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'تاريخ غير صحيح'),
  slotStartTime: z.string().regex(/^\d{2}:\d{2}$/, 'وقت غير صحيح'),
  notes: z.string().max(500, 'الملاحظات يجب ألا تتجاوز 500 حرف').optional(),
});

export type PublicBookingFormData = z.infer<typeof PublicBookingInputSchema>;
```

### Action Result Envelope
```typescript
export type FormActionResult<T = unknown> =
  | {
      success: true;
      data?: T;
      message?: string;
    }
  | {
      success: false;
      error: string;
      fieldErrors?: Record<string, string>;
    };
```
