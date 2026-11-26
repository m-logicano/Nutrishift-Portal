import React from 'react';
import { describe, it, expect, vi } from 'vitest';
import { renderToString } from 'react-dom/server';
import type { ClinicNutritionPlan } from '@/modules/care/domain/clinic-plans.types';
import type { CareTaskItem } from '@/modules/online-care/contracts/online-care.contract';

vi.mock('@/lib/i18n/LocaleContext', () => ({
  useSafeLocale: () => ({
    locale: 'ar',
    t: { reception: { patientSearchLabel: 'المريض' } },
  }),
}));

vi.mock('@/actions/clinic-plans', () => ({
  uploadClinicPlanAction: vi.fn(),
  deleteClinicPlanAction: vi.fn(),
}));

vi.mock('@/components/admin/PatientSearchCombobox', () => ({
  PatientSearchCombobox: () => <div data-testid="patient-combobox">PatientSearchCombobox</div>,
}));

vi.mock('@/components/storage/FileDropzone', () => ({
  FileDropzone: () => <div data-testid="file-dropzone">FileDropzone</div>,
}));

vi.mock('@/components/ui/dialog', () => ({
  Dialog: ({ children, open }: { children: React.ReactNode; open: boolean }) => (open ? <div data-testid="dialog">{children}</div> : null),
  DialogContent: ({ children, className }: { children: React.ReactNode; className?: string }) => <div className={className}>{children}</div>,
  DialogHeader: ({ children, className }: { children: React.ReactNode; className?: string }) => <div className={className}>{children}</div>,
  DialogTitle: ({ children, className }: { children: React.ReactNode; className?: string }) => <h2 className={className}>{children}</h2>,
  DialogDescription: ({ children, className }: { children: React.ReactNode; className?: string }) => <p className={className}>{children}</p>,
}));

import { ClinicPlansView } from '../ClinicPlansView';

const mockPlans: ClinicNutritionPlan[] = [
  {
    id: 'FILE-001',
    fileName: 'Ahmed_Plan_1500kcal.pdf',
    fileUrl: '/private/files/Ahmed_Plan_1500kcal.pdf',
    patientId: 'PAT-2026-00010',
    patientName: 'أحمد محمود',
    patientPhone: '01012345678',
    category: 'Diet Plan',
    status: 'approved',
    notes: 'Low sodium',
    creation: '2026-11-20 05:00:00',
  },
];

const mockDueTasks: CareTaskItem[] = [
  {
    taskId: 'TASK-1',
    patientId: 'PAT-2026-00020',
    patientName: 'سارة خالد',
    patientPhone: '01223344556',
    tier: 'comprehensive',
    taskType: 'meal_plan_due',
    dueDate: '2026-11-20',
    priority: 'urgent',
    status: 'pending',
  },
];

describe('ClinicPlansView Component', () => {
  it('renders header, upload action button, and tab buttons with count badges', () => {
    const html = renderToString(
      <ClinicPlansView
        initialPlans={mockPlans}
        initialDueTasks={mockDueTasks}
      />
    );

    // Header & Upload Button
    expect(html).toContain('الخطط الغذائية لمرضى العيادات');
    expect(html).toContain('رفع وتعيين خطة غذائية');

    // Tabs
    expect(html).toContain('سجل الخطط الغذائية');
    expect(html).toContain('الخطط المستحقة للتسليم');

    // Default ledger renders plans table
    expect(html).toContain('Ahmed_Plan_1500kcal.pdf');
    expect(html).toContain('أحمد محمود');
  });
});
