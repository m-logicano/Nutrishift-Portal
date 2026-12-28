import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, it, expect, vi, beforeEach } from 'vitest';

vi.mock('@radix-ui/react-dialog', () => ({
  Root: ({ open, children }: { open: boolean; children: React.ReactNode }) =>
    open ? <div data-testid="dialog-root">{children}</div> : null,
  Portal: ({ children }: { children: React.ReactNode }) => <>{children}</>,
  Overlay: () => null,
  Content: ({
    children,
    className,
    dir,
  }: {
    children: React.ReactNode;
    className?: string;
    dir?: string;
  }) => (
    <div className={className} dir={dir}>
      {children}
    </div>
  ),
  Title: ({ children, className }: { children: React.ReactNode; className?: string }) => (
    <h2 className={className}>{children}</h2>
  ),
  Close: ({ children }: { children: React.ReactNode }) => <>{children}</>,
}));

vi.mock('@/actions/admin', () => ({
  createWalkInPatientAction: vi.fn(),
}));

vi.mock('@/lib/i18n/LocaleContext', () => ({
  useSafeLocale: () => ({ locale: 'ar', t: { reception: {} } }),
}));

vi.mock('@/components/admin/JobCompanyCombobox', () => ({
  JobCompanyCombobox: () => <div data-testid="job-company-combobox" />,
}));

vi.mock('@/components/admin/patients/FamilyAccountSelector', () => ({
  FamilyAccountSelector: () => <div data-testid="family-account-selector" />,
}));

import { QuickPatientCreateDialog } from '../QuickPatientCreateDialog';

describe('QuickPatientCreateDialog canonical address cascade', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('renders canonical LocationCascadeFields without legacy datalist city input in full mode', () => {
    const html = renderToStaticMarkup(
      <QuickPatientCreateDialog
        open
        onOpenChange={vi.fn()}
        onCreated={vi.fn()}
        initialMode="full"
      />
    );

    expect(html).toContain('id="quick-patient-country"');
    expect(html).toContain('id="quick-patient-governorate"');
    expect(html).toContain('id="quick-patient-address-line1"');
    expect(html).toContain('القاهرة');
    expect(html).toContain('الجيزة');
    expect(html).not.toContain('patient-cities-datalist');
    expect(html).not.toContain('<datalist');
  });

  it('displays localized country summary without pre-populating an empty-city governorate in quick mode', () => {
    const html = renderToStaticMarkup(
      <QuickPatientCreateDialog
        open
        onOpenChange={vi.fn()}
        onCreated={vi.fn()}
        initialMode="quick"
      />
    );

    expect(html).toContain('مصر');
    expect(html).not.toContain('مصر • القاهرة');
  });

  it('renders Email / Google Login input directly above Primary Goal inside Section 1', () => {
    const html = renderToStaticMarkup(
      <QuickPatientCreateDialog
        open
        onOpenChange={vi.fn()}
        onCreated={vi.fn()}
        initialMode="quick"
      />
    );

    const emailIdx = html.indexOf('id="patient-email-input"');
    const goalIdx = html.indexOf('id="walk-in-patient-primary-goal"');
    expect(emailIdx).toBeGreaterThan(-1);
    expect(goalIdx).toBeGreaterThan(-1);
    expect(emailIdx).toBeLessThan(goalIdx);
  });
});
