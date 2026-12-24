import { describe, it, expect, vi, beforeEach } from 'vitest';
import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { ApplyAsPatientDialog } from '../ApplyAsPatientDialog';

vi.mock('@/components/ui/dialog', () => ({
  Dialog: ({ open, children }: { open: boolean; children: React.ReactNode }) =>
    open ? <div data-testid="dialog-root">{children}</div> : null,
  DialogContent: ({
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
  DialogHeader: ({
    children,
    className,
    style,
  }: {
    children: React.ReactNode;
    className?: string;
    style?: React.CSSProperties;
  }) => (
    <div className={className} style={style}>
      {children}
    </div>
  ),
  DialogTitle: ({ children, className }: { children: React.ReactNode; className?: string }) => (
    <h2 className={className}>{children}</h2>
  ),
  DialogDescription: ({
    children,
    className,
  }: {
    children: React.ReactNode;
    className?: string;
  }) => <p className={className}>{children}</p>,
}));

vi.mock('@/modules/patients/application/apply-as-patient.action', () => ({
  applyAsPatientAction: vi.fn(),
}));

vi.mock('@/lib/auth/refresh-session', () => ({
  refreshPortalSession: vi.fn().mockResolvedValue(true),
}));

describe('ApplyAsPatientDialog Component', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('renders in Nutrishift light clinical theme with all canonical reusable form fields', () => {
    const html = renderToStaticMarkup(
      <ApplyAsPatientDialog
        isOpen={true}
        onClose={vi.fn()}
        customerId="CUST-001"
        defaultName="أحمد محمد"
        defaultEmail="ahmed@example.com"
      />
    );

    // Nutrishift light portal tokens (no dark slate/blue legacy carryover)
    expect(html).toContain('bg-white');
    expect(html).toContain('#1C3B2B');
    expect(html).toContain('#C59B48');
    expect(html).not.toContain('bg-slate-900');
    expect(html).not.toContain('bg-slate-950');
    expect(html).not.toContain('bg-blue-600');

    // Canonical fields & curated Egypt governorate dropdown
    expect(html).toContain('استمارة تفعيل الملف الطبي الإكلينيكي');
    expect(html).toContain('intake-name');
    expect(html).toContain('intake-sex');
    expect(html).toContain('role="radiogroup"');
    expect(html).toContain('intake-dob');
    expect(html).toContain('DD/MM/YYYY');
    expect(html).toContain('intake-mobile');
    expect(html).toContain('intake-country');
    expect(html).toContain('intake-governorate');
    expect(html).toContain('القاهرة');
    expect(html).toContain('intake-city');
    expect(html).toContain('تأكيد وفتح الملف الطبي رسمياً');
  });

  it('does not render modal contents when isOpen is false', () => {
    const html = renderToStaticMarkup(
      <ApplyAsPatientDialog
        isOpen={false}
        onClose={vi.fn()}
        customerId="CUST-001"
      />
    );

    expect(html).not.toContain('استمارة تفعيل الملف الطبي الإكلينيكي');
  });
});
