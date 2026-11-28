import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it, vi } from 'vitest';
import type { PatientInBodyAssessmentRecord } from '@/modules/service-reports/domain/service-report.types';

vi.mock('next/link', () => ({
  default: ({
    href,
    children,
    className,
    ...rest
  }: {
    href: string;
    children: React.ReactNode;
    className?: string;
  }) => (
    <a href={href} className={className} {...rest}>
      {children}
    </a>
  ),
}));

vi.mock('@/components/ui/dialog', () => ({
  Dialog: ({ open, children }: { open: boolean; children: React.ReactNode }) =>
    open ? <div data-testid="inbody-view-dialog">{children}</div> : null,
  DialogContent: ({
    children,
    className,
    dir,
  }: {
    children: React.ReactNode;
    className?: string;
    dir?: string;
  }) => (
    <div dir={dir} className={className}>
      {children}
    </div>
  ),
  DialogHeader: ({ children, className }: { children: React.ReactNode; className?: string }) => (
    <div className={className}>{children}</div>
  ),
  DialogTitle: ({ children, className }: { children: React.ReactNode; className?: string }) => (
    <h2 className={className}>{children}</h2>
  ),
  DialogDescription: ({ children, className }: { children: React.ReactNode; className?: string }) => (
    <p className={className}>{children}</p>
  ),
  DialogFooter: ({ children, className }: { children: React.ReactNode; className?: string }) => (
    <div className={className}>{children}</div>
  ),
}));

vi.mock('@/components/diagnostics/print/InBodyReportPrintDialog', () => ({
  InBodyReportPrintDialog: ({ isOpen }: { isOpen: boolean }) =>
    isOpen ? <div data-testid="inbody-print-dialog" /> : null,
}));

import { InBodyReportViewModal } from '../InBodyReportViewModal';

function makeAssessment(
  overrides: Partial<PatientInBodyAssessmentRecord> = {}
): PatientInBodyAssessmentRecord {
  return {
    id: 'inbody-42',
    patientId: 'PAT-42',
    serviceReportId: '11111111-1111-4111-8111-111111111111',
    documentId: 'DOC-99',
    assessedAt: '2026-11-20 09:15:00',
    weightKg: 78.4,
    heightCm: 174,
    bmi: 25.89,
    smmKg: 31.2,
    bfmKg: 19.6,
    ffmKg: 58.8,
    pbf: 25.0,
    visceralFatLevel: 9,
    bmrKcal: 1640,
    whr: 0.87,
    inbodyScore: 78,
    tbwLiters: 43.1,
    captureMethod: 'device_file_import',
    deviceModel: 'H40',
    externalScanId: 'H40-SCAN-1',
    extendedMetricsJson: {
      softLeanMassKg: 55.2,
      legMuscleLevel: 8,
      upperLower: 0,
      upper: 0,
      lower: 1,
      notes: 'Good hydration level',
    },
    isPinned: true,
    pinnedAt: '2026-11-20 09:20:00',
    pinnedBy: 'doc@nutrishift.clinic',
    verifiedBy: 'doc@nutrishift.clinic',
    createdAt: '2026-11-20 09:16:00',
    updatedAt: '2026-11-20 09:16:00',
    ...overrides,
  };
}

describe('InBodyReportViewModal', () => {
  it('returns null when closed or assessment is null', () => {
    const closedHtml = renderToStaticMarkup(
      <InBodyReportViewModal
        assessment={makeAssessment()}
        isOpen={false}
        onClose={vi.fn()}
        locale="en"
      />
    );
    expect(closedHtml).toBe('');

    const emptyHtml = renderToStaticMarkup(
      <InBodyReportViewModal
        assessment={null}
        isOpen
        onClose={vi.fn()}
        locale="en"
      />
    );
    expect(emptyHtml).toBe('');
  });

  it('renders categorized read-only metrics, symmetry labels, edit link, print trigger, and source doc link', () => {
    const html = renderToStaticMarkup(
      <InBodyReportViewModal
        assessment={makeAssessment()}
        isOpen
        onClose={vi.fn()}
        locale="en"
        patientName="Nourhan Ali"
        patientCode="PAT-42"
        patientAge={31}
        patientGender="Female"
      />
    );

    // Light clinical read-only dialog (no editable inputs)
    expect(html).toContain('data-testid="inbody-view-dialog"');
    expect(html).not.toContain('<input');

    // Categorized metric groups and values
    expect(html).toContain('Basic Body Measurements');
    expect(html).toContain('Skeletal Muscle &amp; Lean Mass');
    expect(html).toContain('Fat Mass &amp; Distribution');
    expect(html).toContain('Symmetry &amp; Segmental Balance');
    expect(html).toContain('78.4');
    expect(html).toContain('55.2');
    expect(html).toContain('Balanced (Normal)');
    expect(html).toContain('Good hydration level');
    expect(html).not.toContain('[object Object]');
    expect(html).not.toContain('H40-SCAN-1');
    expect(html).not.toContain('External Scan ID');
    expect(html).not.toContain('Extended Metrics JSON');

    // Logical LTR/RTL close button placement & start-aligned header
    expect(html).toContain('[&amp;&gt;button]:end-4');
    expect(html).toContain('[&amp;&gt;button]:left-auto');
    expect(html).toContain('text-start');

    // Header & footer actions
    expect(html).toContain('/admin/services/reports/11111111-1111-4111-8111-111111111111/review');
    expect(html).toContain('Edit Report');
    expect(html).toContain('Print Report');
    expect(html).toContain('/api/storage/files/DOC-99?action=view');
  });

  it('omits source document link when documentId is null, renders dash for null H30 metrics, and renders Arabic RTL copy', () => {
    const html = renderToStaticMarkup(
      <InBodyReportViewModal
        assessment={makeAssessment({
          documentId: null,
          deviceModel: 'H30',
          bmi: null,
          smmKg: null,
          extendedMetricsJson: null,
        })}
        isOpen
        onClose={vi.fn()}
        locale="ar"
      />
    );

    expect(html).toContain('dir="rtl"');
    expect(html).toContain('تعديل التقرير');
    expect(html).toContain('طباعة التقرير');
    expect(html).toContain('—');
    expect(html).not.toContain('/api/storage/files/');
  });
});
