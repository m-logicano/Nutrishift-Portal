/**
 * Contract: Provider Field Schema Registry (Updated with 80/20 Hybrid Architecture)
 * 
 * Defines the UI-renderable field schema for each supported provider type.
 * Includes native typed providers (Meta, Twilio, Resend, SMTP) PLUS
 * the universal 'generic_http_sms' adapter for any local/custom telecom HTTP gateway.
 * 
 * File: src/modules/communications/domain/provider-field-schemas.ts
 */

import type { CommunicationChannel, CommunicationProviderType } from '@/config/communications';

export type FieldType = 'text' | 'password' | 'number' | 'email' | 'url' | 'select' | 'textarea';

export interface ProviderField {
  /** Matches the key in the provider config object */
  key: string;
  /** Human-readable label (Arabic/English) */
  label: string;
  type: FieldType;
  required: boolean;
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

export type ExtendedProviderType = 
  | CommunicationProviderType 
  | 'generic_http_sms';

export type ProviderFieldSchemas = Record<ExtendedProviderType, ProviderFieldSchema>;

export const PROVIDER_FIELD_SCHEMAS: ProviderFieldSchemas = {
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
      { key: 'fromNumber', label: 'Sender Phone Number / Alphanumeric ID', type: 'text', required: true, placeholder: '+1XXXXXXXXXX or Nutrishift' },
    ],
  },
  resend: {
    label: 'Resend Email Gateway',
    channel: 'email',
    fields: [
      { key: 'apiKey', label: 'Resend API Key (re_...)', type: 'password', required: true, placeholder: 're_123456789' },
      { key: 'fromEmail', label: 'Sender Email Address', type: 'email', required: true, placeholder: 'billing@nutrishift.com' },
      { key: 'fromName', label: 'Sender Display Name', type: 'text', required: true, placeholder: 'Nutrishift Clinic' },
    ],
  },
  smtp: {
    label: 'Custom SMTP Server',
    channel: 'email',
    fields: [
      { key: 'host', label: 'SMTP Host', type: 'text', required: true, placeholder: 'smtp.office365.com' },
      { key: 'port', label: 'Port', type: 'number', required: true, min: 1, max: 65535, placeholder: '587' },
      { key: 'user', label: 'Username', type: 'text', required: true },
      { key: 'pass', label: 'Password', type: 'password', required: true },
      { key: 'fromEmail', label: 'Sender Email Address', type: 'email', required: true },
      { key: 'fromName', label: 'Sender Display Name', type: 'text', required: true },
    ],
  },

  // ==========================================================================
  // 2. TIER 2: The Universal HTTP SMS Gateway (The 80% Long-Tail of Local Telcos)
  // Connects SMSMisr, Vodafone SMS, Unifonic, VictoryLink, STC, Infobip via UI mapping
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
        placeholder: 'https://api.smsmisr.com/v2/send/ or https://api.unifonic.com/rest/Messages/Send' 
      },
      { 
        key: 'httpMethod', 
        label: 'طريقة الإرسال (HTTP Method)', 
        type: 'select', 
        required: true, 
        options: [
          { label: 'POST (JSON Payload)', value: 'POST_JSON' },
          { label: 'POST (Form URL-Encoded)', value: 'POST_FORM' },
          { label: 'GET (Query Parameters)', value: 'GET' },
        ] 
      },
      { 
        key: 'headersJson', 
        label: 'ترويسات الطلب (Headers JSON - اختياري)', 
        type: 'textarea', 
        required: false, 
        placeholder: '{\n  "Authorization": "Bearer {{apiKey}}",\n  "Accept": "application/json"\n}',
        helpText: 'يمكنك استخدام المتغيرات مثل {{apiKey}} أو {{senderIdentity}}'
      },
      { 
        key: 'bodyTemplate', 
        label: 'هيكل الطلب (Request Template / Query)', 
        type: 'textarea', 
        required: true, 
        placeholder: '{\n  "sender": "{{senderIdentity}}",\n  "mobile": "{{destination}}",\n  "message": "{{body}}",\n  "token": "secret_token_here"\n}',
        helpText: 'المتغيرات المتاحة تلقائياً: {{destination}} (رقم المريض)، {{body}} (نص الرسالة)، {{senderIdentity}} (اسم المرسل)'
      },
      { 
        key: 'successPattern', 
        label: 'معيار نجاح التسليم (Success Path / Match)', 
        type: 'text', 
        required: false, 
        placeholder: 'status=1 or code=200 or message=success',
        helpText: 'كلمة أو كود من رد المزود يؤكد قبول الرسالة (إذا ترك فارغاً يعتمد على HTTP 200)'
      },
      { 
        key: 'messageIdPath', 
        label: 'مفتاح رقم الرسالة بالرد (Message ID Path)', 
        type: 'text', 
        required: false, 
        placeholder: 'message_id or data.id',
        helpText: 'المفتاح داخل JSON رد المزود لاستخراجه وحفظه لسجل التتبع'
      },
    ],
  },

  // Known legacy types redirected/supported
  unifonic: {
    label: 'Unifonic SMS (Direct API)',
    channel: 'sms',
    fields: [
      { key: 'appSid', label: 'Application SID', type: 'text', required: true },
      { key: 'senderId', label: 'Sender ID (1–11 chars)', type: 'text', required: true, maxLength: 11 },
    ],
  },
  infobip: {
    label: 'Infobip SMS (Direct API)',
    channel: 'sms',
    fields: [
      { key: 'baseUrl', label: 'API Base URL', type: 'url', required: true, placeholder: 'https://XXXXXX.api.infobip.com' },
      { key: 'apiKey', label: 'API Key', type: 'password', required: true },
      { key: 'senderId', label: 'Sender ID (1–11 chars)', type: 'text', required: true, maxLength: 11 },
    ],
  },
  sendgrid: {
    label: 'SendGrid Email',
    channel: 'email',
    fields: [
      { key: 'apiKey', label: 'SendGrid API Key', type: 'password', required: true },
      { key: 'fromEmail', label: 'Sender Email Address', type: 'email', required: true },
      { key: 'fromName', label: 'Sender Display Name', type: 'text', required: true },
    ],
  },
  fcm: {
    label: 'Firebase Cloud Messaging (FCM Push)',
    channel: 'push',
    fields: [
      { key: 'projectId', label: 'Firebase Project ID', type: 'text', required: true },
      { key: 'serviceAccountJson', label: 'Service Account JSON', type: 'password', required: true },
    ],
  },
};
