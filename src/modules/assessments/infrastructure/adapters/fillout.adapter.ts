import { createHmac, timingSafeEqual } from 'node:crypto';
import { ASSESSMENT_CONFIG } from '@/config/assessments';
import { getFormConfig, isFormRegistered } from '@/config/forms/registry';

export type FilloutWebhookVerificationResult =
  | {
      valid: true;
      mode: 'hmac_sha256' | 'shared_secret' | 'test_bypass';
    }
  | {
      valid: false;
      httpStatus: 401 | 500;
      reason:
        | 'missing_server_secret'
        | 'missing_signature_header'
        | 'invalid_hmac_signature'
        | 'invalid_shared_secret';
    };

function timingSafeEqualUtf8(expected: string, actual: string): boolean {
  const expectedBuf = Buffer.from(expected, 'utf8');
  const actualBuf = Buffer.from(actual, 'utf8');
  if (expectedBuf.length !== actualBuf.length) {
    return false;
  }
  return timingSafeEqual(expectedBuf, actualBuf);
}

/**
 * Verifies inbound Fillout webhook requests fail-closed using raw-body HMAC-SHA256
 * (`x-fillout-signature`), constant-time shared secret headers (`x-fillout-secret` / `x-webhook-secret`),
 * or URL query parameter (`?secret=...` / `?x-fillout-secret=...`).
 */
export function verifyFilloutWebhookRequest(
  headers: Headers,
  rawBody: string,
  env: NodeJS.ProcessEnv = process.env,
  querySecret?: string | null
): FilloutWebhookVerificationResult {
  const webhookSecret = env.FILLOUT_WEBHOOK_SECRET;
  if (!webhookSecret) {
    if (env.NODE_ENV === 'test') {
      return { valid: true, mode: 'test_bypass' };
    }
    return { valid: false, httpStatus: 500, reason: 'missing_server_secret' };
  }

  const hmacHeader = headers.get(ASSESSMENT_CONFIG.webhook.signatureHeader);
  if (hmacHeader) {
    const normalizedSig = hmacHeader.replace(/^sha256=/i, '').trim().toLowerCase();
    const expectedDigest = createHmac('sha256', webhookSecret)
      .update(rawBody, 'utf8')
      .digest('hex')
      .toLowerCase();

    return timingSafeEqualUtf8(expectedDigest, normalizedSig)
      ? { valid: true, mode: 'hmac_sha256' }
      : { valid: false, httpStatus: 401, reason: 'invalid_hmac_signature' };
  }

  const sharedSecret =
    headers.get(ASSESSMENT_CONFIG.webhook.secretHeader) ||
    headers.get('x-webhook-secret') ||
    querySecret ||
    null;

  if (!sharedSecret) {
    return { valid: false, httpStatus: 401, reason: 'missing_signature_header' };
  }

  return timingSafeEqualUtf8(webhookSecret, sharedSecret)
    ? { valid: true, mode: 'shared_secret' }
    : { valid: false, httpStatus: 401, reason: 'invalid_shared_secret' };
}

interface RawQuestionAnswer {
  id: string;
  name: string;
  type: string;
  value: unknown;
}

export interface AdaptedSections {
  personalHistory: Record<string, unknown>;
  familyHistory: Record<string, unknown>;
  medicalHistory: Record<string, unknown>;
  foodPreferences: Record<string, unknown>;
  dietaryHabits: Record<string, unknown>;
  obesityActivity: Record<string, unknown>;
  eatingBehavior: Record<string, unknown>;
  lifestyleActivity: Record<string, unknown>;
  weightHistory: Record<string, unknown>;
  [key: string]: Record<string, unknown>;
}

export function adaptFilloutSubmission(
  formId: string,
  questions: RawQuestionAnswer[]
): AdaptedSections {
  const sections: AdaptedSections = {
    personalHistory: {},
    familyHistory: {},
    medicalHistory: {},
    foodPreferences: {},
    dietaryHabits: {},
    obesityActivity: {},
    eatingBehavior: {},
    lifestyleActivity: {},
    weightHistory: {},
  };

  if (!isFormRegistered(formId)) {
    return sections;
  }

  const config = getFormConfig(formId);
  const qMap = new Map<string, unknown>();
  for (const q of questions) {
    qMap.set(q.id, q.value);
    qMap.set(q.name.trim(), q.value);
  }

  for (const rule of config.mappings) {
    let rawVal: unknown = undefined;
    if (qMap.has(rule.widgetId)) {
      rawVal = qMap.get(rule.widgetId);
    } else if (qMap.has(rule.fieldKey)) {
      rawVal = qMap.get(rule.fieldKey);
    }

    if (rawVal !== undefined && rawVal !== null) {
      let finalVal: unknown = rawVal;

      if (rule.transform === 'number') {
        const num = typeof rawVal === 'number' ? rawVal : parseFloat(String(rawVal));
        finalVal = isNaN(num) ? undefined : num;
      } else if (rule.transform === 'string') {
        finalVal = String(rawVal).trim();
      } else if (rule.transform === 'boolean') {
        finalVal = Boolean(rawVal);
      } else if (rule.transform === 'string_array') {
        finalVal = Array.isArray(rawVal)
          ? rawVal.map((v) => String(v).trim())
          : [String(rawVal).trim()];
      }

      if (finalVal !== undefined) {
        if (!sections[rule.section]) {
          sections[rule.section] = {};
        }
        sections[rule.section][rule.targetKey] = finalVal;
      }
    }
  }

  return sections;
}
