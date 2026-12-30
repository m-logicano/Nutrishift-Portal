import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, it, expect, vi } from 'vitest';

vi.mock('@/components/ui/dialog', () => ({
  Dialog: ({ open, children }: { open: boolean; children: React.ReactNode }) =>
    open ? <div data-testid="dialog-root">{children}</div> : null,
  DialogContent: ({ children, className }: { children: React.ReactNode; className?: string }) => (
    <div className={className}>{children}</div>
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

import { PatientInBodyCaptureModal } from '../PatientInBodyCaptureModal';
import { PatientInBodyCandidateGrid } from '../PatientInBodyCandidateGrid';
import { PatientInBodyReviewSlider } from '../PatientInBodyReviewSlider';
import { BilingualFieldLabel } from '../BilingualFieldLabel';
import type { CandidateScan } from '@/modules/service-reports/domain/body-composition-device.types';
import type { BatchImportScanItem } from '@/actions/inbody-capture';

describe('PatientInBodyCaptureModal & Child Components', () => {
  const sampleCandidates: CandidateScan[] = [
    {
      externalScanId: 'H40-20261121012314',
      rawTimestamp: '20261121012314',
      assessedAt: '2026-11-21 01:23:14',
      deviceModel: 'H40',
      metrics: {
        weightKg: 98.0,
        smmKg: 38.0,
        bmi: 32.2,
        pbf: 31.8,
      },
      extendedMetrics: {
        softLeanMassKg: 63.1,
        legMuscleLevel: 7,
      },
      duplicateStatus: 'already_imported_same_patient',
      assignedPatientId: 'PAT-1001',
    },
    {
      externalScanId: 'H40-20261121013500',
      rawTimestamp: '20261121013500',
      assessedAt: '2026-11-21 01:35:00',
      deviceModel: 'H40',
      metrics: {
        weightKg: 75.4,
        smmKg: 32.1,
        bmi: 24.5,
        pbf: 27.8,
      },
      duplicateStatus: 'available',
      assignedPatientId: null,
    },
  ];

  describe('PatientInBodyCandidateGrid', () => {
    it('renders candidates and disables checkboxes for duplicate scans (Option A)', () => {
      const html = renderToStaticMarkup(
        <PatientInBodyCandidateGrid
          candidates={sampleCandidates}
          selectedScanIds={new Set(['H40-20261121013500'])}
          onToggleSelect={vi.fn()}
          onSelectFilter={vi.fn()}
          locale="en"
        />
      );

      // Verify device model and timestamps render
      expect(html).toContain('H40-20261121012314');
      expect(html).toContain('H40-20261121013500');
      expect(html).toContain('98 kg');
      expect(html).toContain('75.4 kg');

      // Verify Option A duplicate badge
      expect(html).toContain('Already Imported');
      expect(html).toContain('New');

      // Verify disabled attribute on duplicate row
      expect(html).toContain('disabled');
    });
  });

  describe('BilingualFieldLabel & HoverCard', () => {
    it('renders label and accessible info button for clinical interpretations', () => {
      const html = renderToStaticMarkup(
        <BilingualFieldLabel
          primary="الوزن الكلي"
          secondary="Total Weight"
          required
          info={{
            title: 'الوزن الكلي',
            unit: 'كجم',
            normalRange: 'يتحدد وفقاً للطول والعمر ومؤشر كتلة الجسم',
            clinicalSignificance: 'إجمالي وزن أنسجة الجسم شاملاً العضلات والدهون والماء والعظام.',
          }}
        />
      );

      expect(html).toContain('الوزن الكلي');
      expect(html).toContain('Total Weight');
      expect(html).toContain('Clinical interpretation for الوزن الكلي');
    });
  });

  describe('PatientInBodyReviewSlider', () => {
    const sampleReviewItems: BatchImportScanItem[] = [
      {
        externalScanId: 'H40-20261121013500',
        assessedAt: '2026-11-21 01:35:00',
        deviceModel: 'H40',
        metrics: {
          weightKg: 75.4,
          heightCm: 175,
          smmKg: 32.1,
          bmi: 24.5,
          pbf: 27.8,
          visceralFatLevel: 6,
          bmrKcal: 1540,
        },
        extendedMetrics: {
          softLeanMassKg: 51.0,
          legMuscleLevel: 8,
        },
        notes: null,
      },
    ];

    it('renders scan tab and editable fields with interpretation group borders', () => {
      const html = renderToStaticMarkup(
        <PatientInBodyReviewSlider
          scans={sampleReviewItems}
          activeIndex={0}
          onSelectIndex={vi.fn()}
          onUpdateScan={vi.fn()}
          onRemoveScan={vi.fn()}
          locale="en"
        />
      );

      expect(html).toContain('H40-20261121013500');
      expect(html).toContain('75.4');
      expect(html).toContain('175');
      expect(html).toContain('Segmental Analysis');
      expect(html).toContain('Soft Lean Mass');

      // Verify harmonious border colors matching interpretation groups
      expect(html).toContain('border-sky-300');
      expect(html).toContain('border-emerald-300');
      expect(html).toContain('border-amber-300');
      expect(html).toContain('border-purple-300');
      expect(html).toContain('border-teal-300');

      // Verify Computed badge renders for auto-derived smmPercent (42.6) and bfmKg (21)
      expect(html).toContain('42.6');
      expect(html).toContain('21');
      expect(html).toContain('Computed');
    });

    it('renders Computed badge on derived PBF when BFM is provided without PBF', () => {
      const fatMassOnlyScan: BatchImportScanItem = {
        externalScanId: 'H40-20261210110000',
        assessedAt: '2026-12-10 11:00:00',
        deviceModel: 'H40',
        metrics: {
          weightKg: 80,
          bfmKg: 20,
        },
        extendedMetrics: null,
        notes: null,
      };
      const html = renderToStaticMarkup(
        <PatientInBodyReviewSlider
          scans={[fatMassOnlyScan]}
          activeIndex={0}
          onSelectIndex={vi.fn()}
          onUpdateScan={vi.fn()}
          onRemoveScan={vi.fn()}
          locale="ar"
        />
      );
      expect(html).toContain('25');
      expect(html).toContain('محسوب');
    });
  });

  describe('PatientInBodyCaptureModal', () => {
    it('renders modal dialog in open state with tabs, dropzone, and optional appointmentId', () => {
      const html = renderToStaticMarkup(
        <PatientInBodyCaptureModal
          patientId="PAT-1001"
          appointmentId="HLC-APP-2026-00104"
          isOpen={true}
          onClose={vi.fn()}
          locale="en"
        />
      );

      expect(html).toContain('InBody Assessment &amp; File Import');
      expect(html).toContain('Collective CSV Import');
      expect(html).toContain('Manual Entry');
      expect(html).toContain('Upload InBody Daily Collective CSV');
    });

    it('supports Omron BF511 review scans without H40-only segmental sections', () => {
      const omronScan: BatchImportScanItem = {
        externalScanId: 'OMRON_BF511-20261210100000',
        assessedAt: '2026-12-10 10:00:00',
        deviceModel: 'OMRON_BF511',
        metrics: {
          weightKg: 80,
          heightCm: 175,
          smmKg: 28,
          bmi: 26.1,
          pbf: 25,
          visceralFatLevel: 8,
          bmrKcal: 1650,
        },
        extendedMetrics: {
          smmPercent: 35,
        },
        notes: null,
      };
      const html = renderToStaticMarkup(
        <PatientInBodyReviewSlider
          scans={[omronScan]}
          activeIndex={0}
          onSelectIndex={vi.fn()}
          onUpdateScan={vi.fn()}
          onRemoveScan={vi.fn()}
          locale="en"
        />
      );
      expect(html).toContain('OMRON_BF511');
      expect(html).toContain('35');
      expect(html).not.toContain('Segmental Analysis');
      expect(html).not.toContain('درجة InBody');
    });
  });
});
