import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import type { ServiceReportFieldDef } from '@/modules/service-reports/domain/service-report-template.types';
import { InBodyPrintableDocument } from '../InBodyPrintableDocument';

const testFields: ServiceReportFieldDef[] = [
  {
    key: 'weightKg',
    labelAr: 'الوزن',
    labelEn: 'Weight',
    dataType: 'decimal',
    unit: 'kg',
    required: true,
    aiExtractable: true,
  },
  {
    key: 'bfmKg',
    labelAr: 'كتلة الدهون',
    labelEn: 'Body Fat Mass',
    dataType: 'decimal',
    unit: 'kg',
    required: false,
    aiExtractable: true,
  },
  {
    key: 'pbf',
    labelAr: 'نسبة الدهون',
    labelEn: 'Percent Body Fat',
    dataType: 'percentage',
    unit: '%',
    required: false,
    aiExtractable: true,
  },
  {
    key: 'smmKg',
    labelAr: 'الكتلة العضلية',
    labelEn: 'Skeletal Muscle Mass',
    dataType: 'decimal',
    unit: 'kg',
    required: false,
    aiExtractable: true,
  },
];

describe('InBodyPrintableDocument', () => {
  it('renders A4 clinical letterhead with patient info and categorized metrics', () => {
    const html = renderToStaticMarkup(
      <InBodyPrintableDocument
        templateTitle="InBody Dial H40"
        fields={testFields}
        values={{ weightKg: 82.5, bfmKg: 20.1, pbf: 24.3, smmKg: 34.2 }}
        assessedAt="2026-11-25 10:00"
        patientName="سارة أحمد"
        patientCode="PAT-2026-00008"
        patientAge={28}
        patientGender="Female"
        format="a4"
        locale="ar"
      />
    );

    expect(html).toContain('inbody-print-a4');
    expect(html).toContain('سارة أحمد');
    expect(html).toContain('PAT-2026-00008');
    expect(html).toContain('82.5');
    expect(html).toContain('20.1');
    expect(html).toContain('24.3');
  });

  it('renders 80mm thermal receipt format with monospace styling and divider lines', () => {
    const html = renderToStaticMarkup(
      <InBodyPrintableDocument
        templateTitle="InBody Dial H40"
        fields={testFields}
        values={{ weightKg: 82.5, bfmKg: 20.1, pbf: 24.3, smmKg: 34.2 }}
        assessedAt="2026-11-25 10:00"
        patientName="سارة أحمد"
        patientCode="PAT-2026-00008"
        format="thermal"
        locale="ar"
      />
    );

    expect(html).toContain('inbody-print-thermal');
    expect(html).toContain('عيادات نيوتري شيفت التخصصية');
    expect(html).toContain('سارة أحمد');
    expect(html).toContain('82.5 kg');
    expect(html).toContain('20.1 kg');
  });
});
