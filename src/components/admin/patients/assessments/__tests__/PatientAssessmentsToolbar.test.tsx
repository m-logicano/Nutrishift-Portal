import React from 'react';
import { describe, expect, it, vi } from 'vitest';
import { renderToString } from 'react-dom/server';
import { PatientAssessmentsToolbar } from '../PatientAssessmentsToolbar';
import type {
  AssessmentFiltersState,
  LinkedAppointmentSummary,
  RegisteredFilterFormOption,
} from '../assessment-view-helpers';

describe('PatientAssessmentsToolbar', () => {
  const defaultFilters: AssessmentFiltersState = {
    searchQuery: '',
    selectedFormIds: [],
    status: 'all',
    datePreset: 'all',
    dateFrom: '',
    dateTo: '',
    onlyWithAlerts: false,
    onlyLastAppointment: false,
  };

  const registeredForms: readonly RegisteredFilterFormOption[] = [
    {
      formId: 'evu5SnvQzaus',
      title: 'تقييم حالة التغذية الأساسي',
      isExternal: true,
      sortOrder: 10,
    },
    {
      formId: 'nutrishift-food-recall-72h',
      title: 'جدول لذكر الاكل في 3 ايام ماضية',
      isExternal: true,
      sortOrder: 20,
    },
    {
      formId: 'aevNFNY2Gcus',
      title: 'استمارة الأعراض والشكاوى الرئيسية (3 أعراض)',
      isExternal: true,
      sortOrder: 30,
    },
  ];

  const lastAppointment: LinkedAppointmentSummary = {
    id: 'HLC-APP-2026-00044',
    date: '2026-12-01',
    time: '19:30:00',
    appointmentType: 'متابعة أونلاين',
    practitionerName: 'د. نيرة طارق',
    status: 'Scheduled',
  };

  it('renders vertical timeline first, registered form checkboxes, ready date presets, and last appointment option in Arabic', () => {
    const html = renderToString(
      <PatientAssessmentsToolbar
        activeViewMode="timeline"
        onViewModeChange={vi.fn()}
        filters={defaultFilters}
        onFiltersChange={vi.fn()}
        onResetFilters={vi.fn()}
        formOptions={registeredForms}
        formCounts={{
          evu5SnvQzaus: 2,
          'nutrishift-food-recall-72h': 2,
          aevNFNY2Gcus: 2,
        }}
        lastAppointment={lastAppointment}
        totalCount={6}
        filteredCount={6}
        locale="ar"
      />
    );

    // Timeline tab appears before Cards and Ledger
    const timelineIdx = html.indexOf('مسار الرحلة والتحول');
    const cardsIdx = html.indexOf('بطاقات المؤشرات الحيوية');
    const ledgerIdx = html.indexOf('جدول البيانات الطبي (EMR)');
    expect(timelineIdx).toBeGreaterThan(-1);
    expect(cardsIdx).toBeGreaterThan(timelineIdx);
    expect(ledgerIdx).toBeGreaterThan(cardsIdx);

    // Registered form checkboxes
    expect(html).toContain('type="checkbox"');
    expect(html).toContain('تقييم حالة التغذية الأساسي');
    expect(html).toContain('جدول لذكر الاكل في 3 ايام ماضية');
    expect(html).toContain('استمارة الأعراض والشكاوى الرئيسية (3 أعراض)');

    // Last appointment toggle + ready date presets
    expect(html).toContain('المرتبطة بآخر موعد');
    expect(html).toContain('HLC-APP-2026-00044');
    expect(html).toContain('01/12/2026');
    expect(html).toContain('اليوم');
    expect(html).toContain('أمس');
    expect(html).toContain('آخر 7 أيام');
    expect(html).toContain('هذا الشهر');
    expect(html).toContain('فترة مخصصة');
    expect(html).toContain('التنبيهات والمخاطر فقط');
  });

  it('renders English options, inverted date-range alert, and disabled last-appointment notice on error', () => {
    const html = renderToString(
      <PatientAssessmentsToolbar
        activeViewMode="ledger"
        onViewModeChange={vi.fn()}
        filters={{
          ...defaultFilters,
          selectedFormIds: ['evu5SnvQzaus'],
          datePreset: 'custom',
          dateFrom: '2026-12-10',
          dateTo: '2026-12-01',
        }}
        onFiltersChange={vi.fn()}
        onResetFilters={vi.fn()}
        formOptions={registeredForms}
        formCounts={{ evu5SnvQzaus: 1 }}
        lastAppointment={null}
        appointmentsError="ERPNext connection failed"
        totalCount={3}
        filteredCount={0}
        locale="en"
      />
    );

    expect(html).toContain('Health Journey Timeline');
    expect(html).toContain('Clinical Indicator Cards');
    expect(html).toContain('EMR Data Matrix');
    expect(html).toContain('Related to Last Appointment');
    expect(html).toContain('Appointments unavailable');
    expect(html).toContain('Invalid date range: start date is after end date.');
    expect(html).toContain('Alerts &amp; Risks Only');
  });
});
