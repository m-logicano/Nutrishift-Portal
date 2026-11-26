import React from 'react';
import Link from 'next/link';
import { BookOpen, ClipboardList, FlaskConical } from 'lucide-react';
import { INVESTIGATIONS_CONFIG } from '@/config/investigations';
import { LOCALE_CONFIG } from '@/config/locale';
import { getInvestigationsCopy } from '@/copy/investigations';
import { resolveAdminLocale } from '@/lib/i18n/server-locale';
import { hasPermission, requirePermission } from '@/modules/auth/application/permission-engine';

/**
 * Shared Server Layout for nested `/admin/investigations/*` diagnostic routes.
 */
export default async function InvestigationsLayout({
  children,
}: {
  readonly children: React.ReactNode;
}): Promise<React.ReactElement> {
  const [ctx, { locale }] = await Promise.all([
    requirePermission('clinical:investigations:read'),
    resolveAdminLocale(),
  ]);
  const copy = getInvestigationsCopy(locale);
  const canManageCatalog = hasPermission(ctx, 'clinical:investigations:catalog_manage');

  return (
    <div dir={LOCALE_CONFIG.dirByUiLocale[locale]} className="min-h-screen bg-slate-50/40">
      <nav className="border-b border-slate-200 bg-white">
        <div className="container mx-auto max-w-6xl px-4 py-2.5 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2 text-sm font-bold text-[#1C3B2B]">
            <FlaskConical className="w-4 h-4 text-[#C59B48]" />
            <span>{copy.nav.sidebarLabel}</span>
          </div>
          <div className="flex items-center gap-2 text-xs">
            <Link
              href={INVESTIGATIONS_CONFIG.routes.queue}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1.5 font-medium text-[#1C3B2B] hover:bg-slate-50"
            >
              <ClipboardList className="w-3.5 h-3.5 text-[#C59B48]" />
              {copy.nav.queueTitle}
            </Link>
            <Link
              href={INVESTIGATIONS_CONFIG.routes.catalog}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1.5 font-medium text-[#1C3B2B] hover:bg-slate-50"
            >
              <BookOpen className="w-3.5 h-3.5 text-[#C59B48]" />
              {canManageCatalog ? copy.nav.catalogTitle : copy.catalog.panelsTab}
            </Link>
          </div>
        </div>
      </nav>
      {children}
    </div>
  );
}
