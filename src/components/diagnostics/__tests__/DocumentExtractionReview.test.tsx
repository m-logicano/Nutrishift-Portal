import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it, vi } from 'vitest';
import type { ServiceReportRecord } from '@/modules/service-reports/domain/service-report.types';
import type { ServiceReportFieldDef } from '@/modules/service-reports/domain/service-report-template.types';
import {
  DocumentExtractionReview,
  buildInitialFieldValues,
  getRetryableSyncTargets,
  parseSubmittedFieldValues,
} from '../DocumentExtractionReview';

vi.mock('next/link', () => ({
  default: ({ href, children }: { href: string; children: React.ReactNode }) => (
    <a href={href}>{children}</a>
  ),
}));

const sampleFields: ServiceReportFieldDef[] = [
  {
    key: 'weightKg',
    labelEn: 'Weight',
    labelAr: 'الوزن',
    dataType: 'decimal',
    unit: 'kg',
    required: true,
    aiExtractable: true,
  },
  {
    key: 'visceralFatLevel',
    labelEn: 'Visceral Fat Level',
    labelAr: 'الدهون الحشوية',
    dataType: 'integer',
    required: false,
    aiExtractable: true,
  },
];

const sampleReport: ServiceReportRecord = {
  id: '33333333-3333-4333-8333-333333333333',
  patientId: 'PAT-10',
  serviceCode: 'SRV-CUSTOM-TEST',
  templateId: 'tpl-custom-test',
  billingSource: 'direct_clinical',
  invoiceId: null,
  entitlementId: null,
  appointmentId: null,
  documentId: 'DOC-1',
  captureMethod: 'app_ai_ocr',
  status: 'extraction_failed',
  version: 2,
  extractedData: {
    weightKg: { value: 82.5, confidence: 'high', sourceSnippet: '82.5 kg' },
    visceralFatLevel: { value: 9, confidence: 'low', sourceSnippet: '9' },
  },
  verifiedData: { weightKg: 83.0 },
  verificationAudit: null,
  syncStatus: {
    inbody_assessments: { targetId: 'inbody_assessments', status: 'synced', retryCount: 0 },
    erpnext_vital_signs: {
      targetId: 'erpnext_vital_signs',
      status: 'failed',
      error: 'Timeout syncing ERPNext',
      retryCount: 1,
    },
  },
  extractionError: {
    category: 'infrastructure',
    code: 'QUOTA_EXCEEDED',
    message: '429 Resource Exhausted',
    retryable: true,
    occurredAt: '2026-11-11 20:00:00',
  },
  createdBy: 'nurse@clinic.com',
  createdAt: '2026-11-11 20:00:00',
  updatedAt: '2026-11-11 20:00:00',
};

describe('DocumentExtractionReview component & helpers', () => {
  it('renders conflict banner, extraction_failed recovery alert, AI suggestions, and failed-only sync retry button', () => {
    const html = renderToStaticMarkup(
      <DocumentExtractionReview
        report={sampleReport}
        templateMeta={{
          templateId: 'tpl-custom-test',
          nameAr: 'قالب تجريبي',
          nameEn: 'Custom Test Panel',
        }}
        fields={sampleFields}
        documentProxyUrl="/api/storage/files/DOC-1?action=view"
        locale="en"
        initialConflictMessage="Stale version 2 conflict"
        onVerifyAndSync={vi.fn()}
        onAmend={vi.fn()}
        onRetrySyncTarget={vi.fn()}
        onReplaceDocument={vi.fn()}
      />
    );

    expect(html).toContain('data-testid="extraction-failed-banner"');
    expect(html).toContain('QUOTA_EXCEEDED');
    expect(html).toContain('data-testid="review-error-banner"');
    expect(html).toContain('Stale version 2 conflict');
    expect(html).toContain('AI Suggested:');
    expect(html).toContain('Low Confidence');
    expect(html).toContain('data-testid="retry-sync-erpnext_vital_signs"');
    expect(html).not.toContain('data-testid="retry-sync-inbody_assessments"');
  });

  it('maps initial field values preferring verified edits over AI suggestions and parses typed numbers', () => {
    const initial = buildInitialFieldValues(sampleFields, sampleReport);
    expect(initial.weightKg).toBe('83');
    expect(initial.visceralFatLevel).toBe('9');

    const parsed = parseSubmittedFieldValues(sampleFields, {
      weightKg: '84.4',
      visceralFatLevel: '10.2',
    });
    expect(parsed.weightKg).toBe(84.4);
    expect(parsed.visceralFatLevel).toBe(10);

    const retryable = getRetryableSyncTargets(sampleReport.syncStatus);
    expect(retryable).toHaveLength(1);
    expect(retryable[0].targetId).toBe('erpnext_vital_signs');
  });

  it('renders 3 clinical review tabs, patient details, and print report action button', () => {
    const html = renderToStaticMarkup(
      <DocumentExtractionReview
        report={sampleReport}
        templateMeta={{
          templateId: 'tpl-custom-test',
          nameAr: 'قالب تجريبي',
          nameEn: 'Custom Test Panel',
        }}
        fields={sampleFields}
        documentProxyUrl="/api/storage/files/DOC-1?action=view"
        locale="ar"
        patientName="أحمد محمد"
        patientCode="PAT-2026-00008"
        onVerifyAndSync={vi.fn()}
        onAmend={vi.fn()}
        onRetrySyncTarget={vi.fn()}
        onReplaceDocument={vi.fn()}
      />
    );

    expect(html).toContain('مقارنة بالتقرير الأصلي');
    expect(html).toContain('المؤشرات الأساسية');
    expect(html).toContain('كافة القياسات التفصيلية');
    expect(html).toContain('طباعة التقرير');
    expect(html).toContain('أحمد محمد');
    expect(html).toContain('PAT-2026-00008');
  });

  it('places categorized fields on physical right and document preview on physical left in both RTL and LTR', () => {
    const arHtml = renderToStaticMarkup(
      <DocumentExtractionReview
        report={sampleReport}
        templateMeta={{
          templateId: 'tpl-custom-test',
          nameAr: 'قالب تجريبي',
          nameEn: 'Custom Test Panel',
        }}
        fields={sampleFields}
        documentProxyUrl="/api/storage/files/DOC-1?action=view"
        locale="ar"
        onVerifyAndSync={vi.fn()}
        onAmend={vi.fn()}
        onRetrySyncTarget={vi.fn()}
        onReplaceDocument={vi.fn()}
      />
    );

    expect(arHtml).toMatch(/lg:col-span-5[^"]*lg:order-2[^>]*data-testid="review-document-preview-card"|data-testid="review-document-preview-card"[^>]*lg:col-span-5[^"]*lg:order-2/);
    expect(arHtml).toMatch(/data-testid="review-categorized-fields-column"[^>]*lg:col-span-7[^"]*lg:order-1/);

    const enHtml = renderToStaticMarkup(
      <DocumentExtractionReview
        report={sampleReport}
        templateMeta={{
          templateId: 'tpl-custom-test',
          nameAr: 'قالب تجريبي',
          nameEn: 'Custom Test Panel',
        }}
        fields={sampleFields}
        documentProxyUrl="/api/storage/files/DOC-1?action=view"
        locale="en"
        onVerifyAndSync={vi.fn()}
        onAmend={vi.fn()}
        onRetrySyncTarget={vi.fn()}
        onReplaceDocument={vi.fn()}
      />
    );

    expect(enHtml).toMatch(/lg:col-span-5[^"]*lg:order-1[^>]*data-testid="review-document-preview-card"|data-testid="review-document-preview-card"[^>]*lg:col-span-5[^"]*lg:order-1/);
    expect(enHtml).toMatch(/data-testid="review-categorized-fields-column"[^>]*lg:col-span-7[^"]*lg:order-2/);
  });
});
