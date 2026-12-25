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
import { PortalClinicalFilesCard } from '@/components/portal/PortalClinicalFilesCard';
import { PortalFollowUpPhotosGallery } from '@/components/portal/PortalFollowUpPhotosGallery';
import { PatientUploadDocumentModal } from '@/components/portal/PatientUploadDocumentModal';

describe('Patient Portal — Canonical File Categorization, Gallery & Upload Modal', () => {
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

  it('renders clinical category tabs in PortalClinicalFilesCard and Follow-up Personal Photos in its own standalone card', () => {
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
            status: 'approved',
            creation: '2026-12-08',
          },
          {
            name: 'FILE-DIET-1',
            file_name: 'week1-diet.pdf',
            file_url: '/api/storage/files/FILE-DIET-1?action=view',
            category: 'Diet Plan',
            status: 'approved',
            creation: '2026-12-08',
          },
        ]}
        invoices={[]}
        purchasedProducts={[]}
        storeProducts={[]}
      />
    );

    expect(html).toContain('role="tablist"');
    expect(html).toContain('data-testid="tab-files-all"');
    expect(html).toContain('data-testid="tab-files-diet-plan"');
    expect(html).toContain('data-testid="tab-files-lab-test-inbody"');
    expect(html).toContain('data-testid="tab-files-radiology-scans"');
    expect(html).toContain('data-testid="tab-files-prescription"');
    expect(html).toContain('data-testid="tab-files-general-document"');
    expect(html).not.toContain('data-testid="tab-files-follow-up-photos"');
    expect(html).not.toContain('data-testid="tab-files-uncategorized"');
    expect(html).toContain('data-testid="portal-follow-up-photos-section"');
    expect(html).toContain('data-testid="portal-follow-up-photos-camera-btn"');
    expect(html).toContain('data-testid="portal-follow-up-photos-upload-btn"');
    expect(html).toContain('week1-front.jpg');
    expect(html).toContain('week1-diet.pdf');
  });

  it('renders canonical category badges, conditional uncategorized pill, and Open File action without download links', () => {
    const tEn = getPortalTranslations('en');
    const html = renderToStaticMarkup(
      <PortalClinicalFilesCard
        files={[
          {
            name: 'FILE-RAD-1',
            file_name: 'knee-mri.pdf',
            file_url: '/api/storage/files/FILE-RAD-1?action=view',
            category: 'Radiology & Scans',
            file_size: 512_000,
            status: 'pending_review',
            creation: '2026-12-10',
          },
          {
            name: 'FILE-LEG-1',
            file_name: 'old.pdf',
            file_url: '/api/storage/files/FILE-LEG-1?action=view',
            category: 'uncategorized',
            rawCategory: null,
            status: 'approved',
            creation: '2026-12-01',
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

    expect(html).toContain('data-testid="tab-files-uncategorized"');
    expect(html).toContain('Radiology &amp; Scans');
    expect(html).toContain(STORAGE_COPY.en.uncategorizedCategory);
    expect(html).toContain(STORAGE_COPY.en.actionOpenFile);
    expect(html).toContain('500 KB');
    expect(html).not.toContain('Download Plan');
    expect(html).not.toContain('?action=download');
  });

  it('renders context-aware empty states for Diet Plan vs self-service categories', () => {
    const tEn = getPortalTranslations('en');

    const dietPlanEmptyHtml = renderToStaticMarkup(
      <PortalClinicalFilesCard
        files={[]}
        activeFilter="Diet Plan"
        onFilterChange={vi.fn()}
        t={tEn}
        locale="en"
        onPreview={vi.fn()}
        onOpenUpload={vi.fn()}
      />
    );
    expect(dietPlanEmptyHtml).toContain(tEn.profileTab.filesEmptyNotice);

    const radiologyEmptyHtml = renderToStaticMarkup(
      <PortalClinicalFilesCard
        files={[]}
        activeFilter="Radiology & Scans"
        onFilterChange={vi.fn()}
        t={tEn}
        locale="en"
        onPreview={vi.fn()}
        onOpenUpload={vi.fn()}
      />
    );
    expect(radiologyEmptyHtml).toContain(STORAGE_COPY.en.emptyCategoryNotice);
    expect(radiologyEmptyHtml).not.toContain(tEn.profileTab.filesEmptyNotice);
  });

  it('renders PortalFollowUpPhotosGallery with thumbnails, pending status badge, and empty state CTA', () => {
    const t = getPortalTranslations('ar');
    const emptyHtml = renderToStaticMarkup(
      <PortalFollowUpPhotosGallery
        files={[]}
        t={t}
        onPreview={vi.fn()}
        onUploadPhoto={vi.fn()}
      />
    );
    expect(emptyHtml).toContain('لا توجد صور شخصية للمتابعة بعد');
    expect(emptyHtml).toContain('+ رفع صورة متابعة');

    const galleryHtml = renderToStaticMarkup(
      <PortalFollowUpPhotosGallery
        files={[
          {
            name: 'FILE-PHOTO-9',
            file_name: 'week2-front.jpg',
            file_url: '/api/storage/files/FILE-PHOTO-9?action=view',
            category: 'Follow-up Personal Photos',
            status: 'pending_review',
            creation: '2026-12-08',
          },
        ]}
        t={t}
        onPreview={vi.fn()}
        onUploadPhoto={vi.fn()}
      />
    );

    expect(galleryHtml).toContain('/api/storage/files/FILE-PHOTO-9?action=view');
    expect(galleryHtml).toContain('week2-front.jpg');
    expect(galleryHtml).toContain('قيد التدقيق الطبي');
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
    expect(html).toContain('#163022');
    expect(html).toContain('ring-[#C59B48]/25');
    expect(html).not.toContain('data-testid="photo-mode-camera"');
  });

  it('enforces image-only dropzone with camera and upload modes when Follow-up Personal Photos is preselected and honors English locale in UnifiedPortalApp', async () => {
    const photoModalHtml = renderToStaticMarkup(
      <PatientUploadDocumentModal
        isOpen={true}
        onClose={vi.fn()}
        initialCategory="Follow-up Personal Photos"
      />
    );
    expect(photoModalHtml).toContain('accept=".jpg,.jpeg,.png,.webp"');
    expect(photoModalHtml).toContain('data-testid="photo-mode-upload"');
    expect(photoModalHtml).toContain('data-testid="photo-mode-camera"');

    const cameraStartHtml = renderToStaticMarkup(
      <PatientUploadDocumentModal
        isOpen={true}
        onClose={vi.fn()}
        initialCategory="Follow-up Personal Photos"
        initialInputMode="camera"
      />
    );
    expect(cameraStartHtml).toContain('جاري تشغيل الكاميرا');

    const tEn = getPortalTranslations('en');
    const localeCtx = await import('@/lib/i18n/LocaleContext');
    vi.spyOn(localeCtx, 'useLocale').mockReturnValue({
      locale: 'en',
      config: LOCALES_CONFIG.en,
      t: tEn,
      setLocale: vi.fn(),
      formatPrice: (n: number) => `${n} USD`,
    });

    const enPortalHtml = renderToStaticMarkup(
      <UnifiedPortalApp
        sessionUser={authenticatedSession}
        profile={baseProfile}
        vitalSigns={[]}
        appointments={[]}
        encounters={[]}
        patientFiles={[
          {
            name: 'FILE-DIET-EN',
            file_name: 'Week1_Plan.pdf',
            file_url: '/api/storage/files/FILE-DIET-EN?action=view',
            category: 'Diet Plan',
            status: 'approved',
          },
        ]}
        invoices={[]}
        purchasedProducts={[]}
        storeProducts={[]}
      />
    );

    expect(enPortalHtml).not.toContain('+ رفع فحص أو تحليل');
    expect(enPortalHtml).not.toContain('?action=download');
    expect(enPortalHtml).not.toContain('>حديث<');
    expect(enPortalHtml).not.toContain('>معاينة<');
    expect(enPortalHtml).toContain(STORAGE_COPY.en.actionOpenFile);
  });
});
