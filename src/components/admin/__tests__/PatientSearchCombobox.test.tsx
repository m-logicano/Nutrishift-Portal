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

vi.mock('../QuickPatientCreateDialog', () => ({
  QuickPatientCreateDialog: () => null,
}));

import { PatientSearchCombobox, PatientOptionRow } from '../PatientSearchCombobox';

describe('PatientSearchCombobox — Down Arrow & Load More 5 Names', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('PATIENT_SEARCH_CONFIG defines 5-increment pagination and display truncation constants', () => {
    expect(PATIENT_SEARCH_CONFIG.defaultRecentLimit).toBe(5);
    expect(PATIENT_SEARCH_CONFIG.pageSizeIncrement).toBe(5);
    expect(PATIENT_SEARCH_CONFIG.defaultSearchLimit).toBe(10);
    expect(PATIENT_SEARCH_CONFIG.maxLimit).toBe(100);
    expect(PATIENT_SEARCH_CONFIG.maxQueryLength).toBe(120);
    expect(PATIENT_SEARCH_CONFIG.debounceMs).toBe(250);
    expect(PATIENT_SEARCH_CONFIG.excludedDisabledStatus).toBe('Disabled');
    expect(PATIENT_SEARCH_CONFIG.includeDisabledParam).toBe('includeDisabled');
    expect(PATIENT_SEARCH_CONFIG.api.searchPatients('Ali Hassan', 5)).toBe(
      '/api/admin/patients/search?q=Ali+Hassan&limit=5'
    );
    expect(
      PATIENT_SEARCH_CONFIG.api.searchPatients('Ali Hassan', 5, { includeDisabled: true })
    ).toBe('/api/admin/patients/search?q=Ali+Hassan&limit=5&includeDisabled=true');
    expect(PATIENT_SEARCH_CONFIG.maxDisplayNameLength).toBe(24);
    expect(PATIENT_SEARCH_CONFIG.truncationEllipsis).toBe('…');
    expect(PATIENT_SEARCH_CONFIG.hoverPreviewOpenDelayMs).toBeGreaterThan(0);
    expect(PATIENT_SEARCH_CONFIG.hoverPreviewCloseDelayMs).toBeGreaterThan(0);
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

    expect(DICTIONARIES.ar.reception.searchPatientsError).toBeTruthy();
    expect(DICTIONARIES.eg.reception.searchPatientsError).toBeTruthy();
    expect(DICTIONARIES.en.reception.searchPatientsError).toBeTruthy();
    expect(DICTIONARIES.ar.reception.retryLoadPatients).toBeTruthy();
    expect(DICTIONARIES.eg.reception.retryLoadPatients).toBeTruthy();
    expect(DICTIONARIES.en.reception.retryLoadPatients).toBeTruthy();
    expect(DICTIONARIES.ar.adminShell.topBar.commandPaletteError).toBeTruthy();
    expect(DICTIONARIES.en.adminShell.topBar.commandPaletteError).toBeTruthy();
    expect(DICTIONARIES.ar.adminShell.topBar.commandPaletteRetry).toBeTruthy();
    expect(DICTIONARIES.en.adminShell.topBar.commandPaletteRetry).toBeTruthy();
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
    expect(html).toContain('title="Mahmoud Test"');
    expect(html).toContain('PAT-00999');
    expect(html).toContain('lucide-chevron-down');
  });

  it('truncates long selected patient names in the input while preserving full name on hover', () => {
    const longFullName = 'عبدالرحمن محمد إبراهيم السعيد المنصوري';
    const html = renderToStaticMarkup(
      <PatientSearchCombobox
        selectedPatient={{
          patientId: 'PAT-01001',
          patientName: longFullName,
          email: 'abdulrahman@test.com',
          phone: '01012345678',
        }}
        onSelect={vi.fn()}
      />
    );

    expect(html).toContain('value="عبدالرحمن محمد إبراهيم ا…"');
    expect(html).toContain(`title="${longFullName}"`);
  });

  it('respects custom maxDisplayNameLength prop for selected patient input', () => {
    const longEnglishName = 'Alexander Jonathan Montgomery III';
    const html = renderToStaticMarkup(
      <PatientSearchCombobox
        selectedPatient={{
          patientId: 'PAT-01002',
          patientName: longEnglishName,
          email: 'alex@test.com',
          phone: '01012345678',
        }}
        maxDisplayNameLength={20}
        onSelect={vi.fn()}
      />
    );

    expect(html).toContain('value="Alexander Jonathan M…"');
    expect(html).toContain(`title="${longEnglishName}"`);
  });

  it('truncates long patient option names in dropdown rows and exposes full name on hover', () => {
    const longFullName = 'عبدالرحمن محمد إبراهيم السعيد المنصوري';
    const html = renderToStaticMarkup(
      <PatientOptionRow
        patient={{
          name: 'PAT-01003',
          patient_name: longFullName,
          mobile: '01099998888',
          status: 'Active',
          custom_subscription_tier: 'free',
        }}
        isActive={false}
        isRtl={true}
        maxDisplayNameLength={24}
        itemPadding="px-3.5 py-2.5"
        avatarSize="w-8 h-8 text-xs"
        nameText="text-sm"
        subText="text-[11px]"
        onSelect={vi.fn()}
      />
    );

    expect(html).toContain('عبدالرحمن محمد إبراهيم ا…');
    expect(html).toContain(`title="${longFullName}"`);
    expect(html).toContain('PAT-01003');
  });
});
