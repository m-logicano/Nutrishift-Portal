import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { STORAGE_COPY } from '@/copy/storage';
import { getPortalTranslations } from '@/lib/i18n/dictionaries';
import { LOCALES_CONFIG } from '@/lib/i18n/types';

vi.mock('next/navigation', () => ({
  useRouter: () => ({ push: vi.fn(), replace: vi.fn(), refresh: vi.fn() }),
  usePathname: () => '/',
}));

vi.mock('next-auth/react', () => ({
  signIn: vi.fn(),
  signOut: vi.fn(),
}));

vi.mock('@/actions/storage', () => ({
  uploadPatientSelfServiceAction: vi.fn(),
}));

vi.mock('@/components/layout/Header', () => ({
  Header: () => <header data-testid="mock-header" />,
}));

vi.mock('@/components/layout/Footer', () => ({
  Footer: () => <footer data-testid="mock-footer" />,
}));

vi.mock('@/components/ui/dialog', () => ({
  Dialog: ({ open, children }: { open: boolean; children: React.ReactNode }) =>
    open ? <div data-testid="portal-dialog-root">{children}</div> : null,
  DialogContent: ({ children, className }: { children: React.ReactNode; className?: string }) => (
    <div className={className}>{children}</div>
  ),
  DialogHeader: ({ children, className }: { children: React.ReactNode; className?: string }) => (
    <div className={className}>{children}</div>
  ),
  DialogTitle: ({ children, className }: { children: React.ReactNode; className?: string }) => (
    <h2 className={className}>{children}</h2>
  ),
  DialogDescription: ({ children, className }: { children: React.ReactNode; className?: string }) => (
    <p className={className}>{children}</p>
  ),
}));

vi.mock('@/lib/i18n/LocaleContext', () => ({
  useLocale: () => ({
    locale: 'ar' as const,
    config: LOCALES_CONFIG.ar,
    t: getPortalTranslations('ar'),
    setLocale: vi.fn(),
    formatPrice: (n: number) => `${n} USD`,
  }),
  useSafeLocale: () => ({
    locale: 'ar' as const,
    config: LOCALES_CONFIG.ar,
    t: getPortalTranslations('ar'),
    setLocale: vi.fn(),
    formatPrice: (n: number) => `${n} USD`,
  }),
}));

import { UnifiedPortalApp } from '@/components/portal/UnifiedPortalApp';
import {
  PortalClinicDeliverablesCard,
  PortalPatientUploadsCard,
} from '@/components/portal/PortalClinicalFilesCard';
import { PortalFollowUpPhotosGallery } from '@/components/portal/PortalFollowUpPhotosGallery';
import { PatientUploadDocumentModal } from '@/components/portal/PatientUploadDocumentModal';

describe('Patient Portal — Provider vs Patient Document Separation, Gallery & Upload Modal', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  const authenticatedSession = {
    name: 'سارة أحمد',
    email: 'sara@example.com',
    role: 'patient',
    patientId: 'PAT-100',
  };

  const baseProfile = {
    patientId: 'PAT-100',
    patientName: 'سارة أحمد',
    email: 'sara@example.com',
    bloodGroup: 'O+',
    country: 'Egypt',
    status: 'Active',
  };

  it('renders separate Care Team Deliverables, Patient Uploads, and Follow-up Photos cards inside UnifiedPortalApp', () => {
    const html = renderToStaticMarkup(
      <UnifiedPortalApp
        sessionUser={authenticatedSession}
        profile={baseProfile}
        vitalSigns={[]}
        appointments={[]}
        encounters={[]}
        patientFiles={[
          {
            name: 'FILE-PHOTO-1',
            file_name: 'week1-front.jpg',
            file_url: '/api/storage/files/FILE-PHOTO-1?action=view',
            category: 'Follow-up Personal Photos',
            source: 'patient',
            status: 'approved',
            creation: '2026-12-08',
          },
          {
            name: 'FILE-DIET-1',
            file_name: 'week1-diet.pdf',
            file_url: '/api/storage/files/FILE-DIET-1?action=view',
            category: 'Diet Plan',
            source: 'clinic',
            status: 'approved',
            creation: '2026-12-08',
          },
          {
            name: 'FILE-LAB-1',
            file_name: 'my-cbc.pdf',
            file_url: '/api/storage/files/FILE-LAB-1?action=view',
            category: 'Lab Test / InBody',
            source: 'patient',
            status: 'pending_review',
            notes: 'Fasting lab',
            creation: '2026-12-09',
          },
        ]}
        invoices={[]}
        purchasedProducts={[]}
      />
    );

    expect(html).toContain('data-testid="portal-clinic-deliverables-section"');
    expect(html).toContain('data-testid="portal-patient-uploads-section"');
    expect(html).toContain('data-testid="portal-patient-uploads-btn"');
    expect(html).toContain('data-testid="portal-follow-up-photos-section"');
    expect(html).toContain('data-testid="portal-follow-up-photos-camera-btn"');
    expect(html).toContain('data-testid="portal-follow-up-photos-upload-btn"');

    // Clinic card has Diet Plan tab; Patient card excludes Diet Plan tab
    expect(html).toContain('data-testid="tab-clinic-files-diet-plan"');
    expect(html).not.toContain('data-testid="tab-patient-files-diet-plan"');
    expect(html).toContain('data-testid="tab-patient-files-radiology-scans"');

    expect(html).toContain('week1-front.jpg');
    expect(html).toContain('week1-diet.pdf');
    expect(html).toContain('my-cbc.pdf');
    expect(html).toContain('Fasting lab');
  });

  it('keeps PortalClinicDeliverablesCard strictly read-only with no upload button', () => {
    const tEn = getPortalTranslations('en');
    const html = renderToStaticMarkup(
      <PortalClinicDeliverablesCard
        files={[]}
        activeFilter="Diet Plan"
        onFilterChange={vi.fn()}
        t={tEn}
        locale="en"
        onPreview={vi.fn()}
      />
    );

    expect(html).toContain(STORAGE_COPY.en.portalClinicCard.title);
    expect(html).toContain(tEn.profileTab.filesEmptyNotice);
    expect(html).not.toContain('portal-patient-uploads-btn');
    expect(html).not.toContain(STORAGE_COPY.en.portalPatientUploadsCard.uploadCta);
  });

  it('renders PortalPatientUploadsCard with canonical badges, notes, upload CTA, and no download links', () => {
    const tEn = getPortalTranslations('en');
    const html = renderToStaticMarkup(
      <PortalPatientUploadsCard
        files={[
          {
            name: 'FILE-RAD-1',
            file_name: 'knee-mri.pdf',
            file_url: '/api/storage/files/FILE-RAD-1?action=view',
            category: 'Radiology & Scans',
            source: 'patient',
            file_size: 512_000,
            notes: 'Left knee scan',
            status: 'pending_review',
            creation: '2026-12-10',
          },
        ]}
        activeFilter="all"
        onFilterChange={vi.fn()}
        t={tEn}
        locale="en"
        onPreview={vi.fn()}
        onOpenUpload={vi.fn()}
      />
    );

    expect(html).toContain(STORAGE_COPY.en.portalPatientUploadsCard.title);
    expect(html).toContain(STORAGE_COPY.en.portalPatientUploadsCard.uploadCta);
    expect(html).toContain('Radiology &amp; Scans');
    expect(html).toContain('Left knee scan');
    expect(html).toContain(STORAGE_COPY.en.actionOpenFile);
    expect(html).toContain('500 KB');
    expect(html).not.toContain('?action=download');
  });

  it('renders PortalFollowUpPhotosGallery with clinic badge when source is clinic', () => {
    const t = getPortalTranslations('ar');
    const galleryHtml = renderToStaticMarkup(
      <PortalFollowUpPhotosGallery
        files={[
          {
            name: 'FILE-PHOTO-9',
            file_name: 'week2-front.jpg',
            file_url: '/api/storage/files/FILE-PHOTO-9?action=view',
            category: 'Follow-up Personal Photos',
            source: 'clinic',
            status: 'approved',
            creation: '2026-12-08',
          },
        ]}
        t={t}
        onPreview={vi.fn()}
        onUploadPhoto={vi.fn()}
      />
    );

    expect(galleryHtml).toContain(STORAGE_COPY.ar.sources.clinic);
    expect(galleryHtml).not.toContain('?action=download');
  });

  it('renders PatientUploadDocumentModal with all self-service categories (including Radiology, excluding Diet Plan), descriptions, and displayTitle field', () => {
    const html = renderToStaticMarkup(
      <PatientUploadDocumentModal
        isOpen={true}
        onClose={vi.fn()}
        initialCategory="Radiology & Scans"
      />
    );

    expect(html).toContain('value="Lab Test / InBody"');
    expect(html).toContain('value="Radiology &amp; Scans"');
    expect(html).toContain('value="Follow-up Personal Photos"');
    expect(html).toContain('value="Prescription"');
    expect(html).toContain('value="General Document"');
    expect(html).not.toContain('value="Diet Plan"');
    expect(html).toContain(STORAGE_COPY.ar.categoryDescriptions['Radiology & Scans']);
    expect(html).toContain(STORAGE_COPY.ar.fileTitleLabel);
    expect(html).toContain('name="displayTitle"');
  });
});
