import { describe, it, expect, vi, beforeEach } from 'vitest';
import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { ChangePasswordModal } from '../ChangePasswordModal';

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

vi.mock('@/actions/portal-profile', () => ({
  changePortalPasswordAction: vi.fn(),
}));

describe('ChangePasswordModal Component', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('renders light clinical password change fields and strength meter', () => {
    const html = renderToStaticMarkup(
      <ChangePasswordModal
        isOpen={true}
        onClose={vi.fn()}
        email="sara@example.com"
        fullName="سارة أحمد"
      />
    );

    expect(html).toContain('bg-white');
    expect(html).toContain('#1C3B2B');
    expect(html).not.toContain('bg-slate-900');
    expect(html).toContain('pw-current');
    expect(html).toContain('pw-new');
    expect(html).toContain('pw-confirm');
    expect(html).toContain('change-password-submit-btn');
  });
});
