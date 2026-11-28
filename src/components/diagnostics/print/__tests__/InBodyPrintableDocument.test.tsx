import React from 'react';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import type { ServiceReportFieldDef } from '@/modules/service-reports/domain/service-report-template.types';
import { InBodyPrintableDocument } from '../InBodyPrintableDocument';
import { getPrintPageCss } from '../print-page-rules';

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
  {
    key: 'upperLower',
    labelAr: 'توازن الجزء العلوي والسفلي',
    labelEn: 'Upper-Lower Balance',
    dataType: 'integer',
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
        values={{ weightKg: 82.5, bfmKg: 20.1, pbf: 24.3, smmKg: 34.2, upperLower: 0 }}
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
    expect(html).toContain('متوازن (طبيعي)');
  });

  it('renders 80mm thermal receipt format without inverted black-on-black headers or select-all', () => {
    const html = renderToStaticMarkup(
      <InBodyPrintableDocument
        templateTitle="InBody Dial H40"
        fields={testFields}
        values={{ weightKg: 82.5, bfmKg: 20.1, pbf: 24.3, smmKg: 34.2, upperLower: 1 }}
        assessedAt="2026-11-25 10:00"
        patientName="سارة أحمد"
        patientCode="PAT-2026-00008"
        format="thermal"
        locale="ar"
      />
    );

    expect(html).toContain('inbody-print-thermal');
    expect(html).toContain('data-thermal-width="80"');
    expect(html).toContain('عيادات نيوتري شيفت التخصصية');
    expect(html).toContain('سارة أحمد');
    expect(html).toContain('82.5 kg');
    expect(html).toContain('20.1 kg');
    expect(html).toContain('متطور علوياً');
    expect(html).toContain('dir="ltr"');
    expect(html).not.toContain('bg-black text-white');
    expect(html).not.toContain('select-all');
  });

  it('supports compact 70mm and 60mm thermal roll width attributes', () => {
    const html70 = renderToStaticMarkup(
      <InBodyPrintableDocument
        templateTitle="InBody Dial H40"
        fields={testFields}
        values={{ weightKg: 82.5 }}
        assessedAt="2026-11-25 10:00"
        format="thermal"
        thermalWidthMm={70}
        locale="ar"
      />
    );
    const html60 = renderToStaticMarkup(
      <InBodyPrintableDocument
        templateTitle="InBody Dial H40"
        fields={testFields}
        values={{ weightKg: 82.5 }}
        assessedAt="2026-11-25 10:00"
        format="thermal"
        thermalWidthMm={60}
        locale="ar"
      />
    );

    expect(html70).toContain('data-thermal-width="70"');
    expect(html60).toContain('data-thermal-width="60"');
  });

  it('localizes thermal receipt labels cleanly when locale is English', () => {
    const html = renderToStaticMarkup(
      <InBodyPrintableDocument
        templateTitle="InBody Dial H40"
        fields={testFields}
        values={{ weightKg: 75, upperLower: 0 }}
        assessedAt="2026-11-25 10:00"
        patientName="Jane Doe"
        patientCode="PAT-001"
        patientAge={30}
        patientGender="Female"
        verifiedBy="dr.smith@nutrishift.com"
        format="thermal"
        locale="en"
      />
    );

    expect(html).toContain('dir="ltr"');
    expect(html).toContain('Patient:');
    expect(html).toContain('Patient ID:');
    expect(html).toContain('30 yrs • Female');
    expect(html).toContain('Verified by: dr.smith@nutrishift.com');
    expect(html).toContain('Balanced (Normal)');
  });
});

describe('getPrintPageCss & inbody-print.css', () => {
  it('returns 80mm, 70mm, and 60mm continuous page dimensions for thermal format', () => {
    expect(getPrintPageCss('thermal')).toContain('size: 80mm auto');
    expect(getPrintPageCss('thermal', 70)).toContain('size: 70mm auto');
    expect(getPrintPageCss('thermal', 60)).toContain('size: 60mm auto');
    expect(getPrintPageCss('thermal')).toContain('margin: 0');
    expect(getPrintPageCss('a4')).toContain('size: A4 portrait');
    expect(getPrintPageCss('a5')).toContain('size: A5 portrait');
  });

  it('scopes ghost-portal print hiding, flattens dialog flow, and scales typography by thermal width', () => {
    const inbodyCss = readFileSync(
      resolve(process.cwd(), 'src/components/diagnostics/print/inbody-print.css'),
      'utf8'
    );
    const ghostPortalCss = readFileSync(
      resolve(process.cwd(), 'src/app/ghost-portal.css'),
      'utf8'
    );

    expect(ghostPortalCss).toContain('body:has(#invoiceReceiptModal) *');
    expect(ghostPortalCss).not.toMatch(/@media print\s*\{\s*body \*/);
    expect(inbodyCss).toContain('[data-inbody-print-dialog="true"] *');
    expect(inbodyCss).toContain('display: block !important');
    expect(inbodyCss).toContain('visibility: visible !important');
    expect(inbodyCss).toContain('overflow-x: visible !important');
    expect(inbodyCss).toContain('max-width: none !important');
    expect(inbodyCss).toContain('transform: none !important');
    expect(inbodyCss).toContain('translate: none !important');
    expect(inbodyCss).toContain('--thermal-body-size: 12.5px');
    expect(inbodyCss).toContain('[data-thermal-width="70"]');
    expect(inbodyCss).toContain('[data-thermal-width="60"]');
    expect(inbodyCss).toContain('@media print and (max-width: 73mm)');
    expect(inbodyCss).toContain('width: 80mm');
  });
});
