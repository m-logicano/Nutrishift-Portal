import React from 'react';
import { Users } from 'lucide-react';
import { auth } from '@/auth';
import { Badge } from '@/components/ui/badge';
import { resolveAdminLocale } from '@/lib/i18n/server-locale';
import { getStaffManagementCopy } from '@/copy/staff-management';
import { requirePermission } from '@/modules/auth/application/permission-engine';
import {
  listLiveStaffMembers,
  listUnlinkedPractitioners,
} from '@/modules/auth/application/staff-directory.service';
import { erpnextUserAdminGateway } from '@/modules/auth/infrastructure/erpnext-user-admin.gateway';
import { getRolePolicies } from '@/modules/auth/infrastructure/role-policy.repo';
import { StaffRoleManager } from '@/components/admin/settings/StaffRoleManager';
import type { PractitionerSummary, StaffUserItem } from '@/modules/auth/domain/staff-directory.types';

export const metadata = {
  title: 'إدارة الطاقم والأدوار | نيوتري شيفت',
  description: 'إدارة وتعيين الأدوار الوظيفية لطاقم العيادة والاستثناءات الفردية والمحاكاة',
};

export default async function StaffSettingsPage() {
  // Enforce server-level authorization (Fail Loud)
  const actorCtx = await requirePermission('admin:settings:staff_roles');

  const [{ locale, dir }, session, rolePolicies] = await Promise.all([
    resolveAdminLocale(),
    auth(),
    getRolePolicies(),
  ]);
  const copyLocale = locale === 'en' ? 'en' : 'ar';
  const copy = getStaffManagementCopy(copyLocale);

  let staff: StaffUserItem[] = [];
  let unlinkedPractitioners: PractitionerSummary[] = [];
  let loadError: string | null = null;

  try {
    const practitioners = await erpnextUserAdminGateway.listHealthcarePractitioners();
    [staff, unlinkedPractitioners] = await Promise.all([
      listLiveStaffMembers(practitioners),
      listUnlinkedPractitioners(practitioners),
    ]);
  } catch (err: unknown) {
    loadError = err instanceof Error ? err.message : copy.roster.loadErrorTitle;
    console.error('[StaffSettingsPage] Failed to load live ERPNext staff directory:', err);
  }

  return (
    <div className="space-y-6" dir={dir}>
      <div className="flex items-center justify-between border-b border-slate-100 pb-4">
        <div>
          <h2 className="text-base font-bold text-slate-800 flex items-center gap-2">
            <Users className="w-4 h-4 text-[#1C3B2B]" />
            <span>{copy.header.title}</span>
          </h2>
          <p className="text-xs text-slate-500 mt-0.5">{copy.header.subtitle}</p>
        </div>
        <Badge
          variant="outline"
          className="text-[11px] px-2.5 py-0.5 font-bold border-emerald-200 text-[#1C3B2B] bg-emerald-50"
        >
          {copy.header.badge}
        </Badge>
      </div>

      <StaffRoleManager
        initialStaff={staff}
        rolePolicies={rolePolicies}
        unlinkedPractitioners={unlinkedPractitioners}
        currentUserEmail={(session?.user?.email as string | undefined) || undefined}
        actorRoleId={actorCtx.roleId}
        actorPermissions={actorCtx.permissions}
        isImpersonating={Boolean(actorCtx.isImpersonating)}
        locale={copyLocale}
        loadError={loadError}
      />
    </div>
  );
}
