/**
 * Unified Message Templates Platform Configuration
 * Single Source of Truth for system template keys, owner modules, directions,
 * format modes, scalar kinds, validation bounds, cache keys, and routes.
 */

export const SYSTEM_TEMPLATE_KEYS = [
  // Auth
  'auth.whatsapp_otp',
  // Billing & Financial
  'billing.payment_receipt',
  'billing.payment_failed',
  'billing.manual_receipt_share',
  // Appointments
  'appointments.confirmation',
  'appointments.reminder',
  'appointments.public_booking_share',
  // Assessments
  'assessments.invitation',
  'assessments.public_recommendations',
  // Clinical & Subscriptions
  'clinical.diet_plan_ready',
  'subscriptions.expiring',
  // Portal & Marketing
  'portal.welcome',
  'marketing.general_announcement',
  // Resources
  'resources.weight_loss_25_tips',
  // Patient-to-Clinic Portal Prefilled WhatsApp
  'portal.booking_wa_confirm',
  'portal.booking_wa_receipt',
  'portal.manual_payment_wa',
  'portal.support_wa',
] as const;

export type SystemTemplateKey = (typeof SYSTEM_TEMPLATE_KEYS)[number];

export const TEMPLATE_OWNER_MODULES = [
  'auth',
  'billing',
  'appointments',
  'assessments',
  'clinical',
  'subscriptions',
  'portal',
  'marketing',
  'resources',
  'communications',
  'workflows',
] as const;

export type TemplateOwnerModule = (typeof TEMPLATE_OWNER_MODULES)[number];

export const TEMPLATE_DIRECTIONS = [
  'outbound_clinic_to_patient',
  'inbound_patient_to_clinic',
] as const;

export type TemplateDirection = (typeof TEMPLATE_DIRECTIONS)[number];

export const TEMPLATE_FORMAT_MODES = ['plain_text', 'rich_html'] as const;
export type TemplateFormatMode = (typeof TEMPLATE_FORMAT_MODES)[number];

export const TEMPLATE_SCALAR_KINDS = [
  'text',
  'code',
  'url',
  'currency',
  'date',
  'time',
  'integer',
  'multiline',
] as const;

export type TemplateScalarKind = (typeof TEMPLATE_SCALAR_KINDS)[number];

export const NOTIFICATION_TYPE_KEYS = [
  'otp',
  'payment_receipt',
  'payment_failed',
  'appointment_reminder',
  'assessment_invitation',
  'diet_plan_ready',
  'subscription_expiring',
  'welcome',
  'marketing',
] as const;

export type NotificationTemplateType = (typeof NOTIFICATION_TYPE_KEYS)[number];

export const NOTIFICATION_TYPE_TO_TEMPLATE_KEY: Record<
  NotificationTemplateType,
  SystemTemplateKey
> = {
  otp: 'auth.whatsapp_otp',
  payment_receipt: 'billing.payment_receipt',
  payment_failed: 'billing.payment_failed',
  appointment_reminder: 'appointments.reminder',
  assessment_invitation: 'assessments.invitation',
  diet_plan_ready: 'clinical.diet_plan_ready',
  subscription_expiring: 'subscriptions.expiring',
  welcome: 'portal.welcome',
  marketing: 'marketing.general_announcement',
};

export const MESSAGE_TEMPLATES_CONFIG = {
  defaultLocale: 'ar' as const,
  supportedLocales: ['ar', 'en'] as const,
  auditRedactionMask: '••••••',
  cache: {
    prefix: 'comm:tpl:v1',
    ttlSeconds: 3_600,
  },
  validation: {
    maxKeyLength: 96,
    maxSlugLength: 96,
    maxTitleLength: 180,
    maxSubjectLength: 255,
    maxBodyLength: 4_000,
    maxHtmlBodyLength: 20_000,
    maxMetaTemplateNameLength: 128,
    maxChangeReasonLength: 500,
    smsSegmentGsmChars: 160,
    smsSegmentGsmMultipartChars: 153,
    smsSegmentUnicodeChars: 70,
    smsSegmentUnicodeMultipartChars: 67,
    portalRenderMaxVarLength: 500,
    portalRenderRateLimitPerMinute: 60,
    portalRenderWindowSeconds: 60,
  },
  routes: {
    catalog: '/admin/communications/templates',
    create: '/admin/communications/templates/new',
    detail: (id: string): string =>
      `/admin/communications/templates/${encodeURIComponent(id)}`,
  },
  api: {
    catalog: '/api/admin/communications/templates',
    render: '/api/admin/communications/templates/render',
    revisions: (id: string): string =>
      `/api/admin/communications/templates/${encodeURIComponent(id)}/revisions`,
    portalRender: '/api/portal/message-templates/render',
  },
} as const;
