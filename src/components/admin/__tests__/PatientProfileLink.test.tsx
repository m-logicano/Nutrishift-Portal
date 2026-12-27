import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, it, expect, vi } from 'vitest';
import { PatientProfileLink } from '../PatientProfileLink';
import {
  buildPatientProfileTitle,
  resolvePatientHoverContact,
} from '../PatientHoverPreview';

describe('resolvePatientHoverContact', () => {
  it('prefers phone number over email when both are provided', () => {
    expect(resolvePatientHoverContact('01012345678', 'ahmed@example.com')).toEqual({
      kind: 'phone',
      value: '01012345678',
    });
  });

  it('falls back to email when phone is empty or whitespace', () => {
    expect(resolvePatientHoverContact('   ', 'ahmed@example.com')).toEqual({
      kind: 'email',
      value: 'ahmed@example.com',
    });
    expect(resolvePatientHoverContact(null, ' sara@example.com ')).toEqual({
      kind: 'email',
      value: 'sara@example.com',
    });
  });

  it('returns null when neither phone nor email is available', () => {
    expect(resolvePatientHoverContact(undefined, null)).toBeNull();
    expect(resolvePatientHoverContact('', '   ')).toBeNull();
  });
});

describe('buildPatientProfileTitle', () => {
  it('includes name and phone in Arabic title when phone is set', () => {
    expect(
      buildPatientProfileTitle({
        patientId: 'PAT-001',
        patientName: 'أحمد محمد',
        patientPhone: '01012345678',
        patientEmail: 'ahmed@example.com',
      })
    ).toBe('عرض الملف الطبي للمريض: أحمد محمد (01012345678)');
  });

  it('falls back to email when phone is absent', () => {
    expect(
      buildPatientProfileTitle({
        patientId: 'PAT-001',
        patientName: 'أحمد محمد',
        patientEmail: 'ahmed@example.com',
      })
    ).toBe('عرض الملف الطبي للمريض: أحمد محمد (ahmed@example.com)');
  });

  it('supports English locale titles', () => {
    expect(
      buildPatientProfileTitle({
        patientId: 'PAT-001',
        patientName: 'Ahmed Mohamed',
        patientPhone: '+201012345678',
        locale: 'en',
      })
    ).toBe('View medical profile: Ahmed Mohamed (+201012345678)');
  });
});

describe('PatientProfileLink', () => {
  it('renders anchor tag with valid href to patient profile', () => {
    const html = renderToStaticMarkup(
      <PatientProfileLink patientId="PAT-2026-00008" patientName="أحمد محمد" />
    );

    expect(html).toContain('href="/admin/patients/PAT-2026-00008"');
    expect(html).toContain('أحمد محمد');
  });

  it('includes phone in title and aria-label when provided, falling back to email', () => {
    const withPhone = renderToStaticMarkup(
      <PatientProfileLink
        patientId="PAT-001"
        patientName="أحمد محمد"
        patientPhone="01012345678"
        patientEmail="ahmed@example.com"
      />
    );
    expect(withPhone).toContain('title="عرض الملف الطبي للمريض: أحمد محمد (01012345678)"');
    expect(withPhone).toContain('aria-label="عرض الملف الطبي للمريض: أحمد محمد (01012345678)"');

    const withEmail = renderToStaticMarkup(
      <PatientProfileLink
        patientId="PAT-002"
        patientName="سارة علي"
        patientEmail="sara@example.com"
      />
    );
    expect(withEmail).toContain('title="عرض الملف الطبي للمريض: سارة علي (sara@example.com)"');
    expect(withEmail).toContain('aria-label="عرض الملف الطبي للمريض: سارة علي (sara@example.com)"');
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

  it('stops event propagation on the inner link when stopRowPropagation is true (default)', () => {
    const wrapped = PatientProfileLink({
      patientId: 'PAT-777',
      patientName: 'خالد',
    });
    const innerLink = (wrapped.props as { children: React.ReactElement }).children;

    const stopPropagationMock = vi.fn();
    const mockEvent = {
      stopPropagation: stopPropagationMock,
    } as unknown as React.MouseEvent<HTMLAnchorElement>;

    (innerLink.props as { onClick: (e: React.MouseEvent<HTMLAnchorElement>) => void }).onClick(mockEvent);
    expect(stopPropagationMock).toHaveBeenCalledTimes(1);
  });

  it('does not stop event propagation when stopRowPropagation is false', () => {
    const wrapped = PatientProfileLink({
      patientId: 'PAT-777',
      patientName: 'خالد',
      stopRowPropagation: false,
    });
    const innerLink = (wrapped.props as { children: React.ReactElement }).children;

    const stopPropagationMock = vi.fn();
    const mockEvent = {
      stopPropagation: stopPropagationMock,
    } as unknown as React.MouseEvent<HTMLAnchorElement>;

    (innerLink.props as { onClick?: (e: React.MouseEvent<HTMLAnchorElement>) => void }).onClick?.(mockEvent);
    expect(stopPropagationMock).not.toHaveBeenCalled();
  });
});
