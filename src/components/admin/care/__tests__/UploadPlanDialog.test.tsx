import React from 'react';
import { describe, it, expect, vi } from 'vitest';
import { renderToString } from 'react-dom/server';

vi.mock('@/components/ui/dialog', () => ({
  Dialog: ({ children, open }: { children: React.ReactNode; open: boolean }) => (open ? <div data-testid="dialog">{children}</div> : null),
  DialogContent: ({ children, className }: { children: React.ReactNode; className?: string }) => <div className={className}>{children}</div>,
  DialogHeader: ({ children, className }: { children: React.ReactNode; className?: string }) => <div className={className}>{children}</div>,
  DialogTitle: ({ children, className }: { children: React.ReactNode; className?: string }) => <h2 className={className}>{children}</h2>,
  DialogDescription: ({ children, className }: { children: React.ReactNode; className?: string }) => <p className={className}>{children}</p>,
}));

vi.mock('@/components/admin/PatientSearchCombobox', () => ({
  PatientSearchCombobox: () => <div data-testid="patient-combobox">PatientSearchCombobox</div>,
}));

vi.mock('@/components/storage/FileDropzone', () => ({
  FileDropzone: () => <div data-testid="file-dropzone">FileDropzone</div>,
}));

vi.mock('@/lib/i18n/LocaleContext', () => ({
  useSafeLocale: () => ({
    locale: 'ar',
    t: { reception: { patientSearchLabel: 'المريض' } },
  }),
}));

vi.mock('@/actions/clinic-plans', () => ({
  uploadClinicPlanAction: vi.fn(),
}));

import { UploadPlanDialog } from '../UploadPlanDialog';

describe('UploadPlanDialog Component', () => {
  it('renders modal with locked patient information when defaultPatient is supplied', () => {
    const html = renderToString(
      <UploadPlanDialog
        open={true}
        onOpenChange={() => {}}
        defaultPatient={{
          patientId: 'PAT-2026-00042',
          patientName: 'عمر شريف',
          patientPhone: '01012345678',
        }}
        taskId="TASK-123"
      />
    );

    expect(html).toContain('رفع وتعيين خطة غذائية جديدة');
    expect(html).toContain('عمر شريف');
    expect(html).toContain('PAT-2026-00042');
    expect(html).toContain('تم تحديد المريض تلقائياً من مهمة التسليم المستحقة');
    expect(html).toContain('تأكيد الرفع والتعيين');
  });

  it('renders open dialog without locked banner when defaultPatient is null', () => {
    const html = renderToString(
      <UploadPlanDialog
        open={true}
        onOpenChange={() => {}}
        defaultPatient={null}
      />
    );

    expect(html).toContain('رفع وتعيين خطة غذائية جديدة');
    expect(html).not.toContain('تم تحديد المريض تلقائياً من مهمة التسليم المستحقة');
    expect(html).toContain('data-testid="patient-combobox"');
  });
});
