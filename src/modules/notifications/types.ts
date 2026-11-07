export type NotificationChannel = 'email' | 'sms' | 'whatsapp';

export type NotificationType =
  | 'otp'
  | 'payment_receipt'
  | 'payment_failed'
  | 'appointment_reminder'
  | 'diet_plan_ready'
  | 'subscription_expiring'
  | 'welcome'
  | 'marketing';

export type NotificationPriority = 1 | 5 | 10; // 1 = High/Immediate (OTP, Receipts), 5 = Medium (Reminders), 10 = Low (Marketing)

export interface NotificationPayload {
  channel: NotificationChannel;
  type: NotificationType;
  to: string; // Destination email, phone number (+20/966/etc.), or WhatsApp target
  tenantId?: string;
  recipientId?: string;
  patientId?: string;
  correlationId?: string;
  priority?: NotificationPriority;
  subject?: string; // Applicable for email
  body?: string; // Direct text body (optional if templateData is provided)
  templateData?: Record<string, string>;
  locale?: 'ar' | 'en';
}
