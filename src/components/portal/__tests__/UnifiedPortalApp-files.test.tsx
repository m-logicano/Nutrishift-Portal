import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, it, expect, vi, beforeEach } from 'vitest';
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
import { PortalFollowUpPhotosGallery } from '@/components/portal/PortalFollowUpPhotosGallery';
import { PatientUploadDocumentModal } from '@/components/portal/PatientUploadDocumentModal';

describe('Patient Portal — Follow-up Personal Photos Tab, Gallery & Upload Modal', () => {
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

  it('renders the Follow-up Personal Photos tab inside UnifiedPortalApp clinical files card', () => {
    const html = renderToStaticMarkup(
      <UnifiedPortalApp
        sessionUser={authenticatedSession}
        profile={baseProfile}
        vitalSigns={[]}
        appointments={[]}
        encounters={[]}
        patientFiles={[]}
        invoices={[]}
        purchasedProducts={[]}
        storeProducts={[]}
      />
    );

    expect(html).toContain('صور شخصية للمتابعة');
    expect(html).toContain('data-testid="tab-files-follow-up-photos"');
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
            category: 'follow_up_photos',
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
  });

  it('renders PatientUploadDocumentModal with light-clinical styling, Follow-up Personal Photos option, and image-only dropzone when preselected', () => {
    const html = renderToStaticMarkup(
      <PatientUploadDocumentModal
        isOpen={true}
        onClose={vi.fn()}
        initialCategory="Follow-up Personal Photos"
      />
    );

    expect(html).toContain('صور شخصية للمتابعة');
    expect(html).toContain('accept=".jpg,.jpeg,.png,.webp"');
    expect(html).toContain('#163022');
    expect(html).toContain('ring-[#C59B48]/25');
  });

  it('omits 403-blocked ?action=download links from PortalFollowUpPhotosGallery and honors English strings in UnifiedPortalApp', async () => {
    const tEn = getPortalTranslations('en');
    const galleryHtml = renderToStaticMarkup(
      <PortalFollowUpPhotosGallery
        files={[
          {
            name: 'FILE-PHOTO-11',
            file_name: 'progress.png',
            file_url: '/api/storage/files/FILE-PHOTO-11?action=view',
            category: 'follow_up_photos',
            status: 'approved',
            creation: '2026-12-09',
          },
        ]}
        t={tEn}
        onPreview={vi.fn()}
        onUploadPhoto={vi.fn()}
      />
    );
    expect(galleryHtml).not.toContain('?action=download');
    expect(galleryHtml).toContain('Preview');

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
            category: 'diet_plan',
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
  });
});
