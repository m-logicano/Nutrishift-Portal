import { z } from 'zod';

export type NotificationChannel = 'email' | 'sms' | 'whatsapp';

export type NotificationType =
  | 'otp'
  | 'payment_receipt'
  | 'payment_failed'
  | 'appointment_reminder'
  | 'assessment_invitation'
  | 'diet_plan_ready'
  | 'subscription_expiring'
  | 'welcome'
  | 'marketing';

export type NotificationPriority = 1 | 5 | 10; // 1 = High/Immediate (OTP, Receipts), 5 = Medium (Reminders), 10 = Low (Marketing)

export const NotificationPayloadSchema = z.object({
  channel: z.enum(['email', 'sms', 'whatsapp']),
  type: z.enum([
    'otp',
    'payment_receipt',
    'payment_failed',
    'appointment_reminder',
    'assessment_invitation',
    'diet_plan_ready',
    'subscription_expiring',
    'welcome',
    'marketing',
  ]),
  to: z.string().trim().min(1, 'NotificationPayload.to is required'),
  tenantId: z.string().trim().min(1, 'NotificationPayload.tenantId is required'),
  recipientId: z.string().optional(),
  patientId: z.string().optional(),
  correlationId: z.string().optional(),
  priority: z.union([z.literal(1), z.literal(5), z.literal(10)]).optional(),
  subject: z.string().optional(),
  body: z.string().optional(),
  templateData: z.record(z.string(), z.string()).optional(),
  locale: z.enum(['ar', 'en']).optional(),
});

export interface NotificationPayload {
  channel: NotificationChannel;
  type: NotificationType;
  to: string; // Destination email, phone number (+20/966/etc.), or WhatsApp target
  tenantId: string;
  recipientId?: string;
  patientId?: string;
  correlationId?: string;
  priority?: NotificationPriority;
  subject?: string; // Applicable for email
  body?: string; // Direct text body (optional if templateData is provided)
  templateData?: Record<string, string>;
  locale?: 'ar' | 'en';
}
