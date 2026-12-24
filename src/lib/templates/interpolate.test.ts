import { describe, expect, it } from 'vitest';
import { interpolateTemplateString, lookupDotPathValue } from './interpolate';

describe('interpolateTemplateString', () => {
  it('interpolates flat and nested dot-path placeholders including Arabic text', () => {
    const result = interpolateTemplateString(
      'أهلاً {{patientName}}! حمل دليلك من هنا: {{guide.url}}',
      { patientName: 'أحمد', guide: { url: 'https://drive.google.com/uc?export=download&id=123' } }
    );
    expect(result).toBe('أهلاً أحمد! حمل دليلك من هنا: https://drive.google.com/uc?export=download&id=123');
  });

  it('replaces missing or nullish placeholders with empty strings', () => {
    expect(interpolateTemplateString('Hi {{missing}} {{empty}}!', { empty: null })).toBe('Hi  !');
  });

  it('blocks prototype pollution segments', () => {
    expect(lookupDotPathValue({}, '__proto__.polluted')).toBeUndefined();
    expect(lookupDotPathValue({}, 'constructor.prototype')).toBeUndefined();
    expect(interpolateTemplateString('val={{__proto__.toString}}', {})).toBe('val=');
  });
});
