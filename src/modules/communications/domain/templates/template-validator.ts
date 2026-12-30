import { MESSAGE_TEMPLATES_CONFIG } from '@/config/message-templates';
import { extractTemplatePlaceholders } from '@/lib/templates/interpolate';
import {
  MissingTemplateVariablesError,
  type SmsSegmentInfo,
  type SystemTemplateContract,
  type TemplateValidationIssue,
  type TemplateValidationResult,
  type UpsertMessageTemplateInput,
} from './message-template.types';

const GSM7_BASIC_CHARS =
  /^[@£$¥èéùìòÇ\nØø\rÅåΔ_ΦΓΛΩΠΨΣΘΞÆæßÉ !"#¤%&'()*+,\-./0-9:;<=>?¡A-ZÄÖÑÜ§¿a-zäöñüà^{}\\[~\]|€]*$/;

/**
 * Calculates GSM-7 vs UCS-2 (Arabic/Emoji) SMS character count and segment breakdown.
 */
export function calculateSmsMetrics(text: string): SmsSegmentInfo {
  const charCount = text.length;
  const isGsm = GSM7_BASIC_CHARS.test(text);
  const encoding: SmsSegmentInfo['encoding'] = isGsm ? 'gsm' : 'unicode';
  const singleLimit = isGsm
    ? MESSAGE_TEMPLATES_CONFIG.validation.smsSegmentGsmChars
    : MESSAGE_TEMPLATES_CONFIG.validation.smsSegmentUnicodeChars;
  const multipartLimit = isGsm
    ? MESSAGE_TEMPLATES_CONFIG.validation.smsSegmentGsmMultipartChars
    : MESSAGE_TEMPLATES_CONFIG.validation.smsSegmentUnicodeMultipartChars;

  const segmentCount =
    charCount === 0
      ? 0
      : charCount <= singleLimit
        ? 1
        : Math.ceil(charCount / multipartLimit);

  return {
    encoding,
    charCount,
    segmentCount,
    exceedsSingleSegment: segmentCount > 1,
  };
}

function collectMissingRequired(
  field: string,
  text: string,
  requiredKeys: readonly string[],
  issues: TemplateValidationIssue[]
): void {
  const present = new Set(extractTemplatePlaceholders(text));
  for (const key of requiredKeys) {
    if (!present.has(key)) {
      issues.push({
        severity: 'error',
        code: 'MISSING_REQUIRED_VARIABLE',
        field,
        variable: key,
        message: `Field "${field}" is missing required placeholder {{${key}}}.`,
      });
    }
  }
}

function collectUnknownTokens(
  field: string,
  text: string,
  allowedKeys: ReadonlySet<string>,
  severity: 'error' | 'warning',
  issues: TemplateValidationIssue[]
): void {
  if (allowedKeys.size === 0) return;
  for (const token of extractTemplatePlaceholders(text)) {
    const rootKey = token.split('.')[0] ?? token;
    if (!allowedKeys.has(token) && !allowedKeys.has(rootKey)) {
      issues.push({
        severity,
        code: 'UNKNOWN_VARIABLE',
        field,
        variable: token,
        message: `Field "${field}" references undeclared placeholder {{${token}}}.`,
      });
    }
  }
}

function validateMetaOrder(
  field: string,
  order: readonly string[] | null | undefined,
  allowedKeys: ReadonlySet<string>,
  issues: TemplateValidationIssue[]
): void {
  if (!order || order.length === 0 || allowedKeys.size === 0) return;
  for (const key of order) {
    if (!allowedKeys.has(key)) {
      issues.push({
        severity: 'error',
        code: 'INVALID_META_VARIABLE',
        field,
        variable: key,
        message: `Meta HSM parameter mapping "${field}" references unknown variable "${key}".`,
      });
    }
  }
}

/**
 * Validates a template definition (and active channel overrides) against its
 * declared required variables or authoritative SystemTemplateContract.
 */
export function validateTemplateDefinition(
  input: Pick<
    UpsertMessageTemplateInput,
    | 'supportedChannels'
    | 'subjectAr'
    | 'subjectEn'
    | 'bodyAr'
    | 'bodyEn'
    | 'variablesHint'
    | 'requiredVariables'
    | 'metaVariableOrder'
    | 'channelOverrides'
  >,
  contract?: SystemTemplateContract | null
): TemplateValidationResult {
  const issues: TemplateValidationIssue[] = [];
  const requiredKeys = contract
    ? contract.variables.filter((v) => v.required).map((v) => v.key)
    : input.requiredVariables;

  const allowedKeys = new Set<string>(
    contract
      ? contract.variables.map((v) => v.key)
      : [...input.variablesHint, ...input.requiredVariables]
  );

  // Base AR & EN bodies must include all required placeholders
  collectMissingRequired('bodyAr', input.bodyAr, requiredKeys, issues);
  collectMissingRequired('bodyEn', input.bodyEn, requiredKeys, issues);

  // Unknown placeholders fail loudly on system templates, warn on custom templates
  const unknownSeverity: 'error' | 'warning' = contract ? 'error' : 'warning';
  collectUnknownTokens('bodyAr', input.bodyAr, allowedKeys, unknownSeverity, issues);
  collectUnknownTokens('bodyEn', input.bodyEn, allowedKeys, unknownSeverity, issues);
  if (input.subjectAr) {
    collectUnknownTokens('subjectAr', input.subjectAr, allowedKeys, unknownSeverity, issues);
  }
  if (input.subjectEn) {
    collectUnknownTokens('subjectEn', input.subjectEn, allowedKeys, unknownSeverity, issues);
  }
  validateMetaOrder('metaVariableOrder', input.metaVariableOrder, allowedKeys, issues);

  // Validate active channel overrides
  for (const override of input.channelOverrides) {
    if (!override.isActive) continue;
    const bodyAr = override.bodyAr?.trim() ?? '';
    const bodyEn = override.bodyEn?.trim() ?? '';

    if (bodyAr) {
      collectMissingRequired(`overrides.${override.channel}.bodyAr`, bodyAr, requiredKeys, issues);
      collectUnknownTokens(`overrides.${override.channel}.bodyAr`, bodyAr, allowedKeys, unknownSeverity, issues);
    }
    if (bodyEn) {
      collectMissingRequired(`overrides.${override.channel}.bodyEn`, bodyEn, requiredKeys, issues);
      collectUnknownTokens(`overrides.${override.channel}.bodyEn`, bodyEn, allowedKeys, unknownSeverity, issues);
    }
    if (override.subjectAr) {
      collectUnknownTokens(`overrides.${override.channel}.subjectAr`, override.subjectAr, allowedKeys, unknownSeverity, issues);
    }
    if (override.subjectEn) {
      collectUnknownTokens(`overrides.${override.channel}.subjectEn`, override.subjectEn, allowedKeys, unknownSeverity, issues);
    }
    validateMetaOrder(
      `overrides.${override.channel}.metaVariableOrder`,
      override.metaVariableOrder,
      allowedKeys,
      issues
    );
  }

  // SMS length advisory
  const smsOverride = input.channelOverrides.find((o) => o.channel === 'sms' && o.isActive);
  const smsMetricsAr = calculateSmsMetrics(smsOverride?.bodyAr?.trim() || input.bodyAr);
  const smsMetricsEn = calculateSmsMetrics(smsOverride?.bodyEn?.trim() || input.bodyEn);
  if (input.supportedChannels.includes('sms')) {
    if (smsMetricsAr.exceedsSingleSegment) {
      issues.push({
        severity: 'warning',
        code: 'SMS_MULTI_SEGMENT',
        field: 'bodyAr',
        message: `Arabic SMS spans ${smsMetricsAr.segmentCount} segments (${smsMetricsAr.charCount} chars).`,
      });
    }
    if (smsMetricsEn.exceedsSingleSegment) {
      issues.push({
        severity: 'warning',
        code: 'SMS_MULTI_SEGMENT',
        field: 'bodyEn',
        message: `English SMS spans ${smsMetricsEn.segmentCount} segments (${smsMetricsEn.charCount} chars).`,
      });
    }
  }

  const errors = issues.filter((i) => i.severity === 'error');
  const warnings = issues.filter((i) => i.severity === 'warning');

  return {
    valid: errors.length === 0,
    errors,
    warnings,
    smsMetricsAr,
    smsMetricsEn,
  };
}

/**
 * Throws `MissingTemplateVariablesError` loudly if any required runtime variable is
 * absent, null, undefined, or whitespace-only.
 */
export function validateRuntimeVariables(
  templateIdentifier: string,
  requiredKeys: readonly string[],
  variables: Readonly<Record<string, unknown>>
): void {
  const missing: string[] = [];
  for (const key of requiredKeys) {
    const val = variables[key];
    if (val === undefined || val === null) {
      missing.push(key);
      continue;
    }
    if (typeof val === 'string' && val.trim().length === 0) {
      missing.push(key);
    }
  }
  if (missing.length > 0) {
    throw new MissingTemplateVariablesError(templateIdentifier, missing);
  }
}
