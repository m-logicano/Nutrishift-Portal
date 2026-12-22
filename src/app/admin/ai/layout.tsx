import React from 'react';
import { Sparkles } from 'lucide-react';
import { getAiCopy } from '@/copy/ai';
import { requirePermission } from '@/modules/auth/application/permission-engine';
import { AIPlatformSubNav } from '@/components/ai/AIPlatformSubNav';
import { resolveAdminAiLocale } from './_helpers';

export default async function AdminAIPlatformLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  await requirePermission('admin:ai:read');
  const locale = await resolveAdminAiLocale();
  const copy = getAiCopy(locale);

  return (
    <div className="space-y-6 p-4 sm:p-6 lg:p-8 max-w-7xl mx-auto">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-extrabold text-[#1C3B2B] flex items-center gap-2.5">
            <Sparkles className="h-6 w-6 text-[#C59B48]" />
            <span>{copy.title}</span>
          </h1>
          <p className="text-sm text-slate-600 mt-1">{copy.subtitle}</p>
        </div>
      </div>

      <AIPlatformSubNav locale={locale} />
      <div>{children}</div>
    </div>
  );
}
