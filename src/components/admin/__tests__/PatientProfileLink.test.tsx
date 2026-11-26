import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, it, expect, vi } from 'vitest';
import { PatientProfileLink } from '../PatientProfileLink';

describe('PatientProfileLink', () => {
  it('renders anchor tag with valid href to patient profile', () => {
    const html = renderToStaticMarkup(
      <PatientProfileLink patientId="PAT-2026-00008" patientName="أحمد محمد" />
    );

    expect(html).toContain('href="/admin/patients/PAT-2026-00008"');
    expect(html).toContain('أحمد محمد');
  });

  it('sets target="_blank" and rel="noopener noreferrer" by default', () => {
    const html = renderToStaticMarkup(
      <PatientProfileLink patientId="PAT-001" patientName="سارة علي" />
    );

    expect(html).toContain('target="_blank"');
    expect(html).toContain('rel="noopener noreferrer"');
    expect(html).toContain('سارة علي');
  });

  it('falls back to patientId when patientName is null, undefined, or empty', () => {
    const html = renderToStaticMarkup(
      <PatientProfileLink patientId="PAT-999" />
    );

    expect(html).toContain('href="/admin/patients/PAT-999"');
    expect(html).toContain('PAT-999');
  });

  it('renders custom children when provided instead of plain text', () => {
    const html = renderToStaticMarkup(
      <PatientProfileLink patientId="PAT-123">
        <span data-testid="custom-child">ملف مخصص</span>
      </PatientProfileLink>
    );

    expect(html).toContain('data-testid="custom-child"');
    expect(html).toContain('ملف مخصص');
    expect(html).toContain('href="/admin/patients/PAT-123"');
  });

  it('renders ExternalLink icon when showIcon is true', () => {
    const htmlWithIcon = renderToStaticMarkup(
      <PatientProfileLink patientId="PAT-456" patientName="محمد إبراهيم" showIcon />
    );
    const htmlWithoutIcon = renderToStaticMarkup(
      <PatientProfileLink patientId="PAT-456" patientName="محمد إبراهيم" showIcon={false} />
    );

    expect(htmlWithIcon).toContain('<svg');
    expect(htmlWithoutIcon).not.toContain('<svg');
  });

  it('gracefully renders inert fallback text and warns when patientId is missing or empty', () => {
    const warnSpy = vi.spyOn(console, 'warn').mockImplementation(() => {});

    const html = renderToStaticMarkup(
      <PatientProfileLink patientId="" patientName="مريض مجهول" />
    );

    expect(html).not.toContain('href=');
    expect(html).toContain('مريض مجهول');
    expect(warnSpy).toHaveBeenCalled();

    warnSpy.mockRestore();
  });

  it('stops event propagation when stopRowPropagation is true (default)', () => {
    const linkElement = PatientProfileLink({
      patientId: 'PAT-777',
      patientName: 'خالد',
    });

    const stopPropagationMock = vi.fn();
    const mockEvent = {
      stopPropagation: stopPropagationMock,
    } as unknown as React.MouseEvent<HTMLAnchorElement>;

    (linkElement.props as { onClick: (e: React.MouseEvent<HTMLAnchorElement>) => void }).onClick(mockEvent);
    expect(stopPropagationMock).toHaveBeenCalledTimes(1);
  });

  it('does not stop event propagation when stopRowPropagation is false', () => {
    const linkElement = PatientProfileLink({
      patientId: 'PAT-777',
      patientName: 'خالد',
      stopRowPropagation: false,
    });

    const stopPropagationMock = vi.fn();
    const mockEvent = {
      stopPropagation: stopPropagationMock,
    } as unknown as React.MouseEvent<HTMLAnchorElement>;

    (linkElement.props as { onClick?: (e: React.MouseEvent<HTMLAnchorElement>) => void }).onClick?.(mockEvent);
    expect(stopPropagationMock).not.toHaveBeenCalled();
  });
});
