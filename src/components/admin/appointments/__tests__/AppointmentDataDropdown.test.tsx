import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, it, expect, vi } from 'vitest';
import { AppointmentDataDropdown } from '../AppointmentDataDropdown';
import { APPOINTMENTS_COPY } from '@/copy/appointments';
import type { AppointmentAssessmentSummary } from '@/modules/assessments/domain/assessment.types';

vi.mock('@/components/ui/dropdown-menu', () => ({
  DropdownMenu: ({ children, dir }: { children: React.ReactNode; dir?: string }) => (
    <div data-testid="dropdown-root" dir={dir}>
      {children}
    </div>
  ),
  DropdownMenuTrigger: ({ children }: { children: React.ReactNode; asChild?: boolean }) => children,
  DropdownMenuContent: ({
    children,
    className,
  }: {
    children: React.ReactNode;
    className?: string;
  }) => (
    <div data-testid="dropdown-content" className={className}>
      {children}
    </div>
  ),
  DropdownMenuItem: ({
    children,
    className,
  }: {
    children: React.ReactNode;
    className?: string;
  }) => (
    <div data-testid="dropdown-item" className={className}>
      {children}
    </div>
  ),
  DropdownMenuLabel: ({ children, className }: { children: React.ReactNode; className?: string }) => (
    <div className={className}>{children}</div>
  ),
  DropdownMenuSeparator: () => <hr />,
}));

describe('AppointmentDataDropdown', () => {
  const mockSummary: AppointmentAssessmentSummary = {
    appointmentId: 'APT-100',
    totalForms: 2,
    completedCount: 1,
    pendingUnsentCount: 1,
    sentAwaitingCount: 0,
    failedCount: 0,
    statusTone: 'partial',
  };

  const defaultProps = {
    appointmentId: 'APT-100',
    patientId: 'PAT-100',
    patientName: 'سارة أحمد',
    appointmentDate: '2026-11-25',
    doctorName: 'د. محمود',
    hasVitals: false,
    assessmentSummary: mockSummary,
    onOpenVitals: vi.fn(),
    onOpenInBody: vi.fn(),
    onOpenAssessments: vi.fn(),
    locale: 'ar' as const,
  };

  it('renders trigger button and dropdown root with dir="rtl" in Arabic locale', () => {
    const html = renderToStaticMarkup(<AppointmentDataDropdown {...defaultProps} />);

    expect(html).toContain('dir="rtl"');
    expect(html).toContain(APPOINTMENTS_COPY.ar.dataDropdown.triggerLabel);
    expect(html).toContain(APPOINTMENTS_COPY.ar.dataDropdown.triggerTitle);
  });

  it('renders wide dropdown content (w-80) with text-right in Arabic', () => {
    const html = renderToStaticMarkup(<AppointmentDataDropdown {...defaultProps} />);

    expect(html).toContain('w-80');
    expect(html).toContain('text-right');
    expect(html).toContain(APPOINTMENTS_COPY.ar.dataDropdown.vitalsItem);
    expect(html).toContain(APPOINTMENTS_COPY.ar.dataDropdown.inbodyItem);
    expect(html).toContain(APPOINTMENTS_COPY.ar.dataDropdown.assessmentsItem);
    expect(html).toContain('1/2');
  });

  it('renders dir="ltr" and text-left when locale="en"', () => {
    const html = renderToStaticMarkup(<AppointmentDataDropdown {...defaultProps} locale="en" />);

    expect(html).toContain('dir="ltr"');
    expect(html).toContain('text-left');
    expect(html).toContain(APPOINTMENTS_COPY.en.dataDropdown.triggerLabel);
    expect(html).toContain(APPOINTMENTS_COPY.en.dataDropdown.assessmentsItem);
  });

  it('renders workflows option directly below assessments when onOpenWorkflows is provided', () => {
    const html = renderToStaticMarkup(
      <AppointmentDataDropdown
        {...defaultProps}
        onOpenWorkflows={vi.fn()}
        workflowSummary={{
          totalRuns: 2,
          completedCount: 1,
          failedCount: 1,
          runningCount: 0,
          latestStatus: 'FAILED',
        }}
      />
    );

    const assessmentsIdx = html.indexOf(APPOINTMENTS_COPY.ar.dataDropdown.assessmentsItem);
    const workflowsIdx = html.indexOf(APPOINTMENTS_COPY.ar.dataDropdown.workflowsItem);
    expect(assessmentsIdx).toBeGreaterThan(-1);
    expect(workflowsIdx).toBeGreaterThan(assessmentsIdx);
    expect(html).toContain('1!');
  });
});

