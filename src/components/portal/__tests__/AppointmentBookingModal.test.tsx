import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import type { PractitionerConfig } from '@/modules/admin/clinic-settings.types';

vi.mock('@radix-ui/react-dialog', () => ({
  Root: ({ open, children }: { open: boolean; children: React.ReactNode }) =>
    open ? <div data-testid="dialog-root">{children}</div> : null,
  Portal: ({ children }: { children: React.ReactNode }) => <>{children}</>,
  Overlay: ({ className }: { className?: string }) => (
    <div data-testid="dialog-overlay" className={className} />
  ),
  Content: ({
    children,
    className,
    dir,
  }: {
    children: React.ReactNode;
    className?: string;
    dir?: string;
  }) => (
    <div data-testid="dialog-content" className={className} dir={dir}>
      {children}
    </div>
  ),
  Title: ({ children, className }: { children: React.ReactNode; className?: string }) => (
    <h2 className={className}>{children}</h2>
  ),
  Close: ({ children, className }: { children: React.ReactNode; className?: string }) => (
    <button type="button" className={className}>
      {children}
    </button>
  ),
}));

vi.mock('@/actions/appointments', () => ({
  getAvailableSlotsAction: vi.fn(),
  acquireSlotLeaseAction: vi.fn(),
  releaseSlotLeaseAction: vi.fn(),
  bookAppointmentAction: vi.fn(),
}));

import { AppointmentBookingModal } from '../AppointmentBookingModal';

describe('AppointmentBookingModal — Nutrishift Light Theme & Size', () => {
  const practitioners: PractitionerConfig[] = [
    {
      id: 'dr-mahmoud',
      name: 'د. محمود مصطفى',
      specialty: 'استشاري تغذية علاجية',
      active: true,
    } as PractitionerConfig,
    {
      id: 'dr-sara',
      name: 'د. سارة علي',
      specialty: 'أخصائية تغذية علاجية',
      active: true,
    } as PractitionerConfig,
  ];

  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('renders an enlarged max-w-3xl dialog in Nutrishift light clinical colors with progress steps', () => {
    const html = renderToStaticMarkup(
      <AppointmentBookingModal
        isOpen={true}
        onClose={vi.fn()}
        practitioners={practitioners}
      />
    );

    // Enlarged responsive dimensions & mobile dock compliance
    expect(html).toContain('max-w-3xl');
    expect(html).toContain('w-[calc(100%-1.5rem)]');
    expect(html).toContain('max-h-[90dvh]');
    expect(html).toContain('overflow-y-auto');

    // Nutrishift light clinical palette (no legacy dark slate modal surface)
    expect(html).toContain('bg-white');
    expect(html).toContain('#1C3B2B');
    expect(html).toContain('#C59B48');
    expect(html).not.toContain('bg-[#0f172a]');
    expect(html).not.toContain('border-slate-800');

    // Step indicator & doctor cards
    expect(html).toContain('aria-label="Booking progress"');
    expect(html).toContain('د. محمود مصطفى');
    expect(html).toContain('د. سارة علي');
  });

  it('does not render dialog contents when closed', () => {
    const html = renderToStaticMarkup(
      <AppointmentBookingModal
        isOpen={false}
        onClose={vi.fn()}
        practitioners={practitioners}
      />
    );

    expect(html).not.toContain('data-testid="dialog-content"');
  });
});
