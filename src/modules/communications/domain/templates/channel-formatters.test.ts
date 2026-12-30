import { describe, expect, it } from 'vitest';
import { channelFormatterRegistry } from './channel-formatters';
import { sanitizeEmailHtmlFragment } from './safe-html';

describe('channelFormatterRegistry', () => {
  it('escapes HTML variables and wraps email in branded RTL/LTR clinical shell', () => {
    const formatter = channelFormatterRegistry.get('email');
    const arRes = formatter.format({
      template: {
        subjectAr: 'إيصال {{patientName}}',
        subjectEn: 'Receipt {{patientName}}',
        bodyAr: 'مرحباً {{patientName}}\nhttps://portal.nutrishift.clinic/receipt',
        bodyEn: 'Hello {{patientName}}',
      },
      override: null,
      locale: 'ar',
      variables: { patientName: '<script>alert(1)</script>أحمد' },
      redactedKeys: new Set<string>(),
    });

    expect(arRes.htmlBody).toContain('dir="rtl"');
    expect(arRes.htmlBody).toContain('#1C3B2B');
    expect(arRes.htmlBody).toContain('&lt;script&gt;alert(1)&lt;/script&gt;');
    expect(arRes.htmlBody).not.toContain('<script>');
    expect(arRes.htmlBody).toContain('href="https://portal.nutrishift.clinic/receipt"');

    const enRes = formatter.format({
      template: {
        subjectAr: 'إيصال',
        subjectEn: 'Receipt',
        bodyAr: 'مرحباً {{patientName}}',
        bodyEn: 'Hello {{patientName}}',
      },
      override: null,
      locale: 'en',
      variables: { patientName: 'Ali' },
      redactedKeys: new Set<string>(),
    });
    expect(enRes.htmlBody).toContain('dir="ltr"');
  });

  it('masks redacted OTP variables in auditBody while keeping live carrier body intact', () => {
    const formatter = channelFormatterRegistry.get('whatsapp');
    const res = formatter.format({
      template: {
        subjectAr: null,
        subjectEn: null,
        bodyAr: 'رمزك هو {{code}} صالح لمدة {{ttlMinutes}} دقائق',
        bodyEn: 'Your code is {{code}} valid for {{ttlMinutes}} minutes',
        metaTemplateName: 'nutrishift_otp',
        metaLanguageMap: { ar: 'ar', en: 'en_US' },
        metaVariableOrder: ['code', 'ttlMinutes'],
      },
      override: null,
      locale: 'en',
      variables: { code: '654321', ttlMinutes: '5' },
      redactedKeys: new Set(['code']),
    });

    expect(res.body).toContain('654321');
    expect(res.auditBody).not.toContain('654321');
    expect(res.auditBody).toContain('••••••');
    expect(res.metaHsm).toEqual({
      templateName: 'nutrishift_otp',
      languageCode: 'en_US',
      positionalParameters: ['654321', '5'],
    });
  });

  it('strips HTML tags for SMS output', () => {
    const formatter = channelFormatterRegistry.get('sms');
    const res = formatter.format({
      template: {
        subjectAr: null,
        subjectEn: null,
        bodyAr: '<p>مرحباً <strong>{{name}}</strong></p>',
        bodyEn: '<p>Hello <strong>{{name}}</strong></p>',
      },
      override: null,
      locale: 'en',
      variables: { name: 'Sara' },
      redactedKeys: new Set<string>(),
    });
    expect(res.body).toBe('Hello Sara');
    expect(res.smsMetrics?.encoding).toBe('gsm');
  });
});

describe('sanitizeEmailHtmlFragment', () => {
  it('strips script tags, iframes, and javascript: links', () => {
    const clean = sanitizeEmailHtmlFragment(
      '<p>Hi</p><script>evil()</script><iframe src="https://x.com"></iframe><a href="javascript:alert(1)">Bad</a><a href="https://nutrishift.clinic">Good</a>'
    );
    expect(clean).not.toContain('<script');
    expect(clean).not.toContain('<iframe');
    expect(clean).not.toContain('javascript:');
    expect(clean).toContain('href="https://nutrishift.clinic"');
  });
});
