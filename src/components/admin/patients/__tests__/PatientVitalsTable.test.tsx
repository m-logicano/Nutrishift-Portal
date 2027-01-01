import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import type { VitalSignsDoc } from '@/lib/erpnext/types';
import { mapVitalSignsDoc } from '@/modules/care/domain/vital-signs-mapper';

vi.mock('@/actions/care', () => ({
  recordQuickVitalsAction: vi.fn(),
  updateQuickVitalsAction: vi.fn(),
  deleteQuickVitalsAction: vi.fn(),
}));

vi.mock('@/components/ui/dialog', () => ({
  Dialog: ({ children, open }: { children: React.ReactNode; open: boolean }) =>
    open ? <div role="dialog">{children}</div> : null,
  DialogContent: ({ children, className }: { children: React.ReactNode; className?: string }) => (
    <div className={className}>{children}</div>
  ),
  DialogTitle: ({ children, className }: { children: React.ReactNode; className?: string }) => (
    <h2 className={className}>{children}</h2>
  ),
  DialogDescription: ({ children, className }: { children: React.ReactNode; className?: string }) => (
    <p className={className}>{children}</p>
  ),
}));

vi.mock('@/components/admin/care/PatientVitalSignsDialog', () => ({
  PatientVitalSignsDialog: () => null,
}));

import { PatientVitalsTable } from '../PatientVitalsTable';
import { VitalSignsDetailDialog } from '../VitalSignsDetailDialog';
import { DeleteVitalSignsDialog } from '../DeleteVitalSignsDialog';

const DRAFT_VITALS: VitalSignsDoc = {
  name: 'HLC-VTS-2026-00001',
  patient: 'PAT-2026-00010',
  appointment: null,
  signs_date: '2026-10-15',
  signs_time: '10:30:00',
  weight: 82.5,
  height: 1.65,
  bmi: 30.3,
  upper_waist: 86,
  lower_waist: 94,
  mid_waist: 90,
  waist_to_height_ratio: 0.55,
  bmi_class: 'Obesity Class I',
  bp_systolic: 145,
  bp_diastolic: 92,
  pulse: 78,
  spo2: 93,
  vital_signs_note: '[serviceReportId:SR-42] Patient reported fatigue',
  nutrition_note: '[serviceReportId:SR-42] Patient reported fatigue',
  docstatus: 0,
  owner: 'dr.sara@nutrishift.eg',
  modified: '2026-10-15 10:30:00.000000',
};

const SUBMITTED_VITALS: VitalSignsDoc = {
  name: 'HLC-VTS-2026-00002',
  patient: 'PAT-2026-00010',
  appointment: 'HLC-APP-2026-00002',
  signs_date: '2026-09-01',
  weight: 85,
  height: 1.65,
  bmi: 31.2,
  docstatus: 1,
};

describe('PatientVitalsTable, VitalSignsDetailDialog & DeleteVitalSignsDialog', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('converts height from meters to cm, renders localized waist labels, BP/SpO2 alerts, and InBody badge', () => {
    const html = renderToStaticMarkup(
      <PatientVitalsTable
        vitalSigns={[DRAFT_VITALS]}
        locale="en"
        patientId="PAT-2026-00010"
        patientName="Mona Ali"
        canDelete={true}
      />
    );

    expect(html).toContain('165');
    expect(html).not.toContain('>1.65<');
    expect(html).toContain('InBody Synced');
    expect(html).toContain('Mid:');
    expect(html).toContain('BP: 145/92');
    expect(html).toContain('SpO₂: 93%');
    expect(html).toContain('bg-red-50 text-red-700');
    expect(html).toContain('aria-label="View details"');
    expect(html).toContain('aria-label="Edit vitals"');
    expect(html).toContain('aria-label="Delete vitals"');
  });

  it('hides Delete button when canDelete is false', () => {
    const html = renderToStaticMarkup(
      <PatientVitalsTable
        vitalSigns={[DRAFT_VITALS]}
        locale="en"
        patientId="PAT-2026-00010"
        patientName="Mona Ali"
        canDelete={false}
      />
    );

    expect(html).toContain('aria-label="View details"');
    expect(html).toContain('aria-label="Edit vitals"');
    expect(html).not.toContain('aria-label="Delete vitals"');
  });

  it('renders Submitted badge and disables Edit & Delete buttons for docstatus !== 0 records', () => {
    const html = renderToStaticMarkup(
      <PatientVitalsTable
        vitalSigns={[SUBMITTED_VITALS]}
        locale="en"
        patientId="PAT-2026-00010"
        patientName="Mona Ali"
        canDelete={true}
      />
    );

    expect(html).toContain('Submitted');
    expect(html).toMatch(/disabled=""[^>]*aria-label="Edit vitals"|aria-label="Edit vitals"[^>]*disabled=""/);
    expect(html).toMatch(/disabled=""[^>]*aria-label="Delete vitals"|aria-label="Delete vitals"[^>]*disabled=""/);
  });

  it('renders full Arabic VitalSignsDetailDialog with InBody sync notice, notes, WHtR, and draft actions', () => {
    const mapped = mapVitalSignsDoc({ ...DRAFT_VITALS, patient_name: 'منى علي' });
    const html = renderToStaticMarkup(
      <VitalSignsDetailDialog
        record={mapped}
        isOpen={true}
        locale="ar"
        canDelete={true}
        onClose={vi.fn()}
        onEdit={vi.fn()}
        onDelete={vi.fn()}
      />
    );

    expect(html).toContain('تفاصيل القياس الحيوي');
    expect(html).toContain('HLC-VTS-2026-00001');
    expect(html).toContain('Patient reported fatigue');
    expect(html).not.toContain('[serviceReportId:SR-42]');
    expect(html).toContain('تمت مزامنة هذا القياس من تقرير InBody');
    expect(html).toContain('0.55');
    expect(html).toContain('dr.sara@nutrishift.eg');
    expect(html).toContain('تعديل');
    expect(html).toContain('حذف');
  });

  it('hides Edit and Delete buttons inside VitalSignsDetailDialog for submitted records', () => {
    const mapped = mapVitalSignsDoc({ ...SUBMITTED_VITALS, patient_name: 'منى علي' });
    const html = renderToStaticMarkup(
      <VitalSignsDetailDialog
        record={mapped}
        isOpen={true}
        locale="en"
        canDelete={true}
        onClose={vi.fn()}
        onEdit={vi.fn()}
        onDelete={vi.fn()}
      />
    );

    expect(html).toContain('Submitted');
    expect(html).toContain('cannot be edited or deleted');
    expect(html).not.toContain('>Edit<');
    expect(html).not.toContain('>Delete<');
  });

  it('renders DeleteVitalSignsDialog with record metadata and InBody warning banner', () => {
    const mapped = mapVitalSignsDoc({ ...DRAFT_VITALS, patient_name: 'Mona Ali' });
    const html = renderToStaticMarkup(
      <DeleteVitalSignsDialog
        record={mapped}
        isOpen={true}
        locale="en"
        onClose={vi.fn()}
        onDeleted={vi.fn()}
      />
    );

    expect(html).toContain('Delete Vital Signs Record');
    expect(html).toContain('HLC-VTS-2026-00001');
    expect(html).toContain('82.5 kg');
    expect(html).toContain('will not delete the original InBody report');
    expect(html).toContain('Delete Permanently');
  });
});
