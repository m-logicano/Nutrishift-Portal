import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { diagnosticsCopyEn } from '@/copy/diagnostics.en';
import type { PatientInBodyAssessmentRecord } from '@/modules/service-reports/domain/service-report.types';
import {
  computeInBodyDeltas,
  PatientInBodyTrendsCard,
} from '../PatientInBodyTrendsCard';

function makeAssessment(
  overrides: Partial<PatientInBodyAssessmentRecord>
): PatientInBodyAssessmentRecord {
  return {
    id: 'inbody-1',
    patientId: 'PAT-1',
    serviceReportId: 'rep-1',
    documentId: null,
    assessedAt: '2026-10-01 10:00:00',
    weightKg: 82.5,
    heightCm: 175,
    bmi: 26.94,
    smmKg: 32.1,
    bfmKg: 21.4,
    ffmKg: 61.1,
    pbf: 25.9,
    visceralFatLevel: 11,
    bmrKcal: 1690,
    whr: 0.91,
    inbodyScore: 76,
    tbwLiters: 44.8,
    captureMethod: 'hardware_lcd_derived',
    verifiedBy: 'doc@nutrishift.clinic',
    createdAt: '2026-10-01 10:05:00',
    updatedAt: '2026-10-01 10:05:00',
    ...overrides,
  };
}

describe('PatientInBodyTrendsCard & computeInBodyDeltas (US3)', () => {
  it('returns null summary and renders empty state when no assessments exist', () => {
    const summary = computeInBodyDeltas([]);
    expect(summary).toEqual({ latest: null, previous: null, deltas: null });

    const html = renderToStaticMarkup(
      <PatientInBodyTrendsCard
        assessments={[]}
        copy={diagnosticsCopyEn.patientInBody}
      />
    );
    expect(html).toContain(diagnosticsCopyEn.patientInBody.emptyState);
  });

  it('treats single assessment as baseline with null deltas', () => {
    const single = makeAssessment({ weightKg: 80.0, pbf: 24.5 });
    const summary = computeInBodyDeltas([single]);

    expect(summary.latest?.id).toBe('inbody-1');
    expect(summary.previous).toBeNull();
    expect(summary.deltas).toBeNull();

    const html = renderToStaticMarkup(
      <PatientInBodyTrendsCard
        assessments={[single]}
        copy={diagnosticsCopyEn.patientInBody}
      />
    );
    expect(html).toContain('80');
    expect(html).toContain(diagnosticsCopyEn.patientInBody.baselineLabel);
  });

  it('computes signed deltas between latest and previous visits regardless of input ordering and preserves nulls', () => {
    const older = makeAssessment({
      id: 'inbody-older',
      assessedAt: '2026-10-01 09:00:00',
      weightKg: 84.0,
      smmKg: null,
      pbf: 28.5,
      visceralFatLevel: 12,
    });
    const newer = makeAssessment({
      id: 'inbody-newer',
      assessedAt: '2026-11-01 09:00:00',
      weightKg: 81.25,
      smmKg: 33.4,
      pbf: 25.1,
      visceralFatLevel: 10,
    });

    const summary = computeInBodyDeltas([older, newer]);
    expect(summary.latest?.id).toBe('inbody-newer');
    expect(summary.previous?.id).toBe('inbody-older');
    expect(summary.deltas).toEqual({
      weightKg: -2.75,
      smmKg: null,
      pbf: -3.4,
      visceralFatLevel: -2,
    });

    const html = renderToStaticMarkup(
      <PatientInBodyTrendsCard
        assessments={[older, newer]}
        copy={diagnosticsCopyEn.patientInBody}
      />
    );
    expect(html).toContain('-2.75');
    expect(html).toContain('-3.4');
    expect(html).toContain('-2');
    expect(html).toContain(diagnosticsCopyEn.patientInBody.baselineLabel);
  });
});
