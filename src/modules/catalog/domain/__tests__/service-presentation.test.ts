import { describe, expect, it } from 'vitest';
import {
  resolveServiceCategory,
  resolveServicePresentation,
} from '../service-presentation';

describe('service-presentation body composition devices', () => {
  it('resolves SRV-INBODY-USA-H40 distinctly in AR and EN', () => {
    expect(resolveServiceCategory('SRV-INBODY-USA-H40')).toEqual({
      canonicalKey: 'SRV-INBODY-USA-H40',
      category: 'inbody_scan',
    });
    expect(resolveServicePresentation('SRV-INBODY-USA-H40', null, 'ar').name).toBe(
      'تحليل مكونات الجسم بجهاز InBody الأمريكي'
    );
    expect(resolveServicePresentation('SRV-INBODY-USA-H40', null, 'en').name).toBe(
      'Body Composition Analysis (InBody USA)'
    );
  });

  it('resolves SRV-INBODY-OMRON-JP-BF511 distinctly without colliding with BF511', () => {
    expect(resolveServiceCategory('SRV-INBODY-OMRON-JP-BF511')).toEqual({
      canonicalKey: 'SRV-INBODY-OMRON-JP-BF511',
      category: 'inbody_scan',
    });
    expect(resolveServicePresentation('SRV-INBODY-OMRON-JP-BF511', null, 'ar').name).toBe(
      'تحليل مكونات الجسم بجهاز Omron الياباني'
    );
    expect(resolveServicePresentation('SRV-INBODY-OMRON-JP-BF511', null, 'en').name).toBe(
      'Body Composition Analysis (Omron Japan)'
    );
  });

  it('resolves SRV-INBODY-OMRON-DUAL-H40-BF511 distinctly without colliding with BF511', () => {
    expect(resolveServiceCategory('SRV-INBODY-OMRON-DUAL-H40-BF511')).toEqual({
      canonicalKey: 'SRV-INBODY-OMRON-DUAL-H40-BF511',
      category: 'inbody_scan',
    });
    expect(resolveServicePresentation('SRV-INBODY-OMRON-DUAL-H40-BF511', null, 'ar').name).toBe(
      'تحليل مكونات الجسم بجهازين InBody - Omron'
    );
    expect(resolveServicePresentation('SRV-INBODY-OMRON-DUAL-H40-BF511', null, 'en').name).toBe(
      'Dual Body Composition Analysis (InBody & Omron)'
    );
  });

  it('resolves existing SRV-INBODY-OMRON-BF511 unchanged', () => {
    expect(resolveServiceCategory('SRV-INBODY-OMRON-BF511')).toEqual({
      canonicalKey: 'SRV-INBODY-OMRON-BF511',
      category: 'inbody_scan',
    });
    expect(resolveServicePresentation('SRV-INBODY-OMRON-BF511', null, 'en').name).toBe(
      'Omron BF511 Body Composition Assessment'
    );
  });

  it('resolves Arabic raw service names for the new body composition devices', () => {
    expect(
      resolveServiceCategory('تحليل مكونات الجسم بجهاز inBody الامريكي').canonicalKey
    ).toBe('SRV-INBODY-USA-H40');
    expect(
      resolveServiceCategory('تحليل مكونات الجسم بجهاز Omron الياباني').canonicalKey
    ).toBe('SRV-INBODY-OMRON-JP-BF511');
    expect(
      resolveServiceCategory('تحليل مكونات الجسم بجهازين Inbody - Omron').canonicalKey
    ).toBe('SRV-INBODY-OMRON-DUAL-H40-BF511');
  });
});
