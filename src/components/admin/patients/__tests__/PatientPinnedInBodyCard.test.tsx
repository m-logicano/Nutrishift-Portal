import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, it, expect, vi } from 'vitest';
import { PatientPinnedInBodyCard } from '../PatientPinnedInBodyCard';
import type { PinnedInBodySnapshot } from '@/modules/service-reports/domain/pinned-inbody.types';

describe('PatientPinnedInBodyCard', () => {
  const sampleSnapshot: PinnedInBodySnapshot = {
    assessmentId: '11111111-1111-4111-a111-111111111111',
    assessedAt: '2026-11-21 01:23:14',
    weightKg: 98.0,
    smmKg: 38.0,
    pbf: 31.8,
    bmi: 32.2,
    visceralFatLevel: 14,
    bmrKcal: 1813,
    deviceModel: 'H40',
    pinnedAt: '2026-11-22 10:00:00',
    pinnedBy: 'dr.marley@nutrishift.com',
  };

  it('renders empty state when no pinned snapshot is provided', () => {
    const html = renderToStaticMarkup(
      <PatientPinnedInBodyCard
        patientId="PAT-1001"
        pinnedSnapshot={null}
        locale="en"
        onNavigateToInBody={vi.fn()}
      />
    );

    expect(html).toContain('No Pinned InBody Baseline');
    expect(html).toContain('Open InBody Ledger');
  });

  it('renders pinned baseline metrics and device model badge when snapshot exists', () => {
    const html = renderToStaticMarkup(
      <PatientPinnedInBodyCard
        patientId="PAT-1001"
        pinnedSnapshot={sampleSnapshot}
        locale="en"
        onNavigateToInBody={vi.fn()}
      />
    );

    expect(html).toContain('Pinned Baseline InBody');
    expect(html).toContain('H40');
    expect(html).toContain('98');
    expect(html).toContain('38');
    expect(html).toContain('31.8');
    expect(html).toContain('32.2');
    expect(html).toContain('14');
    expect(html).toContain('1813');
    expect(html).toContain('Unpin Baseline');
  });
});
