import { describe, expect, it } from 'vitest';
import type { ServiceReportFieldDef } from '../service-report-template.types';
import {
  groupAndSortFieldsByCategory,
  isBasicParameter,
  resolveMetricCategory,
} from '../metric-category.registry';

describe('metric-category.registry', () => {
  it('resolves standard field categories automatically', () => {
    const weightField: ServiceReportFieldDef = {
      key: 'weightKg',
      labelAr: 'الوزن',
      labelEn: 'Weight',
      dataType: 'decimal',
      required: true,
      aiExtractable: true,
    };
    expect(resolveMetricCategory(weightField)).toBe('basic_measurements');

    const smmField: ServiceReportFieldDef = {
      key: 'smmKg',
      labelAr: 'العضلات',
      labelEn: 'SMM',
      dataType: 'decimal',
      required: false,
      aiExtractable: true,
    };
    expect(resolveMetricCategory(smmField)).toBe('muscles_data');

    const bfmField: ServiceReportFieldDef = {
      key: 'bfmKg',
      labelAr: 'الدهون',
      labelEn: 'BFM',
      dataType: 'decimal',
      required: false,
      aiExtractable: true,
    };
    expect(resolveMetricCategory(bfmField)).toBe('fats_data');

    const pbfField: ServiceReportFieldDef = {
      key: 'pbf',
      labelAr: 'نسبة الدهون',
      labelEn: 'PBF',
      dataType: 'percentage',
      required: false,
      aiExtractable: true,
    };
    expect(resolveMetricCategory(pbfField)).toBe('fats_data');

    const notesField: ServiceReportFieldDef = {
      key: 'notes',
      labelAr: 'ملاحظات',
      labelEn: 'Notes',
      dataType: 'string',
      required: false,
      aiExtractable: false,
    };
    expect(resolveMetricCategory(notesField)).toBe('notes_metadata');
  });

  it('honors explicit category property on ServiceReportFieldDef override', () => {
    const customField: ServiceReportFieldDef = {
      key: 'custom_muscle_power',
      labelAr: 'قوة العضلات',
      labelEn: 'Muscle Power',
      dataType: 'integer',
      required: false,
      aiExtractable: true,
      category: 'muscles_data',
    };
    expect(resolveMetricCategory(customField)).toBe('muscles_data');
  });

  it('correctly identifies basic parameters for overview cards', () => {
    const weightField: ServiceReportFieldDef = {
      key: 'weightKg',
      labelAr: 'الوزن',
      labelEn: 'Weight',
      dataType: 'decimal',
      required: true,
      aiExtractable: true,
    };
    expect(isBasicParameter(weightField)).toBe(true);

    const symmetryField: ServiceReportFieldDef = {
      key: 'upperLower',
      labelAr: 'توازن',
      labelEn: 'Balance',
      dataType: 'integer',
      required: false,
      aiExtractable: true,
    };
    expect(isBasicParameter(symmetryField)).toBe(false);
  });

  it('sorts bfmKg before pbf in fats_data category', () => {
    const fields: ServiceReportFieldDef[] = [
      {
        key: 'pbf',
        labelAr: 'نسبة الدهون',
        labelEn: 'PBF',
        dataType: 'percentage',
        required: false,
        aiExtractable: true,
      },
      {
        key: 'visceralFatLevel',
        labelAr: 'الدهون الحشوية',
        labelEn: 'Visceral Fat',
        dataType: 'integer',
        required: false,
        aiExtractable: true,
      },
      {
        key: 'bfmKg',
        labelAr: 'كتلة الدهون',
        labelEn: 'BFM',
        dataType: 'decimal',
        required: false,
        aiExtractable: true,
      },
    ];

    const groups = groupAndSortFieldsByCategory(fields);
    expect(groups).toHaveLength(1);
    expect(groups[0].category).toBe('fats_data');

    const fieldKeys = groups[0].fields.map((f) => f.key);
    expect(fieldKeys).toEqual(['bfmKg', 'pbf', 'visceralFatLevel']);
    expect(fieldKeys.indexOf('bfmKg')).toBeLessThan(fieldKeys.indexOf('pbf'));
  });
});
