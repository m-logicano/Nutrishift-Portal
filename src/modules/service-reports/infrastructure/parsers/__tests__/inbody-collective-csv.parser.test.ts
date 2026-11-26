import { describe, it, expect } from 'vitest';
import {
  InBodyCollectiveCsvParser,
  parseTimestampToDateTime,
} from '../inbody-collective-csv.parser';

describe('InBodyCollectiveCsvParser', () => {
  const parser = new InBodyCollectiveCsvParser();

  const realH40SampleCsv = `Date,Measurement device.,Weight(kg),Skeletal Muscle Mass(kg),Soft Lean Mass(kg),Body Fat Mass(kg),BMI(kg/m²),Percent Body Fat(%),Basal Metabolic Rate(kcal),InBody Score,Waist Hip Ratio,Visceral Fat Level(Level),Upper-Lower,Upper,Lower,Leg Muscle Level(Level)
20261121012314,H40,98.0,38.0,63.1,31.2,32.2,31.8,1813,71.0,1.03,14.0,1,0,0,7.0
20261121013500,H40,75.4,32.1,51.0,21.0,24.5,27.8,1540,78.0,0.85,6.0,0,0,0,8.0`;

  it('parses real H40 collective CSV sample with extended metrics', () => {
    const result = parser.parse(realH40SampleCsv);

    expect(result.deviceSpec.model).toBe('H40');
    expect(result.scans).toHaveLength(2);

    const first = result.scans[0];
    expect(first.externalScanId).toBe('H40-20261121012314');
    expect(first.rawTimestamp).toBe('20261121012314');
    expect(first.assessedAt).toBe('2026-11-21 01:23:14');
    expect(first.deviceModel).toBe('H40');
    expect(first.metrics.weightKg).toBe(98.0);
    expect(first.metrics.smmKg).toBe(38.0);
    expect(first.metrics.bmi).toBe(32.2);
    expect(first.metrics.pbf).toBe(31.8);
    expect(first.metrics.bmrKcal).toBe(1813);
    expect(first.metrics.inbodyScore).toBe(71);
    expect(first.metrics.whr).toBe(1.03);
    expect(first.metrics.visceralFatLevel).toBe(14);

    // Extended metrics
    expect(first.extendedMetrics).toEqual({
      softLeanMassKg: 63.1,
      legMuscleLevel: 7,
      upperLower: 1,
      upper: 0,
      lower: 0,
    });

    const second = result.scans[1];
    expect(second.externalScanId).toBe('H40-20261121013500');
    expect(second.metrics.weightKg).toBe(75.4);
    expect(second.extendedMetrics).toEqual({
      softLeanMassKg: 51.0,
      legMuscleLevel: 8,
      upperLower: 0,
      upper: 0,
      lower: 0,
    });
  });

  it('handles UTF-8 BOM prefix gracefully', () => {
    const bomCsv = `\uFEFF${realH40SampleCsv}`;
    const result = parser.parse(bomCsv);
    expect(result.scans).toHaveLength(2);
    expect(result.deviceSpec.model).toBe('H40');
  });

  it('handles semicolon-separated CSV export', () => {
    const semicolonCsv = `Date;Measurement device.;Weight(kg);Skeletal Muscle Mass(kg);Soft Lean Mass(kg);Body Fat Mass(kg);BMI(kg/m²);Percent Body Fat(%);Basal Metabolic Rate(kcal);InBody Score;Waist Hip Ratio;Visceral Fat Level(Level);Upper-Lower;Upper;Lower;Leg Muscle Level(Level)
20261121012314;H40;88.5;35.0;58.0;26.0;28.0;29.3;1700;75.0;0.92;9.0;0;0;0;7.0`;

    const result = parser.parse(semicolonCsv);
    expect(result.scans).toHaveLength(1);
    expect(result.scans[0].metrics.weightKg).toBe(88.5);
  });

  it('parses InBody H30 export format', () => {
    const h30Csv = `Date,Weight(kg),Skeletal Muscle Mass(kg),Body Fat Mass(kg),BMI(kg/m²),Percent Body Fat(%),Basal Metabolic Rate(kcal),InBody Score,Waist Hip Ratio,Visceral Fat Level(Level),Total Body Water(L)
20261120150000,70.2,30.5,18.2,23.1,25.9,1520,80,0.84,5,38.5`;

    const result = parser.parse(h30Csv);
    expect(result.deviceSpec.model).toBe('H30');
    expect(result.scans).toHaveLength(1);
    expect(result.scans[0].externalScanId).toBe('H30-20261120150000');
    expect(result.scans[0].metrics.weightKg).toBe(70.2);
    expect(result.scans[0].metrics.tbwLiters).toBe(38.5);
  });

  it('throws for empty file or insufficient rows', () => {
    expect(() => parser.parse('')).toThrow('CSV file is empty');
    expect(() => parser.parse('Only,Header,Row')).toThrow('CSV must contain a header row and at least one data row');
  });

  it('throws for unknown CSV schema', () => {
    const unknownCsv = `ColA,ColB,ColC\n1,2,3`;
    expect(() => parser.parse(unknownCsv)).toThrow('Unsupported or unknown device format');
  });

  describe('parseTimestampToDateTime', () => {
    it('converts 14-digit compact timestamp to MariaDB datetime string', () => {
      expect(parseTimestampToDateTime('20261121012314')).toBe('2026-11-21 01:23:14');
    });

    it('converts 8-digit date-only timestamp to midnight datetime string', () => {
      expect(parseTimestampToDateTime('20261121')).toBe('2026-11-21 00:00:00');
    });

    it('parses ISO date string', () => {
      const dt = parseTimestampToDateTime('2026-11-21T01:23:14.000Z');
      expect(dt).toContain('2026-11-21');
    });

    it('throws for invalid timestamp format', () => {
      expect(() => parseTimestampToDateTime('invalid-date')).toThrow('Unrecognized timestamp format');
    });
  });
});
