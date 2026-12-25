import React from 'react';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { AlertTriangle, ArrowLeft, ArrowRight } from 'lucide-react';
import { auth } from '@/auth';
import { resolveAdminLocale } from '@/lib/i18n/server-locale';
import { getStaffManagementCopy } from '@/copy/staff-management';
import { STAFF_MANAGEMENT_ROUTES } from '@/config/staff-management';
import { requirePermission } from '@/modules/auth/application/permission-engine';
import { getStaffMemberById } from '@/modules/auth/application/staff-directory.service';
import { getRolePolicies } from '@/modules/auth/infrastructure/role-policy.repo';
import { StaffProfileView } from '@/views/admin/settings/StaffProfileView';
import type { StaffMemberProfile } from '@/modules/auth/domain/staff-directory.types';

export const metadata = {
  title: 'ملف عضو الطاقم | نيوتري شيفت',
  description: 'عرض وإدارة بيانات عضو الطاقم والأدوار والصلاحيات والربط الإكلينيكي',
};

function decodeUserIdParam(rawUserId: string): string | null {
  try {
    const decoded = decodeURIComponent(rawUserId).trim();
    return decoded.length > 0 ? decoded : null;
  } catch {
    return null;
  }
}

export default async function StaffMemberProfilePage({
  params,
}: {
  readonly params: Promise<{ userId: string }>;
}) {
  const actorCtx = await requirePermission('admin:settings:staff_roles');
  const { userId: rawUserId } = await params;
  const decodedUserId = decodeUserIdParam(rawUserId);

  if (!decodedUserId) {
    notFound();
  }

  const [{ locale, dir }, session, rolePolicies] = await Promise.all([
    resolveAdminLocale(),
    auth(),
    getRolePolicies(),
  ]);
  const copyLocale = locale === 'en' ? 'en' : 'ar';
  const copy = getStaffManagementCopy(copyLocale);

  let profile: StaffMemberProfile | null = null;
  let loadError: string | null = null;

  try {
    profile = await getStaffMemberById(decodedUserId);
  } catch (err: unknown) {
    loadError = err instanceof Error ? err.message : copy.profile.loadErrorTitle;
    console.error('[StaffMemberProfilePage] Failed to load live ERPNext staff profile:', {
      userId: decodedUserId,
      error: err,
    });
  }

  if (loadError) {
    const BackArrow = copyLocale === 'en' ? ArrowLeft : ArrowRight;
    return (
      <div className="space-y-4" dir={dir}>
        <Link
          href={STAFF_MANAGEMENT_ROUTES.list}
          className="inline-flex items-center gap-1.5 text-xs font-bold text-[#1C3B2B] hover:text-emerald-700 hover:underline transition-colors"
        >
          <BackArrow className="w-3.5 h-3.5" />
          <span>{copy.profile.backToDirectory}</span>
        </Link>
        <div
          role="alert"
          className="p-4 rounded-2xl border border-rose-200 bg-rose-50 text-rose-900 flex items-start gap-3 text-xs"
        >
          <AlertTriangle className="w-4 h-4 text-rose-600 shrink-0 mt-0.5" />
          <div className="space-y-0.5">
            <div className="font-extrabold">{copy.profile.loadErrorTitle}</div>
            <div className="text-rose-800 font-medium">{loadError}</div>
          </div>
        </div>
      </div>
    );
  }

  if (!profile) {
    notFound();
  }

  return (
    <StaffProfileView
      initialProfile={profile}
      rolePolicies={rolePolicies}
      currentUserEmail={(session?.user?.email as string | undefined) || undefined}
      actorRoleId={actorCtx.roleId}
      actorPermissions={actorCtx.permissions}
      isImpersonating={Boolean(actorCtx.isImpersonating)}
      locale={copyLocale}
    />
  );
}
