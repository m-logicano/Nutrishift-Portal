import { describe, it, expect } from 'vitest';
import React from 'react';
import { renderToString } from 'react-dom/server';
import { PatientPinnedFoodRecallCard } from '../PatientPinnedFoodRecallCard';
import type { PinnedFoodRecallSnapshot } from '@/modules/assessments/domain/food-recall.types';

describe('PatientPinnedFoodRecallCard', () => {
  const mockPinnedSnapshot: PinnedFoodRecallSnapshot = {
    assessmentId: 'b7c86862-2432-40f4-a4f6-80f4f98114f3',
    recallScope: '72-h',
    dateRange: '2026-11-15 - 2026-11-17',
    recordedDays: 3,
    avgCaloriesKcal: 1850,
    avgProteinG: 95,
    avgCarbsG: 220,
    avgFatG: 65,
    avgFiberG: 22,
    macroSplitPct: {
      proteinPct: 20,
      carbsPct: 50,
      fatPct: 30,
    },
    topDefects: [
      'انخفاض نسبة البروتين مقارنة بالاحتياج',
      'إفراط في السكريات المضافة ليلاً',
      'عجز في استهلاك الألياف اليومية',
    ],
    overallGrade: 'needs_improvement',
    pinnedBy: 'dietitian@nutrishift.app',
    pinnedAt: '2026-11-18T10:00:00Z',
  };

  it('renders empty state when no recall is pinned', () => {
    const html = renderToString(
      <PatientPinnedFoodRecallCard
        patientId="PAT-001"
        pinnedSnapshot={null}
        locale="ar"
      />
    );

    expect(html).toContain('لا يوجد استدعاء وجبات مثبت حالياً');
    expect(html).toContain('الانتقال إلى سجل التقييمات');
  });

  it('renders empty state in English when locale is en', () => {
    const html = renderToString(
      <PatientPinnedFoodRecallCard
        patientId="PAT-001"
        pinnedSnapshot={null}
        locale="en"
      />
    );

    expect(html).toContain('No Pinned Food Recall');
  });

  it('renders pinned food recall details and macros correctly', () => {
    const html = renderToString(
      <PatientPinnedFoodRecallCard
        patientId="PAT-001"
        pinnedSnapshot={mockPinnedSnapshot}
        locale="ar"
      />
    );

    expect(html).toContain('1850');
    expect(html).toContain('95');
    expect(html).toContain('220');
    expect(html).toContain('65');
    expect(html).toContain('22');
    expect(html).toContain('2026-11-15 - 2026-11-17');
    expect(html).toContain('انخفاض نسبة البروتين مقارنة بالاحتياج');
    expect(html).toContain('إفراط في السكريات المضافة ليلاً');
    expect(html).toContain('عجز في استهلاك الألياف اليومية');
  });
});
