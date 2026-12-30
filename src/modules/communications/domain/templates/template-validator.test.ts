import { describe, expect, it } from 'vitest';
import { getSystemTemplateContract } from './system-template-contracts';
import {
  calculateSmsMetrics,
  validateRuntimeVariables,
  validateTemplateDefinition,
} from './template-validator';
import { MissingTemplateVariablesError } from './message-template.types';

describe('validateTemplateDefinition', () => {
  it('accepts valid system template containing all required variables in AR and EN', () => {
    const contract = getSystemTemplateContract('auth.whatsapp_otp')!;
    const res = validateTemplateDefinition(
      {
        supportedChannels: ['whatsapp'],
        subjectAr: contract.subjectAr,
        subjectEn: contract.subjectEn,
        bodyAr: contract.bodyAr,
        bodyEn: contract.bodyEn,
        variablesHint: contract.variables.map((v) => v.key),
        requiredVariables: contract.variables.filter((v) => v.required).map((v) => v.key),
        metaVariableOrder: ['code', 'ttlMinutes'],
        channelOverrides: [],
      },
      contract
    );
    expect(res.valid).toBe(true);
    expect(res.errors).toHaveLength(0);
  });

  it('rejects system template missing required variable in Arabic body', () => {
    const contract = getSystemTemplateContract('auth.whatsapp_otp')!;
    const res = validateTemplateDefinition(
      {
        supportedChannels: ['whatsapp'],
        bodyAr: 'صالح لمدة {{ttlMinutes}} دقائق',
        bodyEn: contract.bodyEn,
        variablesHint: ['code', 'ttlMinutes'],
        requiredVariables: ['code', 'ttlMinutes'],
        channelOverrides: [],
      },
      contract
    );
    expect(res.valid).toBe(false);
    expect(res.errors.some((e) => e.code === 'MISSING_REQUIRED_VARIABLE' && e.variable === 'code')).toBe(
      true
    );
  });

  it('rejects unknown/misspelled variable tokens on system templates', () => {
    const contract = getSystemTemplateContract('auth.whatsapp_otp')!;
    const res = validateTemplateDefinition(
      {
        supportedChannels: ['whatsapp'],
        bodyAr: 'رمزك {{code}} لمدة {{ttlMinuts}} دقيقة',
        bodyEn: contract.bodyEn,
        variablesHint: ['code', 'ttlMinutes'],
        requiredVariables: ['code', 'ttlMinutes'],
        channelOverrides: [],
      },
      contract
    );
    expect(res.valid).toBe(false);
    expect(res.errors.some((e) => e.code === 'UNKNOWN_VARIABLE' && e.variable === 'ttlMinuts')).toBe(true);
  });

  it('rejects invalid Meta HSM positional parameter names', () => {
    const contract = getSystemTemplateContract('auth.whatsapp_otp')!;
    const res = validateTemplateDefinition(
      {
        supportedChannels: ['whatsapp'],
        bodyAr: contract.bodyAr,
        bodyEn: contract.bodyEn,
        variablesHint: ['code', 'ttlMinutes'],
        requiredVariables: ['code', 'ttlMinutes'],
        metaVariableOrder: ['nonExistentVar'],
        channelOverrides: [],
      },
      contract
    );
    expect(res.valid).toBe(false);
    expect(res.errors.some((e) => e.code === 'INVALID_META_VARIABLE')).toBe(true);
  });
});

describe('calculateSmsMetrics', () => {
  it('detects unicode/Arabic vs GSM-7 segments accurately', () => {
    const gsm = calculateSmsMetrics('Hello NutriShift patient');
    expect(gsm.encoding).toBe('gsm');
    expect(gsm.segmentCount).toBe(1);

    const arabic = calculateSmsMetrics('مرحباً بك في عيادات نيوتري شيفت الطبية المتخصصة '.repeat(3));
    expect(arabic.encoding).toBe('unicode');
    expect(arabic.exceedsSingleSegment).toBe(true);
    expect(arabic.segmentCount).toBeGreaterThan(1);
  });
});

describe('validateRuntimeVariables', () => {
  it('throws MissingTemplateVariablesError when required variable is blank', () => {
    expect(() =>
      validateRuntimeVariables('auth.whatsapp_otp', ['code', 'ttlMinutes'], {
        code: '   ',
        ttlMinutes: '5',
      })
    ).toThrow(MissingTemplateVariablesError);
  });
});
