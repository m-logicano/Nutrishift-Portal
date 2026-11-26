import React from 'react';
import { describe, it, expect, vi } from 'vitest';
import { renderToString } from 'react-dom/server';
import type { ClinicNutritionPlan } from '@/modules/care/domain/clinic-plans.types';

vi.mock('@/lib/i18n/LocaleContext', () => ({
  useSafeLocale: () => ({ locale: 'ar' }),
}));

vi.mock('@/actions/clinic-plans', () => ({
  deleteClinicPlanAction: vi.fn(),
}));

import { ClinicPlansTable } from '../ClinicPlansTable';

const mockPlans: ClinicNutritionPlan[] = [
  {
    id: 'FILE-100',
    fileName: 'Ahmed_Diet_V1.pdf',
    fileUrl: '/private/files/Ahmed_Diet_V1.pdf',
    patientId: 'PAT-2026-00010',
    patientName: 'أحمد محمود',
    patientPhone: '01012345678',
    category: 'Diet Plan',
    status: 'approved',
    notes: 'Low carb 1500 kcal',
    creation: '2026-11-20 04:00:00',
    uploaderEmail: 'dietitian@nutrishift.com',
  },
];

describe('ClinicPlansTable Component', () => {
  it('renders table rows with patient details, file badge, and creation date', () => {
    const html = renderToString(<ClinicPlansTable plans={mockPlans} />);

    expect(html).toContain('أحمد محمود');
    expect(html).toContain('PAT-2026-00010');
    expect(html).toContain('01012345678');
    expect(html).toContain('Ahmed_Diet_V1.pdf');
    expect(html).toContain('Low carb 1500 kcal');
  });

  it('renders clean empty state when plans array is empty', () => {
    const html = renderToString(<ClinicPlansTable plans={[]} />);

    expect(html).toContain('لا توجد خطط غذائية مرفوعة بعد.');
  });
});
