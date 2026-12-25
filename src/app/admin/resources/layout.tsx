import React from 'react';
import { BookOpen, FolderTree, Library, MessageSquareText } from 'lucide-react';
import { NavLink } from '@/components/admin/NavLink';
import { Badge } from '@/components/ui/badge';
import { RESOURCE_CONFIG } from '@/config/resources';
import { getResourcesCopy } from '@/copy/resources';
import { requireStaff } from '@/lib/auth/guards';
import { resolveAdminLocale } from '@/lib/i18n/server-locale';
import { requirePermission } from '@/modules/auth/application/permission-engine';

export interface ResourcesLayoutProps {
  readonly children: React.ReactNode;
}

export default async function ResourcesLayout({ children }: ResourcesLayoutProps) {
  await requireStaff();
  await requirePermission('catalog:resources:read');
  const { locale } = await resolveAdminLocale();
  const copy = getResourcesCopy(locale);

  return (
    <div dir={locale === 'en' ? 'ltr' : 'rtl'} className="space-y-6 pb-12">
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 border-b border-slate-200 pb-5">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-emerald-50 flex items-center justify-center text-[#1C3B2B] shadow-sm border border-emerald-200">
            <Library className="w-5 h-5" />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <h1 className="text-2xl font-bold text-slate-900 tracking-tight">
                {copy.nav.hubTitle}
              </h1>
              <Badge variant="gold" className="text-[11px] px-2 py-0.5">
                {copy.nav.hubBadge}
              </Badge>
            </div>
            <p className="text-xs text-slate-500 mt-0.5">{copy.nav.hubSubtitle}</p>
          </div>
        </div>
      </div>

      <div className="flex items-center gap-2 border-b border-slate-200 pb-3 overflow-x-auto">
        <NavLink
          href={RESOURCE_CONFIG.routes.library}
          activeClassName="bg-emerald-50 text-[#1C3B2B] border-[#1C3B2B]/30 font-bold shadow-sm"
        >
          <BookOpen className="w-4 h-4 text-[#1C3B2B]" />
          <span>{copy.nav.tabLibrary}</span>
        </NavLink>

        <NavLink
          href={RESOURCE_CONFIG.routes.categories}
          activeClassName="bg-emerald-50 text-[#1C3B2B] border-[#1C3B2B]/30 font-bold shadow-sm"
        >
          <FolderTree className="w-4 h-4 text-[#C59B48]" />
          <span>{copy.nav.tabCategories}</span>
        </NavLink>

        <NavLink
          href={RESOURCE_CONFIG.routes.templates}
          activeClassName="bg-emerald-50 text-[#1C3B2B] border-[#1C3B2B]/30 font-bold shadow-sm"
        >
          <MessageSquareText className="w-4 h-4 text-indigo-600" />
          <span>{copy.nav.tabTemplates}</span>
        </NavLink>
      </div>

      <div>{children}</div>
    </div>
  );
}
