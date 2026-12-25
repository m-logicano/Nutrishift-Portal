'use client';

import React, { useMemo, useState, useTransition } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import {
  AlertTriangle,
  ArrowLeft,
  ArrowRight,
  CheckCircle2,
  Eye,
  Key,
  Lock,
  Mail,
  Phone,
  Power,
  Shield,
  ShieldCheck,
  Stethoscope,
  UserCheck,
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { DOMAIN_LABELS, PERMISSION_COPY } from '@/copy/settings';
import { getStaffManagementCopy, type StaffCopyLocale } from '@/copy/staff-management';
import { isStaffRoleId, type PermissionKey } from '@/config/permissions';
import { STAFF_MANAGEMENT_ROUTES } from '@/config/staff-management';
import { startImpersonationAction } from '@/actions/impersonation';
import { toggleStaffActiveAction } from '@/modules/auth/application/staff-roles.action';
import {
  resolveStaffMemberCapabilities,
  resolveStaffPermissionsByDomain,
  type DomainPermissionGroup,
  type PermissionSourceState,
} from '@/modules/auth/domain/staff-access-ui';
import type { RolePoliciesRegistry } from '@/modules/auth/domain/permissions.types';
import type { StaffMemberProfile, StaffUserItem } from '@/modules/auth/domain/staff-directory.types';
import { EditStaffAccessDialog } from '@/components/admin/settings/EditStaffAccessDialog';
import { ResetStaffPasswordDialog } from '@/components/admin/settings/ResetStaffPasswordDialog';

export interface StaffProfileViewProps {
  readonly initialProfile: StaffMemberProfile;
  readonly rolePolicies: RolePoliciesRegistry;
  readonly currentUserEmail?: string;
  readonly actorRoleId?: string;
  readonly actorPermissions?: readonly PermissionKey[];
  readonly isImpersonating?: boolean;
  readonly locale?: StaffCopyLocale;
}

function getInitials(fullName: string): string {
  const parts = fullName.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return '?';
  if (parts.length === 1) return parts[0]!.slice(0, 2).toUpperCase();
  return `${parts[0]![0] ?? ''}${parts[parts.length - 1]![0] ?? ''}`.toUpperCase();
}

function PermissionSourceBadge({
  source,
  grantedTag,
  revokedTag,
  inheritedTag,
}: {
  readonly source: PermissionSourceState;
  readonly grantedTag: string;
  readonly revokedTag: string;
  readonly inheritedTag: string;
}): React.ReactElement {
  if (source === 'granted') {
    return (
      <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200 shrink-0">
        {grantedTag}
      </span>
    );
  }
  if (source === 'revoked') {
    return (
      <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-rose-50 text-rose-700 border border-rose-200 shrink-0">
        {revokedTag}
      </span>
    );
  }
  return (
    <span className="text-[10px] font-medium px-2 py-0.5 rounded-full bg-slate-50 text-slate-500 border border-slate-200 shrink-0">
      {inheritedTag}
    </span>
  );
}

function PermissionsCard({
  groups,
  activeCount,
  overrideUpdatedAt,
  overrideUpdatedBy,
  copy,
}: {
  readonly groups: readonly DomainPermissionGroup[];
  readonly activeCount: number;
  readonly overrideUpdatedAt: string | null;
  readonly overrideUpdatedBy: string | null;
  readonly copy: ReturnType<typeof getStaffManagementCopy>;
}): React.ReactElement {
  return (
    <div className="bg-white rounded-2xl border border-slate-200/90 shadow-2xs p-5 space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-3">
        <div>
          <h3 className="text-sm font-bold text-slate-900 flex items-center gap-2">
            <ShieldCheck className="w-4 h-4 text-[#1C3B2B]" />
            <span>{copy.profile.permissionsSectionTitle}</span>
          </h3>
          {overrideUpdatedAt && (
            <p className="text-[11px] text-slate-400 mt-0.5">
              {copy.profile.lastUpdatedLabel(overrideUpdatedAt, overrideUpdatedBy ?? undefined)}
            </p>
          )}
        </div>
        <Badge
          variant="outline"
          className="text-[11px] font-bold border-emerald-200 bg-emerald-50 text-[#1C3B2B]"
        >
          {copy.profile.permissionsSubtitle(activeCount)}
        </Badge>
      </div>

      {groups.length === 0 ? (
        <p className="text-xs text-slate-500 py-3">{copy.profile.noPermissionsAssigned}</p>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {groups.map((group) => (
            <div
              key={group.domain}
              className="rounded-xl border border-slate-200/80 bg-[#F9F8F6]/60 p-3.5 space-y-2.5"
            >
              <div className="text-xs font-bold text-[#1C3B2B]">
                {DOMAIN_LABELS[group.domain]?.title ?? group.domain}
              </div>
              <ul className="space-y-1.5">
                {group.entries.map((entry) => {
                  const label = PERMISSION_COPY[entry.key]?.title ?? entry.key;
                  return (
                    <li
                      key={entry.key}
                      className="flex items-center justify-between gap-2 text-xs bg-white rounded-lg border border-slate-100 px-2.5 py-1.5"
                    >
                      <span
                        className={
                          entry.source === 'revoked'
                            ? 'line-through text-slate-400'
                            : 'text-slate-700 font-medium'
                        }
                      >
                        {label}
                      </span>
                      <PermissionSourceBadge
                        source={entry.source}
                        grantedTag={copy.profile.grantedTag}
                        revokedTag={copy.profile.revokedTag}
                        inheritedTag={copy.profile.inheritedTag}
                      />
                    </li>
                  );
                })}
              </ul>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

/**
 * Full-screen profile view for a clinic staff member, displaying ERPNext account info,
 * Healthcare Practitioner linkage, Frappe Desk roles, effective RBAC permissions, and management actions.
 */
export function StaffProfileView({
  initialProfile,
  rolePolicies,
  currentUserEmail,
  actorRoleId,
  actorPermissions,
  isImpersonating = false,
  locale = 'ar',
}: StaffProfileViewProps): React.ReactElement {
  const router = useRouter();
  const copy = getStaffManagementCopy(locale);
  const BackArrow = locale === 'en' ? ArrowLeft : ArrowRight;

  const [prevMember, setPrevMember] = useState(initialProfile.member);
  const [member, setMember] = useState<StaffUserItem>(initialProfile.member);
  if (prevMember !== initialProfile.member) {
    setPrevMember(initialProfile.member);
    setMember(initialProfile.member);
  }

  const [isPending, startTransition] = useTransition();
  const [feedback, setFeedback] = useState<{ type: 'success' | 'error'; message: string } | null>(
    null
  );
  const [isEditOpen, setIsEditOpen] = useState(false);
  const [isResetOpen, setIsResetOpen] = useState(false);

  const capabilities = useMemo(
    () =>
      resolveStaffMemberCapabilities({
        member,
        rolePolicies,
        unassignedLabel: copy.roster.unassignedBadge,
        currentUserEmail,
        actorRoleId,
        isImpersonating,
      }),
    [member, rolePolicies, copy.roster.unassignedBadge, currentUserEmail, actorRoleId, isImpersonating]
  );

  const { activeCount, groups } = useMemo(
    () => resolveStaffPermissionsByDomain(member, rolePolicies),
    [member, rolePolicies]
  );

  const handleStartImpersonate = (): void => {
    if (!isStaffRoleId(member.roleId)) {
      setFeedback({ type: 'error', message: copy.feedback.impersonationFailed });
      return;
    }
    const targetRole = member.roleId;
    startTransition(async () => {
      const res = await startImpersonationAction({
        targetRole,
        targetUserId: member.userId,
        targetUserName: member.fullName,
      });

      if (res.success) {
        router.refresh();
        router.push('/admin/dashboard');
      } else {
        setFeedback({ type: 'error', message: res.error || copy.feedback.impersonationFailed });
      }
    });
  };

  const handleToggleActive = (): void => {
    const nextActive = !member.active;
    startTransition(async () => {
      const res = await toggleStaffActiveAction({
        userId: member.userId,
        active: nextActive,
      });

      if (res.success) {
        setMember((prev) => ({ ...prev, active: nextActive }));
        setFeedback({
          type: 'success',
          message: copy.feedback.statusUpdated(member.fullName, nextActive),
        });
        router.refresh();
      } else {
        setFeedback({
          type: 'error',
          message: res.error || copy.profile.statusUpdateErrorFallback,
        });
      }
    });
  };

  const practitioner = initialProfile.practitioner;
  const frappeRoles = member.frappeRoles ?? [];

  return (
    <div className="space-y-5" dir={locale === 'en' ? 'ltr' : 'rtl'}>
      {/* Back navigation */}
      <div>
        <Link
          href={STAFF_MANAGEMENT_ROUTES.list}
          className="inline-flex items-center gap-1.5 text-xs font-bold text-[#1C3B2B] hover:text-emerald-700 hover:underline transition-colors"
        >
          <BackArrow className="w-3.5 h-3.5" />
          <span>{copy.profile.backToDirectory}</span>
        </Link>
      </div>

      {/* Hero Profile Header Card */}
      <div className="bg-white rounded-2xl border border-slate-200/90 shadow-2xs p-5 space-y-4">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div className="flex items-start gap-3.5">
            <div className="w-12 h-12 rounded-2xl bg-[#1C3B2B] text-[#E7C67A] font-extrabold text-sm flex items-center justify-center shrink-0 shadow-2xs">
              {getInitials(member.fullName)}
            </div>
            <div className="space-y-1.5">
              <div className="flex flex-wrap items-center gap-2">
                <h2 className="text-lg font-extrabold text-slate-900">{member.fullName}</h2>
                {capabilities.isLocked && (
                  <span className="inline-flex items-center gap-1 rounded-full bg-amber-50 border border-amber-200 px-2.5 py-0.5 text-[10px] font-bold text-amber-800">
                    <Lock className="w-2.5 h-2.5" />
                    <span>{copy.roster.protectedBadge}</span>
                  </span>
                )}
                {member.active ? (
                  <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-50 border border-emerald-200 px-2.5 py-0.5 text-[11px] font-semibold text-emerald-700">
                    <span className="w-1.5 h-1.5 rounded-full bg-emerald-500" />
                    <span>{copy.roster.activeBadge}</span>
                  </span>
                ) : (
                  <span className="inline-flex items-center gap-1.5 rounded-full bg-slate-100 border border-slate-200 px-2.5 py-0.5 text-[11px] font-semibold text-slate-500">
                    <span className="w-1.5 h-1.5 rounded-full bg-slate-400" />
                    <span>{copy.roster.disabledBadge}</span>
                  </span>
                )}
              </div>

              <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500">
                <span className="font-mono" dir="ltr">
                  {member.email}
                </span>
                <Badge
                  variant={capabilities.isAdmin ? 'gold' : 'secondary'}
                  className={`text-[11px] px-2 py-0.5 font-bold ${
                    capabilities.isUnassigned ? 'bg-amber-50 text-amber-800 border-amber-200' : ''
                  }`}
                >
                  {capabilities.roleTitle}
                </Badge>
                {(member.customGranted.length > 0 || member.customRevoked.length > 0) && (
                  <span className="text-[10px] text-emerald-700 bg-emerald-50 border border-emerald-200 rounded-full px-2 py-0.5 font-semibold">
                    {copy.roster.overridesBadge(
                      member.customGranted.length,
                      member.customRevoked.length
                    )}
                  </span>
                )}
              </div>
            </div>
          </div>

          {/* Action Buttons */}
          <div className="flex flex-wrap items-center gap-2">
            {capabilities.canImpersonateTarget && (
              <Button
                type="button"
                variant="outline"
                size="sm"
                disabled={isPending}
                onClick={handleStartImpersonate}
                className="text-xs gap-1.5 hover:border-amber-400 hover:bg-amber-50 hover:text-amber-900 cursor-pointer"
              >
                <Eye className="w-3.5 h-3.5 text-amber-600" />
                <span>{copy.roster.impersonateBtn(capabilities.roleTitle)}</span>
              </Button>
            )}

            {capabilities.canModifyTarget && (
              <>
                <Button
                  type="button"
                  size="sm"
                  disabled={isPending}
                  onClick={() => setIsEditOpen(true)}
                  className="text-xs gap-1.5 bg-[#1C3B2B] hover:bg-[#12251B] text-white cursor-pointer"
                >
                  <Shield className="w-3.5 h-3.5 text-[#E7C67A]" />
                  <span>{copy.roster.editAccessBtn}</span>
                </Button>

                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  disabled={isPending}
                  onClick={() => setIsResetOpen(true)}
                  className="text-xs gap-1.5 border-slate-200 text-slate-700 hover:bg-slate-50 cursor-pointer"
                >
                  <Key className="w-3.5 h-3.5" />
                  <span>{copy.roster.resetPasswordBtn}</span>
                </Button>

                {!capabilities.isSelf && (
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    disabled={isPending}
                    onClick={handleToggleActive}
                    className={`text-xs gap-1.5 cursor-pointer ${
                      member.active
                        ? 'border-rose-200 text-rose-600 hover:bg-rose-50'
                        : 'border-emerald-200 text-emerald-700 hover:bg-emerald-50'
                    }`}
                  >
                    <Power className="w-3.5 h-3.5" />
                    <span>
                      {member.active
                        ? copy.roster.disableAccountBtn
                        : copy.roster.enableAccountBtn}
                    </span>
                  </Button>
                )}
              </>
            )}
          </div>
        </div>

        {capabilities.isLocked && (
          <div className="rounded-xl bg-amber-50/70 border border-amber-200/80 px-3.5 py-2.5 text-xs text-amber-900 flex items-center gap-2">
            <Lock className="w-3.5 h-3.5 text-amber-700 shrink-0" />
            <span>{copy.profile.protectedNotice}</span>
          </div>
        )}
      </div>

      {/* Action Feedback Banner */}
      {feedback && (
        <div
          className={`p-3.5 rounded-xl border flex items-center gap-2.5 text-xs font-medium ${
            feedback.type === 'success'
              ? 'bg-emerald-50 text-emerald-800 border-emerald-200'
              : 'bg-red-50 text-red-800 border-red-200'
          }`}
        >
          {feedback.type === 'success' ? (
            <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
          ) : (
            <AlertTriangle className="w-4 h-4 text-red-600 shrink-0" />
          )}
          <span>{feedback.message}</span>
        </div>
      )}

      {/* Account Details & Clinical Linkage */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        <div className="bg-white rounded-2xl border border-slate-200/90 shadow-2xs p-5 space-y-3.5">
          <h3 className="text-sm font-bold text-slate-900 flex items-center gap-2 border-b border-slate-100 pb-3">
            <UserCheck className="w-4 h-4 text-[#1C3B2B]" />
            <span>{copy.profile.accountSectionTitle}</span>
          </h3>
          <dl className="space-y-3 text-xs">
            <div className="flex items-center justify-between gap-3">
              <dt className="text-slate-500 flex items-center gap-1.5">
                <Mail className="w-3.5 h-3.5 text-slate-400" />
                <span>{copy.profile.emailLabel}</span>
              </dt>
              <dd className="font-mono font-semibold text-slate-800" dir="ltr">
                {member.email}
              </dd>
            </div>
            <div className="flex items-center justify-between gap-3">
              <dt className="text-slate-500 flex items-center gap-1.5">
                <Phone className="w-3.5 h-3.5 text-slate-400" />
                <span>{copy.profile.mobileLabel}</span>
              </dt>
              <dd className="font-mono font-semibold text-slate-800" dir="ltr">
                {member.mobileNo || copy.profile.notProvided}
              </dd>
            </div>
            <div className="flex items-center justify-between gap-3">
              <dt className="text-slate-500">{copy.profile.frappeUserLabel}</dt>
              <dd className="font-mono text-slate-700" dir="ltr">
                {member.frappeUserName || member.userId}
              </dd>
            </div>
            <div className="flex items-center justify-between gap-3">
              <dt className="text-slate-500">{copy.profile.roleLabel}</dt>
              <dd className="font-bold text-[#1C3B2B]">{capabilities.roleTitle}</dd>
            </div>
          </dl>
        </div>

        <div className="bg-white rounded-2xl border border-slate-200/90 shadow-2xs p-5 space-y-3.5">
          <h3 className="text-sm font-bold text-slate-900 flex items-center gap-2 border-b border-slate-100 pb-3">
            <Stethoscope className="w-4 h-4 text-[#1C3B2B]" />
            <span>{copy.profile.clinicalSectionTitle}</span>
          </h3>
          {practitioner || member.practitionerId ? (
            <dl className="space-y-3 text-xs">
              <div className="flex items-center justify-between gap-3">
                <dt className="text-slate-500">{copy.profile.practitionerIdLabel}</dt>
                <dd className="font-bold text-[#1C3B2B]">
                  {practitioner?.name || member.practitionerId}
                </dd>
              </div>
              {practitioner && (
                <>
                  <div className="flex items-center justify-between gap-3">
                    <dt className="text-slate-500">{copy.profile.practitionerNameLabel}</dt>
                    <dd className="font-semibold text-slate-800">{practitioner.practitionerName}</dd>
                  </div>
                  <div className="flex items-center justify-between gap-3">
                    <dt className="text-slate-500">{copy.profile.departmentLabel}</dt>
                    <dd className="text-slate-700">
                      {practitioner.department || copy.profile.notProvided}
                    </dd>
                  </div>
                  <div className="flex items-center justify-between gap-3">
                    <dt className="text-slate-500">{copy.profile.practitionerStatusLabel}</dt>
                    <dd className="text-slate-700">
                      {practitioner.status || copy.profile.notProvided}
                    </dd>
                  </div>
                </>
              )}
            </dl>
          ) : (
            <p className="text-xs text-slate-500 py-2">{copy.profile.noPractitionerDescription}</p>
          )}
        </div>
      </div>

      {/* Frappe Roles */}
      <div className="bg-white rounded-2xl border border-slate-200/90 shadow-2xs p-5 space-y-3">
        <h3 className="text-sm font-bold text-slate-900 border-b border-slate-100 pb-3">
          {copy.profile.frappeRolesSectionTitle}
        </h3>
        {frappeRoles.length > 0 ? (
          <div className="flex flex-wrap gap-2">
            {frappeRoles.map((role) => (
              <Badge
                key={role}
                variant="outline"
                className="text-[11px] font-semibold border-slate-200 bg-[#F9F8F6] text-slate-700"
              >
                {role}
              </Badge>
            ))}
          </div>
        ) : (
          <p className="text-xs text-slate-500">{copy.profile.noFrappeRoles}</p>
        )}
      </div>

      {/* Effective Permissions */}
      <PermissionsCard
        groups={groups}
        activeCount={activeCount}
        overrideUpdatedAt={initialProfile.overrideUpdatedAt}
        overrideUpdatedBy={initialProfile.overrideUpdatedBy}
        copy={copy}
      />

      {/* Reused Edit Role & Overrides Dialog */}
      <EditStaffAccessDialog
        member={isEditOpen ? member : null}
        onOpenChange={(open) => setIsEditOpen(open)}
        rolePolicies={rolePolicies}
        actorRoleId={actorRoleId}
        actorPermissions={actorPermissions}
        locale={locale}
        onSaved={(updated) => {
          setMember((prev) => ({
            ...prev,
            roleId: updated.roleId,
            customGranted: updated.customGranted,
            customRevoked: updated.customRevoked,
          }));
          setFeedback({
            type: 'success',
            message: copy.feedback.roleUpdated(member.fullName),
          });
          router.refresh();
        }}
        onError={(message) => setFeedback({ type: 'error', message })}
      />

      {/* Reused Reset Password Dialog */}
      <ResetStaffPasswordDialog
        member={isResetOpen ? member : null}
        onOpenChange={(open) => setIsResetOpen(open)}
        locale={locale}
        onResetSuccess={(updatedMember) => {
          setFeedback({
            type: 'success',
            message: copy.feedback.passwordUpdated(updatedMember.fullName),
          });
        }}
      />
    </div>
  );
}
