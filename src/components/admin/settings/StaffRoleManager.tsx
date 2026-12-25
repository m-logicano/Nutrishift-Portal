'use client';

import React, { useMemo, useState, useTransition } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import {
  AlertTriangle,
  CheckCircle2,
  Eye,
  Key,
  KeyRound,
  Lock,
  Power,
  Search,
  Shield,
  Stethoscope,
  UserPlus,
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { getStaffManagementCopy, type StaffCopyLocale } from '@/copy/staff-management';
import { startImpersonationAction } from '@/actions/impersonation';
import { toggleStaffActiveAction } from '@/modules/auth/application/staff-roles.action';
import { isStaffRoleId, type PermissionKey } from '@/config/permissions';
import { STAFF_MANAGEMENT_ROUTES } from '@/config/staff-management';
import { resolveStaffMemberCapabilities } from '@/modules/auth/domain/staff-access-ui';
import type { RolePoliciesRegistry } from '@/modules/auth/domain/permissions.types';
import type { PractitionerSummary, StaffUserItem } from '@/modules/auth/domain/staff-directory.types';
import { CreateStaffUserDialog } from './CreateStaffUserDialog';
import { ProvisionPortalAccountDialog } from './ProvisionPortalAccountDialog';
import { EditStaffAccessDialog } from './EditStaffAccessDialog';
import { ResetStaffPasswordDialog } from './ResetStaffPasswordDialog';

interface StaffRoleManagerProps {
  readonly initialStaff: StaffUserItem[];
  readonly rolePolicies: RolePoliciesRegistry;
  readonly unlinkedPractitioners: PractitionerSummary[];
  readonly currentUserEmail?: string;
  readonly actorRoleId?: string;
  readonly actorPermissions?: readonly PermissionKey[];
  readonly isImpersonating?: boolean;
  readonly locale?: StaffCopyLocale;
  readonly loadError?: string | null;
}

type StatusFilter = 'all' | 'active' | 'disabled';

export function StaffRoleManager({
  initialStaff,
  rolePolicies,
  unlinkedPractitioners,
  currentUserEmail,
  actorRoleId,
  actorPermissions,
  isImpersonating = false,
  locale = 'ar',
  loadError,
}: StaffRoleManagerProps): React.ReactElement {
  const router = useRouter();
  const copy = getStaffManagementCopy(locale);

  const [prevInitial, setPrevInitial] = useState(initialStaff);
  const [staffList, setStaffList] = useState<StaffUserItem[]>(initialStaff);
  if (prevInitial !== initialStaff) {
    setPrevInitial(initialStaff);
    setStaffList(initialStaff);
  }

  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<StatusFilter>('all');
  const [isPending, startTransition] = useTransition();
  const [feedback, setFeedback] = useState<{ type: 'success' | 'error'; message: string } | null>(
    null
  );

  const [isCreateStaffOpen, setIsCreateStaffOpen] = useState(false);
  const [isProvisionPortalOpen, setIsProvisionPortalOpen] = useState(false);
  const [editingMember, setEditingMember] = useState<StaffUserItem | null>(null);
  const [resettingMember, setResettingMember] = useState<StaffUserItem | null>(null);

  const filtered = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return staffList.filter((member) => {
      if (statusFilter === 'active' && !member.active) return false;
      if (statusFilter === 'disabled' && member.active) return false;
      if (!q) return true;
      return (
        member.fullName.toLowerCase().includes(q) ||
        member.email.toLowerCase().includes(q) ||
        (member.practitionerId || '').toLowerCase().includes(q)
      );
    });
  }, [staffList, searchQuery, statusFilter]);

  const handleStartImpersonate = (member: StaffUserItem): void => {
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
        setFeedback({
          type: 'error',
          message: res.error || copy.feedback.impersonationFailed,
        });
      }
    });
  };

  const handleToggleActive = (member: StaffUserItem): void => {
    const nextActive = !member.active;
    startTransition(async () => {
      const res = await toggleStaffActiveAction({
        userId: member.userId,
        active: nextActive,
      });
      if (res.success) {
        setStaffList((prev) =>
          prev.map((s) => (s.userId === member.userId ? { ...s, active: nextActive } : s))
        );
        setFeedback({
          type: 'success',
          message: copy.feedback.statusUpdated(member.fullName, nextActive),
        });
        router.refresh();
      } else {
        setFeedback({
          type: 'error',
          message: res.error || 'فشل في تحديث حالة الحساب',
        });
      }
    });
  };

  return (
    <div className="space-y-5" dir={locale === 'en' ? 'ltr' : 'rtl'}>
      {/* Action Header Bar */}
      <div className="bg-white p-4 rounded-2xl border border-slate-200/90 shadow-2xs flex flex-col lg:flex-row lg:items-center justify-between gap-3">
        <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2.5 flex-1">
          <div className="relative w-full sm:w-72">
            <Search className="w-4 h-4 text-slate-400 absolute start-3 top-2.5" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder={copy.roster.searchPlaceholder}
              className="w-full ps-9 pe-3 py-2 text-xs rounded-xl border border-slate-200 bg-slate-50 focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#1C3B2B]/20 focus:border-[#1C3B2B] transition"
            />
          </div>

          <div className="inline-flex rounded-xl border border-slate-200 bg-slate-50 p-0.5 self-start">
            {(['all', 'active', 'disabled'] as const).map((status) => {
              const label =
                status === 'all'
                  ? copy.roster.statusFilterAll
                  : status === 'active'
                  ? copy.roster.statusFilterActive
                  : copy.roster.statusFilterDisabled;
              const isSelected = statusFilter === status;
              return (
                <button
                  key={status}
                  type="button"
                  onClick={() => setStatusFilter(status)}
                  className={`px-3 py-1.5 rounded-lg text-[11px] font-bold transition cursor-pointer ${
                    isSelected
                      ? 'bg-[#1C3B2B] text-white shadow-2xs'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  {label}
                </button>
              );
            })}
          </div>

          <div className="text-xs text-slate-500 font-medium sm:ms-2">
            {copy.roster.totalStaffLabel}:{' '}
            <span className="font-bold text-slate-900">{filtered.length}</span>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Button
            type="button"
            variant="outline"
            onClick={() => setIsProvisionPortalOpen(true)}
            className="text-xs font-bold gap-1.5 border-[#C59B48] text-[#1C3B2B] hover:bg-[#F9F8F6] cursor-pointer"
          >
            <KeyRound className="w-3.5 h-3.5 text-[#C59B48]" />
            <span>{copy.header.provisionPatientBtn}</span>
          </Button>

          <Button
            type="button"
            onClick={() => setIsCreateStaffOpen(true)}
            className="text-xs font-bold gap-1.5 bg-[#1C3B2B] hover:bg-[#12251B] text-white cursor-pointer"
          >
            <UserPlus className="w-3.5 h-3.5 text-[#E7C67A]" />
            <span>{copy.header.addStaffBtn}</span>
          </Button>
        </div>
      </div>

      {/* Fail Loud Directory Load Alert */}
      {loadError && (
        <div
          role="alert"
          className="p-4 rounded-2xl border border-rose-200 bg-rose-50 text-rose-900 flex items-start gap-3 text-xs"
        >
          <AlertTriangle className="w-4 h-4 text-rose-600 shrink-0 mt-0.5" />
          <div className="space-y-0.5">
            <div className="font-extrabold">{copy.roster.loadErrorTitle}</div>
            <div className="text-rose-800 font-medium">{loadError}</div>
          </div>
        </div>
      )}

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

      {/* Staff Roster Table */}
      <div className="bg-white rounded-2xl border border-slate-200/90 shadow-2xs overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-start text-xs">
            <thead className="bg-slate-50/80 border-b border-slate-200 text-slate-600 font-bold">
              <tr>
                <th className="py-3 px-4 text-start">{copy.roster.memberCol}</th>
                <th className="py-3 px-4 text-start">{copy.roster.roleCol}</th>
                <th className="py-3 px-4 text-start">{copy.roster.practitionerCol}</th>
                <th className="py-3 px-4 text-start">{copy.roster.statusCol}</th>
                <th className="py-3 px-4 text-end">{copy.roster.actionsCol}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {filtered.length === 0 ? (
                <tr>
                  <td colSpan={5} className="py-8 px-4 text-center text-xs text-slate-500">
                    {copy.roster.emptySearch}
                  </td>
                </tr>
              ) : (
                filtered.map((member) => {
                  const {
                    isUnassigned,
                    roleTitle,
                    isAdmin,
                    isSelf,
                    isLocked,
                    canImpersonateTarget,
                    canModifyTarget,
                  } = resolveStaffMemberCapabilities({
                    member,
                    rolePolicies,
                    unassignedLabel: copy.roster.unassignedBadge,
                    currentUserEmail,
                    actorRoleId,
                    isImpersonating,
                  });
                  const profileHref = STAFF_MANAGEMENT_ROUTES.profile(member.userId);
                  const profileTitle = copy.roster.viewProfileTitle(member.fullName);

                  return (
                    <tr key={member.userId} className="hover:bg-slate-50/50 transition">
                      <td className="py-3.5 px-4">
                        <div className="flex items-center gap-2">
                          <Link
                            href={profileHref}
                            title={profileTitle}
                            className="font-bold text-slate-900 hover:text-emerald-700 hover:underline transition-colors cursor-pointer"
                          >
                            {member.fullName}
                          </Link>
                          {isLocked && (
                            <span className="inline-flex items-center gap-1 rounded-full bg-amber-50 border border-amber-200 px-2 py-0.5 text-[10px] font-bold text-amber-800">
                              <Lock className="w-2.5 h-2.5" />
                              <span>{copy.roster.protectedBadge}</span>
                            </span>
                          )}
                        </div>
                        <div className="text-[11px] text-slate-400 font-mono" dir="ltr">
                          {member.email}
                        </div>
                      </td>

                      <td className="py-3.5 px-4">
                        <div className="flex flex-wrap items-center gap-1.5">
                          <Badge
                            variant={isAdmin ? 'gold' : 'secondary'}
                            className={`text-[11px] px-2 py-0.5 font-bold ${
                              isUnassigned ? 'bg-amber-50 text-amber-800 border-amber-200' : ''
                            }`}
                          >
                            {roleTitle}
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
                      </td>

                      <td className="py-3.5 px-4">
                        {member.practitionerId ? (
                          <span className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-50 border border-emerald-200 px-2 py-1 text-[11px] font-bold text-[#1C3B2B]">
                            <Stethoscope className="w-3 h-3 text-emerald-700" />
                            <span>{member.practitionerId}</span>
                          </span>
                        ) : (
                          <span className="text-[11px] text-slate-400">
                            {copy.roster.noPractitionerLabel}
                          </span>
                        )}
                      </td>

                      <td className="py-3.5 px-4">
                        {member.active ? (
                          <div className="flex items-center gap-1.5 text-emerald-700">
                            <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse" />
                            <span className="font-semibold text-[11px]">{copy.roster.activeBadge}</span>
                          </div>
                        ) : (
                          <div className="flex items-center gap-1.5 text-slate-400">
                            <span className="w-2 h-2 rounded-full bg-slate-300" />
                            <span className="font-semibold text-[11px]">{copy.roster.disabledBadge}</span>
                          </div>
                        )}
                      </td>

                      <td className="py-3.5 px-4 text-end">
                        <div className="flex items-center justify-end gap-1.5 flex-wrap">
                          {canImpersonateTarget && (
                            <Button
                              variant="outline"
                              size="sm"
                              disabled={isPending}
                              onClick={() => handleStartImpersonate(member)}
                              className="text-xs gap-1 hover:border-amber-400 hover:bg-amber-50 hover:text-amber-900"
                            >
                              <Eye className="w-3.5 h-3.5 text-amber-600" />
                              <span>{copy.roster.impersonateBtn(roleTitle)}</span>
                            </Button>
                          )}

                          {canModifyTarget && (
                            <>
                              <Button
                                variant="ghost"
                                size="sm"
                                disabled={isPending}
                                onClick={() => setEditingMember(member)}
                                className="text-xs gap-1 text-[#1C3B2B] hover:bg-emerald-50"
                              >
                                <Shield className="w-3.5 h-3.5" />
                                <span>{copy.roster.editAccessBtn}</span>
                              </Button>

                              <Button
                                variant="ghost"
                                size="sm"
                                disabled={isPending}
                                onClick={() => setResettingMember(member)}
                                className="text-xs gap-1 text-slate-600 hover:bg-slate-100"
                              >
                                <Key className="w-3.5 h-3.5" />
                                <span>{copy.roster.resetPasswordBtn}</span>
                              </Button>

                              {!isSelf && (
                                <Button
                                  variant="ghost"
                                  size="sm"
                                  disabled={isPending}
                                  onClick={() => handleToggleActive(member)}
                                  className={`text-xs gap-1 ${
                                    member.active
                                      ? 'text-rose-600 hover:bg-rose-50'
                                      : 'text-emerald-700 hover:bg-emerald-50'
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
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Add Staff User Dialog */}
      <CreateStaffUserDialog
        open={isCreateStaffOpen}
        onOpenChange={setIsCreateStaffOpen}
        rolePolicies={rolePolicies}
        unlinkedPractitioners={unlinkedPractitioners}
        actorRoleId={actorRoleId}
        locale={locale}
        onCreated={(newMember) => {
          setStaffList((prev) => [...prev, newMember]);
          setFeedback({
            type: 'success',
            message: copy.feedback.staffCreated(newMember.fullName),
          });
          router.refresh();
        }}
      />

      {/* Provision Patient/Customer Portal Dialog */}
      <ProvisionPortalAccountDialog
        open={isProvisionPortalOpen}
        onOpenChange={setIsProvisionPortalOpen}
        locale={locale}
        onProvisioned={(result) => {
          setFeedback({
            type: 'success',
            message:
              result.actionTaken === 'password_reset'
                ? copy.feedback.portalPasswordReset(result.email)
                : copy.feedback.portalAccountProvisioned(result.email),
          });
        }}
      />

      {/* Edit Role & Overrides Dialog */}
      <EditStaffAccessDialog
        member={editingMember}
        onOpenChange={(open) => !open && setEditingMember(null)}
        rolePolicies={rolePolicies}
        actorRoleId={actorRoleId}
        actorPermissions={actorPermissions}
        locale={locale}
        onSaved={(updated) => {
          const targetName = editingMember?.fullName || updated.userId;
          setStaffList((prev) =>
            prev.map((s) =>
              s.userId === updated.userId
                ? {
                    ...s,
                    roleId: updated.roleId,
                    customGranted: updated.customGranted,
                    customRevoked: updated.customRevoked,
                  }
                : s
            )
          );
          setFeedback({
            type: 'success',
            message: copy.feedback.roleUpdated(targetName),
          });
          router.refresh();
        }}
        onError={(message) => setFeedback({ type: 'error', message })}
      />

      {/* Reset Staff Password Dialog */}
      <ResetStaffPasswordDialog
        member={resettingMember}
        onOpenChange={(open) => !open && setResettingMember(null)}
        locale={locale}
        onResetSuccess={(member) => {
          setFeedback({
            type: 'success',
            message: copy.feedback.passwordUpdated(member.fullName),
          });
        }}
      />
    </div>
  );
}
