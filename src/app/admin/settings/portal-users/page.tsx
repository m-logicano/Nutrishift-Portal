import React from 'react';
import { KeyRound } from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { resolveAdminLocale } from '@/lib/i18n/server-locale';
import { getStaffManagementCopy } from '@/copy/staff-management';
import { requirePermission } from '@/modules/auth/application/permission-engine';
import { listPortalUsersDirectory } from '@/modules/auth/application/portal-directory.service';
import type { PortalUserItem } from '@/modules/auth/domain/portal-directory.types';
import { PortalUsersDirectoryView } from '@/views/admin/settings/PortalUsersDirectoryView';

export const metadata = {
  title: 'حسابات بوابة العملاء والمرضى | نيوتري شيفت',
  description: 'إدارة حسابات بوابة العملاء المسجلين والمرضى وتوفير بيانات الدخول وإعادة تعيين كلمات المرور',
};

export default async function PortalUsersSettingsPage() {
  await requirePermission('admin:settings:staff_roles');

  const { locale, dir } = await resolveAdminLocale();
  const copyLocale = locale === 'en' ? 'en' : 'ar';
  const copy = getStaffManagementCopy(copyLocale);

  let users: PortalUserItem[] = [];
  let loadError: string | null = null;

  try {
    users = await listPortalUsersDirectory();
  } catch (err: unknown) {
    loadError = err instanceof Error ? err.message : copy.portalUsersDirectory.loadErrorTitle;
    console.error('[PortalUsersSettingsPage] Failed to load ERPNext portal users:', err);
  }

  return (
    <div className="space-y-6" dir={dir}>
      <div className="flex items-center justify-between border-b border-slate-100 pb-4">
        <div>
          <h2 className="text-base font-bold text-slate-800 flex items-center gap-2">
            <KeyRound className="w-4 h-4 text-[#1C3B2B]" />
            <span>{copy.portalUsersDirectory.title}</span>
          </h2>
          <p className="text-xs text-slate-500 mt-0.5">{copy.portalUsersDirectory.subtitle}</p>
        </div>
        <Badge
          variant="outline"
          className="text-[11px] px-2.5 py-0.5 font-bold border-emerald-200 text-[#1C3B2B] bg-emerald-50"
        >
          {copy.portalUsersDirectory.badge}
        </Badge>
      </div>

      <PortalUsersDirectoryView
        key={users.map((u) => `${u.userId}:${u.active ? 1 : 0}:${u.userType}`).join('|')}
        initialUsers={users}
        loadError={loadError}
        locale={copyLocale}
      />
    </div>
  );
}
