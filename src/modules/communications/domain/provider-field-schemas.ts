import type { CommunicationChannel, CommunicationProviderType } from '@/config/communications';

export type FieldType =
  | 'text'
  | 'password'
  | 'number'
  | 'email'
  | 'url'
  | 'select'
  | 'textarea'
  | 'boolean';

export interface ProviderField {
  /** Matches the key or dot-path in the provider config object (e.g. 'auth.user') */
  key: string;
  /** Human-readable label (Arabic/English) */
  label: string;
  type: FieldType;
  required: boolean;
  defaultValue?: string | number | boolean;
  placeholder?: string;
  min?: number;
  max?: number;
  maxLength?: number;
  options?: Array<{ label: string; value: string }>;
  helpText?: string;
}

export interface ProviderFieldSchema {
  /** Display name shown in dropdowns and form headers */
  label: string;
  /** Which communication channel this provider belongs to */
  channel: CommunicationChannel;
  /** Credential & configuration fields to render and collect */
  fields: ProviderField[];
}

export type ProviderFieldSchemas = Record<CommunicationProviderType, ProviderFieldSchema>;

export const PROVIDER_FIELD_SCHEMAS = {
  // ==========================================================================
  // 1. TIER 1: Native High-Performance Adapters (The 20% that need deep code)
  // ==========================================================================
  meta_whatsapp: {
    label: 'Meta WhatsApp Cloud API (رسمي)',
    channel: 'whatsapp',
    fields: [
      { key: 'phoneNumberId', label: 'Phone Number ID', type: 'text', required: true, placeholder: '1006092xxxxxxxx' },
      { key: 'wabaId', label: 'WhatsApp Business Account ID (WABA)', type: 'text', required: true, placeholder: '1054321xxxxxxxx' },
      { key: 'accessToken', label: 'Permanent System User Token', type: 'password', required: true },
      { key: 'appSecret', label: 'Meta App Secret (HMAC Webhook)', type: 'password', required: false },
      { key: 'verifyToken', label: 'Webhook Verify Token', type: 'password', required: false },
    ],
  },
  twilio_whatsapp: {
    label: 'Twilio WhatsApp',
    channel: 'whatsapp',
    fields: [
      { key: 'accountSid', label: 'Account SID (AC...)', type: 'text', required: true, placeholder: 'ACxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxx' },
      { key: 'authToken', label: 'Auth Token', type: 'password', required: true },
      { key: 'fromNumber', label: 'Sender Phone Number', type: 'text', required: true, placeholder: 'whatsapp:+14155238886' },
    ],
  },
  twilio_sms: {
    label: 'Twilio SMS',
    channel: 'sms',
    fields: [
      { key: 'accountSid', label: 'Account SID (AC...)', type: 'text', required: true, placeholder: 'ACxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxx' },
      { key: 'authToken', label: 'Auth Token', type: 'password', required: true },
      { key: 'fromNumber', label: 'Sender Phone Number / Alphanumeric ID', type: 'text', required: true, placeholder: '+2010XXXXXXXX or ClinicName' },
    ],
  },
  resend: {
    label: 'Resend Email Gateway',
    channel: 'email',
    fields: [
      { key: 'apiKey', label: 'Resend API Key (re_...)', type: 'password', required: true, placeholder: 're_123456789' },
      { key: 'fromEmail', label: 'Sender Email Address', type: 'email', required: true, placeholder: 'no-reply@clinic.example.com' },
      { key: 'fromName', label: 'Sender Display Name', type: 'text', required: true, placeholder: 'Clinic Portal' },
    ],
  },
  smtp: {
    label: 'Custom SMTP Server',
    channel: 'email',
    fields: [
      { key: 'host', label: 'SMTP Host', type: 'text', required: true, placeholder: 'mail.clinic.example.com' },
      { key: 'port', label: 'Port', type: 'number', required: true, defaultValue: 465, min: 1, max: 65535, placeholder: '465' },
      { key: 'secure', label: 'Use SMTPS / TLS (Port 465)', type: 'boolean', required: false, defaultValue: true, helpText: 'Enable implicit TLS encryption (standard for port 465)' },
      { key: 'auth.user', label: 'SMTP Username', type: 'text', required: true, placeholder: 'no-reply@clinic.example.com' },
      { key: 'auth.pass', label: 'SMTP Password', type: 'password', required: true },
      { key: 'fromEmail', label: 'Sender Email Address', type: 'email', required: true, placeholder: 'no-reply@clinic.example.com' },
      { key: 'fromName', label: 'Sender Display Name', type: 'text', required: true, placeholder: 'Clinic Portal' },
    ],
  },

  // ==========================================================================
  // 2. TIER 2: The Universal HTTP SMS Gateway (The 80% Long-Tail of Local Telcos)
  // ==========================================================================
  generic_http_sms: {
    label: 'بوابة رسائل نصية مخصصة (Custom HTTP / REST SMS Gateway)',
    channel: 'sms',
    fields: [
      {
        key: 'endpointUrl',
        label: 'رابط المزود (Endpoint URL)',
        type: 'url',
        required: true,
        placeholder: 'https://api.sms-gateway.example.com/v2/send/',
      },
      {
        key: 'httpMethod',
        label: 'طريقة الإرسال (HTTP Method)',
        type: 'select',
        required: true,
        defaultValue: 'POST_JSON',
        options: [
          { label: 'POST (JSON Payload)', value: 'POST_JSON' },
          { label: 'POST (Form URL-Encoded)', value: 'POST_FORM' },
          { label: 'GET (Query Parameters)', value: 'GET' },
        ],
      },
      {
        key: 'headersJson',
        label: 'ترويسات الطلب (Headers JSON - اختياري)',
        type: 'textarea',
        required: false,
        placeholder: '{\n  "Authorization": "Bearer {{apiKey}}",\n  "Accept": "application/json"\n}',
        helpText: 'يمكنك استخدام المتغيرات مثل {{apiKey}} أو {{senderIdentity}}',
      },
      {
        key: 'bodyTemplate',
        label: 'هيكل الطلب (Request Template / Query)',
        type: 'textarea',
        required: true,
        placeholder: '{\n  "sender": "{{senderIdentity}}",\n  "mobile": "{{destination}}",\n  "message": "{{body}}",\n  "token": "secret_token_here"\n}',
        helpText: 'المتغيرات المتاحة تلقائياً: {{destination}} (رقم المريض)، {{body}} (نص الرسالة)، {{senderIdentity}} (اسم المرسل)',
      },
      {
        key: 'successPattern',
        label: 'معيار نجاح التسليم (Success Path / Match)',
        type: 'text',
        required: false,
        placeholder: 'status=1 or code=200 or message=success',
        helpText: 'كلمة أو كود من رد المزود يؤكد قبول الرسالة (إذا ترك فارغاً يعتمد على HTTP 200)',
      },
      {
        key: 'messageIdPath',
        label: 'مفتاح رقم الرسالة بالرد (Message ID Path)',
        type: 'text',
        required: false,
        placeholder: 'message_id or data.id',
        helpText: 'المفتاح داخل JSON رد المزود لاستخراجه وحفظه لسجل التتبع',
      },
    ],
  },
  evolution_api: {
    label: 'Evolution API (Self-Hosted WhatsApp VPS)',
    channel: 'whatsapp',
    fields: [
      { key: 'baseUrl', label: 'رابط الخادم (Base URL)', type: 'url', required: true, placeholder: 'https://evolution.mdibridge.com' },
      { key: 'apiKey', label: 'مفتاح الواجهة (API Key)', type: 'password', required: true },
      { key: 'instanceName', label: 'اسم النسخة (Instance Name)', type: 'text', required: true, placeholder: 'clinic-main' },
      { key: 'webhookUrl', label: 'رابط الإشعارات (Webhook URL)', type: 'url', required: false, placeholder: 'https://portal.example.com/api/webhooks/communications/evolution_api' },
      { key: 'webhookSecret', label: 'Webhook Secret (apikey / x-api-key)', type: 'password', required: false },
    ],
  },
  chatwoot: {
    label: 'Chatwoot Omnichannel Suite',
    channel: 'whatsapp',
    fields: [
      { key: 'baseUrl', label: 'رابط خادم Chatwoot', type: 'url', required: true, placeholder: 'https://chatwoot.mdibridge.com' },
      { key: 'apiAccessToken', label: 'رمز الوصول (API Access Token)', type: 'password', required: true },
      { key: 'accountId', label: 'رقم الحساب (Account ID)', type: 'number', required: true, placeholder: '1' },
      { key: 'inboxId', label: 'رقم صندوق الوارد (Inbox ID)', type: 'number', required: false, placeholder: '1' },
      { key: 'webhookSecret', label: 'Chatwoot Webhook Secret', type: 'password', required: false },
    ],
  },
  telegram_bot: {
    label: 'Telegram Bot API (رسمي)',
    channel: 'telegram',
    fields: [
      { key: 'botToken', label: 'رمز البوت (Bot Token)', type: 'password', required: true, placeholder: '123456:ABC-DEF1234ghIkl-zyx57W2v1u123ew11' },
      {
        key: 'parseMode',
        label: 'نمط التنسيق (Parse Mode)',
        type: 'select',
        required: true,
        defaultValue: 'HTML',
        options: [
          { label: 'HTML', value: 'HTML' },
          { label: 'MarkdownV2', value: 'MarkdownV2' },
          { label: 'Markdown', value: 'Markdown' },
        ],
      },
      { key: 'secretToken', label: 'Webhook Secret Token', type: 'password', required: false },
    ],
  },
} satisfies ProviderFieldSchemas;

export function getNestedFieldValue(source: Record<string, unknown>, dotPath: string): unknown {
  const segments = dotPath.split('.');
  let current: unknown = source;
  for (const segment of segments) {
    if (!current || typeof current !== 'object' || Array.isArray(current)) {
      return undefined;
    }
    current = (current as Record<string, unknown>)[segment];
  }
  return current;
}

export function setNestedFieldValue(
  source: Record<string, unknown>,
  dotPath: string,
  value: unknown
): Record<string, unknown> {
  const segments = dotPath.split('.');
  if (segments.length === 1) {
    return { ...source, [segments[0]]: value };
  }
  const [head, ...rest] = segments;
  const existingChild = source[head];
  const childObj =
    existingChild && typeof existingChild === 'object' && !Array.isArray(existingChild)
      ? (existingChild as Record<string, unknown>)
      : {};
  return {
    ...source,
    [head]: setNestedFieldValue(childObj, rest.join('.'), value),
  };
}

export function buildInitialProviderConfig(
  providerType: CommunicationProviderType,
  initialConfig?: Record<string, unknown> | null
): Record<string, unknown> {
  const schema: ProviderFieldSchema = PROVIDER_FIELD_SCHEMAS[providerType];
  let result: Record<string, unknown> = {};
  for (const field of schema.fields) {
    const provided = initialConfig ? getNestedFieldValue(initialConfig, field.key) : undefined;
    if (provided !== undefined) {
      result = setNestedFieldValue(result, field.key, provided);
    } else if (field.defaultValue !== undefined) {
      result = setNestedFieldValue(result, field.key, field.defaultValue);
    }
  }
  return result;
}
