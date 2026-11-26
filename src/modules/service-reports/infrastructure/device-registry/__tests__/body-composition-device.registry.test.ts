import { describe, it, expect } from 'vitest';
import { BodyCompositionDeviceRegistry } from '../body-composition-device.registry';
import type { BodyCompositionDeviceSpec } from '../../../domain/body-composition-device.types';

describe('BodyCompositionDeviceRegistry', () => {
  it('pre-registers H30 and H40 specifications', () => {
    const registry = new BodyCompositionDeviceRegistry();
    const all = registry.listAll();
    expect(all.length).toBeGreaterThanOrEqual(2);

    const h30 = registry.getDeviceSpec('H30');
    expect(h30.model).toBe('H30');
    expect(h30.serviceCode).toBe('SRV-INBODY-BASIC');

    const h40 = registry.getDeviceSpec('H40');
    expect(h40.model).toBe('H40');
    expect(h40.serviceCode).toBe('SRV-INBODY-H40');
  });

  it('retrieves device spec case-insensitively', () => {
    const registry = new BodyCompositionDeviceRegistry();
    expect(registry.getDeviceSpec('h40').model).toBe('H40');
    expect(registry.getDeviceSpec('h30').model).toBe('H30');
  });

  it('throws when requested model is not registered (Fail Loud)', () => {
    const registry = new BodyCompositionDeviceRegistry();
    expect(() => registry.getDeviceSpec('UNKNOWN_MODEL')).toThrow(
      'Device specification for model "UNKNOWN_MODEL" is not registered.'
    );
  });

  it('detects H40 from soft lean mass header signature', () => {
    const registry = new BodyCompositionDeviceRegistry();
    const headers = [
      'Date',
      'Measurement device.',
      'Weight(kg)',
      'Skeletal Muscle Mass(kg)',
      'Soft Lean Mass(kg)',
      'Body Fat Mass(kg)',
    ];
    const detected = registry.detectDeviceFromHeaders(headers);
    expect(detected).not.toBeNull();
    expect(detected?.model).toBe('H40');
  });

  it('detects H40 from sample rows containing Measurement device. = H40', () => {
    const registry = new BodyCompositionDeviceRegistry();
    const headers = ['Date', 'Measurement device.', 'Weight(kg)'];
    const sampleRows = [{ Date: '20261121012314', 'Measurement device.': 'H40', 'Weight(kg)': '98.0' }];
    const detected = registry.detectDeviceFromHeaders(headers, sampleRows);
    expect(detected).not.toBeNull();
    expect(detected?.model).toBe('H40');
  });

  it('detects H30 when signature headers match H30 and no H40-specific headers exist', () => {
    const registry = new BodyCompositionDeviceRegistry();
    const headers = [
      'Weight(kg)',
      'Skeletal Muscle Mass(kg)',
      'Body Fat Mass(kg)',
      'BMI(kg/m²)',
    ];
    const detected = registry.detectDeviceFromHeaders(headers);
    expect(detected).not.toBeNull();
    expect(detected?.model).toBe('H30');
  });

  it('returns null when headers do not match any known body composition device', () => {
    const registry = new BodyCompositionDeviceRegistry();
    const headers = ['PatientName', 'InvoiceId', 'AmountEgp'];
    const detected = registry.detectDeviceFromHeaders(headers);
    expect(detected).toBeNull();
  });

  it('allows registering a custom device specification', () => {
    const registry = new BodyCompositionDeviceRegistry();
    const customSpec: BodyCompositionDeviceSpec = {
      model: 'INBODY_770',
      nameEn: 'InBody 770 Clinical',
      nameAr: 'إن بادي 770 السريري',
      templateId: 'tpl-inbody-770',
      serviceCode: 'SRV-INBODY-770',
      csvHeaderSignature: ['inbody 770', 'ecw ratio'],
      fields: [{ key: 'weightKg', labelEn: 'Weight', labelAr: 'الوزن', dataType: 'decimal', required: true }],
      parseRow: (row) => ({ weightKg: parseFloat(row['weight'] || '70') }),
    };

    registry.register(customSpec);
    expect(registry.getDeviceSpec('INBODY_770').nameEn).toBe('InBody 770 Clinical');
  });
});
