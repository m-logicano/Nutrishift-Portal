import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { PATIENT_SEARCH_CONFIG } from '@/config/patient-search';
import { DICTIONARIES } from '@/lib/i18n/dictionaries';

vi.mock('server-only', () => ({}));
vi.mock('@/lib/i18n/LocaleContext', () => ({
  useSafeLocale: () => ({
    t: DICTIONARIES.ar,
    locale: 'ar',
  }),
}));

vi.mock('@/actions/admin', () => ({
  searchPatientsAction: vi.fn().mockResolvedValue({
    success: true,
    patients: [
      { name: 'PAT-001', patient_name: 'Patient 1', mobile: '01000000001' },
      { name: 'PAT-002', patient_name: 'Patient 2', mobile: '01000000002' },
    ],
  }),
  getRecentPatientsAction: vi.fn().mockResolvedValue({
    success: true,
    patients: [
      { name: 'PAT-001', patient_name: 'Patient 1', mobile: '01000000001' },
      { name: 'PAT-002', patient_name: 'Patient 2', mobile: '01000000002' },
      { name: 'PAT-003', patient_name: 'Patient 3', mobile: '01000000003' },
      { name: 'PAT-004', patient_name: 'Patient 4', mobile: '01000000004' },
      { name: 'PAT-005', patient_name: 'Patient 5', mobile: '01000000005' },
    ],
  }),
}));

vi.mock('../QuickPatientCreateDialog', () => ({
  QuickPatientCreateDialog: () => null,
}));

import { PatientSearchCombobox } from '../PatientSearchCombobox';

describe('PatientSearchCombobox — Down Arrow & Load More 5 Names', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('PATIENT_SEARCH_CONFIG defines 5-increment pagination constants', () => {
    expect(PATIENT_SEARCH_CONFIG.defaultRecentLimit).toBe(5);
    expect(PATIENT_SEARCH_CONFIG.pageSizeIncrement).toBe(5);
    expect(PATIENT_SEARCH_CONFIG.defaultSearchLimit).toBe(10);
    expect(PATIENT_SEARCH_CONFIG.maxLimit).toBe(100);
    expect(PATIENT_SEARCH_CONFIG.debounceMs).toBe(250);
  });

  it('dictionaries contain loadMorePatients keys across Arabic, Egyptian, and English', () => {
    expect(DICTIONARIES.ar.reception.loadMorePatients).toBe('تحميل 5 مرضى إضافيين');
    expect(DICTIONARIES.sa.reception.loadMorePatients).toBe('تحميل 5 مرضى إضافيين');
    expect(DICTIONARIES.eg.reception.loadMorePatients).toBe('تحميل 5 مرضى كمان');
    expect(DICTIONARIES.en.reception.loadMorePatients).toBe('Load 5 more patients');

    expect(DICTIONARIES.ar.reception.loadingMorePatients).toBe('جاري تحميل المزيد...');
    expect(DICTIONARIES.eg.reception.loadingMorePatients).toBe('بيحمّل الباقي...');
    expect(DICTIONARIES.en.reception.loadingMorePatients).toBe('Loading more...');

    expect(DICTIONARIES.ar.reception.allPatientsLoaded).toBe('تم تحميل جميع المرضى');
    expect(DICTIONARIES.eg.reception.allPatientsLoaded).toBe('تم تحميل كل المرضى');
    expect(DICTIONARIES.en.reception.allPatientsLoaded).toBe('All patients loaded');
  });

  it('renders input with down arrow button and combobox attributes', () => {
    const onSelect = vi.fn();
    const html = renderToStaticMarkup(
      <PatientSearchCombobox
        selectedPatient={null}
        onSelect={onSelect}
      />
    );

    // Should render search combobox
    expect(html).toContain('role="combobox"');
    expect(html).toContain('aria-autocomplete="list"');
    // Should render down arrow chevron button
    expect(html).toContain('lucide-chevron-down');
    expect(html).toContain('aria-label="أحدث المرضى المسجلين"');
  });

  it('renders selected patient badge and value when selectedPatient is provided', () => {
    const onSelect = vi.fn();
    const html = renderToStaticMarkup(
      <PatientSearchCombobox
        selectedPatient={{
          patientId: 'PAT-00999',
          patientName: 'Mahmoud Test',
          email: 'mahmoud@test.com',
          phone: '01012345678',
        }}
        onSelect={onSelect}
      />
    );

    expect(html).toContain('value="Mahmoud Test"');
    expect(html).toContain('PAT-00999');
    expect(html).toContain('lucide-chevron-down');
  });
});
