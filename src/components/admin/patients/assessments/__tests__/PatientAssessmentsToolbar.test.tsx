import React from 'react';
import { describe, expect, it, vi } from 'vitest';
import { renderToString } from 'react-dom/server';
import { PatientAssessmentsToolbar } from '../PatientAssessmentsToolbar';
import type { AssessmentFiltersState } from '../assessment-view-helpers';

describe('PatientAssessmentsToolbar', () => {
  const defaultFilters: AssessmentFiltersState = {
    searchQuery: '',
    assessmentType: 'all',
    status: 'all',
    dateRange: 'all',
    onlyWithAlerts: false,
  };

  it('renders search input, 3-mode tab switcher, and filter options in Arabic', () => {
    const html = renderToString(
      <PatientAssessmentsToolbar
        activeViewMode="cards"
        onViewModeChange={vi.fn()}
        filters={defaultFilters}
        onFiltersChange={vi.fn()}
        onResetFilters={vi.fn()}
        totalCount={5}
        filteredCount={5}
        locale="ar"
      />
    );

    // Verify view mode tabs
    expect(html).toContain('بطاقات المؤشرات الحيوية');
    expect(html).toContain('جدول البيانات الطبي (EMR)');
    expect(html).toContain('مسار الرحلة والتحول');

    // Verify filter dropdown options
    expect(html).toContain('كافة أنواع التقييم');
    expect(html).toContain('كافة الفترات');
    expect(html).toContain('التنبيهات والمخاطر فقط');
  });

  it('renders search input and options in English when locale is en', () => {
    const html = renderToString(
      <PatientAssessmentsToolbar
        activeViewMode="ledger"
        onViewModeChange={vi.fn()}
        filters={defaultFilters}
        onFiltersChange={vi.fn()}
        onResetFilters={vi.fn()}
        totalCount={3}
        filteredCount={3}
        locale="en"
      />
    );

    expect(html).toContain('Clinical Indicator Cards');
    expect(html).toContain('EMR Data Matrix');
    expect(html).toContain('Health Journey Timeline');
    expect(html).toContain('Alerts &amp; Risks Only');
  });
});
