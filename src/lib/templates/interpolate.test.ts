import { describe, expect, it } from 'vitest';
import {
  extractTemplatePlaceholders,
  interpolateTemplateString,
  lookupDotPathValue,
} from './interpolate';

describe('interpolateTemplateString', () => {
  it('interpolates flat and nested dot-path placeholders including Arabic text', () => {
    const result = interpolateTemplateString(
      'أهلاً {{patientName}}! حمل دليلك من هنا: {{guide.url}}',
      {
        patientName: 'أحمد',
        guide: { url: 'https://drive.google.com/uc?export=download&id=123' },
      }
    );
    expect(result).toBe(
      'أهلاً أحمد! حمل دليلك من هنا: https://drive.google.com/uc?export=download&id=123'
    );
  });

  it('replaces missing or nullish placeholders with empty strings', () => {
    expect(interpolateTemplateString('Hi {{missing}} {{empty}}!', { empty: null })).toBe(
      'Hi  !'
    );
  });

  it('blocks prototype pollution segments', () => {
    expect(lookupDotPathValue({}, '__proto__.polluted')).toBeUndefined();
    expect(lookupDotPathValue({}, 'constructor.prototype')).toBeUndefined();
    expect(interpolateTemplateString('val={{__proto__.toString}}', {})).toBe('val=');
  });

  it('renders conditional sections only when the guard value is non-empty', () => {
    const tpl = [
      'مرحباً {{patientName}}',
      '{{#bookingSequenceNumber}}رقم الانتظار: #{{bookingSequenceNumber}}\n{{/bookingSequenceNumber}}',
      '{{#assessmentUrl}}رابط التقييم: {{assessmentUrl}}\n{{/assessmentUrl}}',
      'شكراً لك',
    ].join('\n');

    const withoutOptional = interpolateTemplateString(tpl, {
      patientName: 'سارة',
      bookingSequenceNumber: '',
      assessmentUrl: null,
    });
    expect(withoutOptional).not.toContain('رقم الانتظار');
    expect(withoutOptional).not.toContain('رابط التقييم');
    expect(withoutOptional).toContain('مرحباً سارة');
    expect(withoutOptional).toContain('شكراً لك');

    const withOptional = interpolateTemplateString(tpl, {
      patientName: 'سارة',
      bookingSequenceNumber: '12',
      assessmentUrl: 'https://forms.example.com/a',
    });
    expect(withOptional).toContain('رقم الانتظار: #12');
    expect(withOptional).toContain('رابط التقييم: https://forms.example.com/a');
  });

  it('supports optional transformValue callback for escaping or redaction', () => {
    const rendered = interpolateTemplateString(
      'Code: {{code}} Name: {{name}}',
      { code: '123456', name: '<b>Ali</b>' },
      {
        transformValue: (key, val) => (key === 'code' ? '••••••' : val.replace(/</g, '&lt;')),
      }
    );
    expect(rendered).toBe('Code: •••••• Name: &lt;b>Ali&lt;/b>');
  });

  it('extracts unique placeholders across inline and conditional tokens', () => {
    const keys = extractTemplatePlaceholders(
      'Hi {{patientName}}, {{#queueToken}}#{{queueToken}}{{/queueToken}} {{date}}'
    );
    expect(keys.sort()).toEqual(['date', 'patientName', 'queueToken']);
  });
});
