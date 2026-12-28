'use client';

import React, { useMemo, useState, useTransition } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import {
  AlertTriangle,
  CheckCircle2,
  ExternalLink,
  GitMerge,
  Key,
  KeyRound,
  Power,
  Search,
  ShieldAlert,
  UserCheck,
  UserPlus,
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { getStaffManagementCopy, type StaffCopyLocale } from '@/copy/staff-management';
import type { PortalUserItem } from '@/modules/auth/domain/portal-directory.types';
import {
  resetPortalUserPasswordAction,
  togglePortalUserActiveAction,
  type ProvisionPortalAccountResult,
} from '@/modules/auth/application/portal-users.action';
import { ProvisionPortalAccountDialog } from '@/components/admin/settings/ProvisionPortalAccountDialog';
import { ResetStaffPasswordDialog } from '@/components/admin/settings/ResetStaffPasswordDialog';
import { MergePatientAccountDialog } from '@/components/admin/patients/MergePatientAccountDialog';
import type { OrphanLeadSearchItem } from '@/app/api/admin/patients/leads-search/route';

type StageFilter = 'all' | 'patient' | 'lead' | 'disabled';

export interface PortalUsersDirectoryViewProps {
  readonly initialUsers: PortalUserItem[];
  readonly loadError?: string | null;
  readonly locale?: StaffCopyLocale;
}

function matchesSearchQuery(user: PortalUserItem, query: string): boolean {
  if (!query) return true;
  const haystacks = [
    user.fullName,
    user.email,
    user.mobile,
    user.patientId,
    user.customerId,
    user.patientName,
    user.customerName,
  ];
  return haystacks.some((value) => (value || '').toLowerCase().includes(query));
}

function matchesStageFilter(user: PortalUserItem, filter: StageFilter): boolean {
  if (filter === 'disabled') return !user.active;
  if (filter === 'patient') return user.stage === 'patient';
  if (filter === 'lead') return user.stage === 'lead';
  return true;
}

function PortalUserStageBadges({
  user,
  copy,
}: {
  readonly user: PortalUserItem;
  readonly copy: ReturnType<typeof getStaffManagementCopy>;
}) {
  const dir = copy.portalUsersDirectory;
  return (
    <div className="flex flex-wrap items-center gap-1.5">
      {user.stage === 'patient' ? (
        <Badge
          variant="outline"
          className="text-[11px] font-bold border-emerald-200 bg-emerald-50 text-[#1C3B2B] gap-1"
        >
          <UserCheck className="w-3 h-3 text-emerald-700" />
          <span>{dir.patientBadge}</span>
        </Badge>
      ) : (
        <Badge
          variant="outline"
          className="text-[11px] font-bold border-slate-200 bg-slate-50 text-slate-700 gap-1"
        >
          <UserPlus className="w-3 h-3 text-slate-500" />
          <span>{dir.leadBadge}</span>
        </Badge>
      )}
      {user.misclassifiedSystemUser && (
        <Badge
          variant="outline"
          className="text-[11px] font-bold border-amber-300 bg-amber-50 text-amber-800 gap-1"
        >
          <ShieldAlert className="w-3 h-3 text-amber-700" />
          <span>{dir.misclassifiedBadge}</span>
        </Badge>
      )}
    </div>
  );
}

function PortalUserRow({
  user,
  copy,
  isPending,
  onResetPassword,
  onToggleActive,
  onMergeLead,
}: {
  readonly user: PortalUserItem;
  readonly copy: ReturnType<typeof getStaffManagementCopy>;
  readonly isPending: boolean;
  readonly onResetPassword: (user: PortalUserItem) => void;
  readonly onToggleActive: (user: PortalUserItem) => void;
  readonly onMergeLead: (user: PortalUserItem) => void;
}) {
  const dir = copy.portalUsersDirectory;
  const patientHref = user.patientId ? `/admin/patients/${encodeURIComponent(user.patientId)}` : null;

  return (
    <tr className="hover:bg-slate-50/70 transition-colors">
      <td className="px-4 py-3.5 align-top">
        <div className="font-bold text-slate-900 text-xs">{user.fullName}</div>
        <div className="text-[11px] text-slate-500 font-mono mt-0.5">{user.email}</div>
        {user.mobile && <div className="text-[11px] text-slate-500 font-mono mt-0.5">{user.mobile}</div>}
      </td>

      <td className="px-4 py-3.5 align-top">
        <PortalUserStageBadges user={user} copy={copy} />
      </td>

      <td className="px-4 py-3.5 align-top">
        <div className="flex flex-wrap items-center gap-1.5">
          {patientHref && user.patientId && (
            <Link
              href={patientHref}
              className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md border border-emerald-200 bg-emerald-50/80 text-[11px] font-mono font-bold text-[#1C3B2B] hover:bg-emerald-100 transition-colors"
            >
              <span>{user.patientId}</span>
              <ExternalLink className="w-3 h-3" />
            </Link>
          )}
          {user.customerId && (
            <span className="inline-flex items-center px-2 py-0.5 rounded-md border border-slate-200 bg-slate-50 text-[11px] font-mono font-medium text-slate-700">
              {user.customerId}
            </span>
          )}
        </div>
      </td>

      <td className="px-4 py-3.5 align-top">
        <Badge
          variant="outline"
          className={
            user.active
              ? 'text-[11px] font-bold border-emerald-200 bg-emerald-50 text-emerald-800'
              : 'text-[11px] font-bold border-rose-200 bg-rose-50 text-rose-800'
          }
        >
          {user.active ? copy.roster.activeBadge : copy.roster.disabledBadge}
        </Badge>
      </td>

      <td className="px-4 py-3.5 align-top">
        <div className="flex flex-wrap items-center gap-1.5">
          {patientHref && (
            <Link
              href={patientHref}
              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-emerald-200 bg-white text-[11px] font-bold text-[#1C3B2B] hover:bg-emerald-50 transition-colors"
            >
              <ExternalLink className="w-3 h-3" />
              <span>{dir.viewMedicalProfileBtn}</span>
            </Link>
          )}
          {user.stage === 'lead' && user.customerId && (
            <Button
              type="button"
              variant="outline"
              size="sm"
              disabled={isPending}
              onClick={() => onMergeLead(user)}
              className="h-7 px-2.5 text-[11px] font-bold gap-1 border-[#C59B48]/50 bg-[#C59B48]/10 text-[#1C3B2B] hover:bg-[#C59B48]/20 cursor-pointer"
            >
              <GitMerge className="w-3 h-3 text-[#9E7830]" />
              <span>{dir.linkMergeLeadBtn}</span>
            </Button>
          )}
          <Button
            type="button"
            variant="outline"
            size="sm"
            disabled={isPending}
            onClick={() => onResetPassword(user)}
            className="h-7 px-2.5 text-[11px] font-bold gap-1 border-slate-200 text-slate-700 hover:bg-slate-50 cursor-pointer"
          >
            <Key className="w-3 h-3" />
            <span>{copy.roster.resetPasswordBtn}</span>
          </Button>
          <Button
            type="button"
            variant="outline"
            size="sm"
            disabled={isPending}
            onClick={() => onToggleActive(user)}
            className={`h-7 px-2.5 text-[11px] font-bold gap-1 cursor-pointer ${
              user.active
                ? 'border-rose-200 text-rose-700 hover:bg-rose-50'
                : 'border-emerald-200 text-emerald-700 hover:bg-emerald-50'
            }`}
          >
            <Power className="w-3 h-3" />
            <span>{user.active ? copy.roster.disableAccountBtn : copy.roster.enableAccountBtn}</span>
          </Button>
        </div>
      </td>
    </tr>
  );
}

export function PortalUsersDirectoryView({
  initialUsers,
  loadError = null,
  locale = 'ar',
}: PortalUsersDirectoryViewProps) {
  const router = useRouter();
  const copy = getStaffManagementCopy(locale);
  const dir = copy.portalUsersDirectory;
  const [users, setUsers] = useState<PortalUserItem[]>(initialUsers);
  const [search, setSearch] = useState('');
  const [stageFilter, setStageFilter] = useState<StageFilter>('all');
  const [isProvisionOpen, setIsProvisionOpen] = useState(false);
  const [resetTarget, setResetTarget] = useState<PortalUserItem | null>(null);
  const [mergeLeadTarget, setMergeLeadTarget] = useState<OrphanLeadSearchItem | null>(null);
  const [feedback, setFeedback] = useState<{ type: 'success' | 'error'; message: string } | null>(null);
  const [isPending, startTransition] = useTransition();

  const filtered = useMemo(() => {
    const query = search.trim().toLowerCase();
    return users.filter(
      (user) => matchesStageFilter(user, stageFilter) && matchesSearchQuery(user, query)
    );
  }, [users, search, stageFilter]);

  const filterButtons: { readonly id: StageFilter; readonly label: string }[] = [
    { id: 'all', label: dir.stageAll },
    { id: 'patient', label: dir.stagePatient },
    { id: 'lead', label: dir.stageLead },
    { id: 'disabled', label: dir.stageDisabled },
  ];

  const handleToggleActive = (target: PortalUserItem) => {
    setFeedback(null);
    const nextActive = !target.active;
    startTransition(async () => {
      const res = await togglePortalUserActiveAction({ userId: target.userId, active: nextActive });
      if (!res.success) {
        setFeedback({ type: 'error', message: res.error || dir.loadErrorTitle });
        return;
      }
      setUsers((prev) =>
        prev.map((item) =>
          item.userId === target.userId
            ? { ...item, active: nextActive, userType: 'Website User', misclassifiedSystemUser: false }
            : item
        )
      );
      setFeedback({ type: 'success', message: copy.feedback.portalStatusUpdated(target.fullName, nextActive) });
      router.refresh();
    });
  };

  const handleProvisioned = (result: ProvisionPortalAccountResult) => {
    setFeedback({
      type: 'success',
      message:
        result.actionTaken === 'password_reset'
          ? copy.feedback.portalPasswordReset(result.email || '')
          : copy.feedback.portalAccountProvisioned(result.email || ''),
    });
    router.refresh();
  };

  const handleResetSuccess = (target: PortalUserItem) => {
    setFeedback({ type: 'success', message: copy.feedback.portalPasswordReset(target.email) });
    router.refresh();
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex flex-wrap items-center gap-2.5 flex-1">
          <div className="relative flex-1 min-w-[230px] max-w-sm">
            <Search className="w-4 h-4 text-slate-400 absolute start-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder={dir.searchPlaceholder}
              className="w-full ps-9 pe-3 py-2 text-xs rounded-xl border border-slate-200 bg-white focus:outline-none focus:ring-2 focus:ring-[#1C3B2B]/20 focus:border-[#1C3B2B]"
            />
          </div>

          <div className="inline-flex items-center rounded-xl border border-slate-200 bg-slate-50 p-1 gap-1">
            {filterButtons.map((btn) => (
              <button
                key={btn.id}
                type="button"
                onClick={() => setStageFilter(btn.id)}
                className={`px-3 py-1.5 rounded-lg text-[11px] font-bold transition cursor-pointer ${
                  stageFilter === btn.id
                    ? 'bg-[#1C3B2B] text-white shadow-2xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {btn.label}
              </button>
            ))}
          </div>

          <div className="text-xs text-slate-500 font-medium sm:ms-2">
            {dir.totalLabel}: <span className="font-bold text-slate-900">{filtered.length}</span>
          </div>
        </div>

        <Button
          type="button"
          onClick={() => setIsProvisionOpen(true)}
          className="text-xs font-bold gap-1.5 bg-[#1C3B2B] hover:bg-[#12251B] text-white cursor-pointer"
        >
          <KeyRound className="w-3.5 h-3.5 text-[#E7C67A]" />
          <span>{copy.header.provisionPatientBtn}</span>
        </Button>
      </div>

      {loadError && (
        <div
          role="alert"
          className="p-4 rounded-2xl border border-rose-200 bg-rose-50 text-rose-900 flex items-start gap-3 text-xs"
        >
          <AlertTriangle className="w-4 h-4 text-rose-600 shrink-0 mt-0.5" />
          <div className="space-y-0.5">
            <div className="font-extrabold">{dir.loadErrorTitle}</div>
            <div className="text-rose-800 font-medium">{loadError}</div>
          </div>
        </div>
      )}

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

      <div className="rounded-2xl border border-slate-200 bg-white overflow-hidden shadow-2xs">
        <div className="overflow-x-auto">
          <table className="w-full text-start border-collapse">
            <thead>
              <tr className="border-b border-slate-100 bg-slate-50/80 text-[11px] font-extrabold text-slate-600">
                <th className="px-4 py-3 text-start">{dir.userCol}</th>
                <th className="px-4 py-3 text-start">{dir.stageCol}</th>
                <th className="px-4 py-3 text-start">{dir.idsCol}</th>
                <th className="px-4 py-3 text-start">{dir.statusCol}</th>
                <th className="px-4 py-3 text-start">{dir.actionsCol}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {filtered.length === 0 ? (
                <tr>
                  <td colSpan={5} className="px-4 py-10 text-center text-xs text-slate-500 font-medium">
                    {dir.emptySearch}
                  </td>
                </tr>
              ) : (
                filtered.map((user) => (
                  <PortalUserRow
                    key={user.userId}
                    user={user}
                    copy={copy}
                    isPending={isPending}
                    onResetPassword={setResetTarget}
                    onToggleActive={handleToggleActive}
                    onMergeLead={(leadUser) => {
                      if (!leadUser.customerId) return;
                      setMergeLeadTarget({
                        customerId: leadUser.customerId,
                        customerName: leadUser.customerName || leadUser.fullName,
                        email: leadUser.email,
                        mobile: leadUser.mobile,
                      });
                    }}
                  />
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      <ProvisionPortalAccountDialog
        open={isProvisionOpen}
        onOpenChange={setIsProvisionOpen}
        onProvisioned={handleProvisioned}
        locale={locale}
      />

      <ResetStaffPasswordDialog
        member={resetTarget}
        onOpenChange={(open) => {
          if (!open) setResetTarget(null);
        }}
        onResetSuccess={handleResetSuccess}
        onSubmitReset={resetPortalUserPasswordAction}
        title={dir.resetPasswordTitle}
        locale={locale}
      />

      <MergePatientAccountDialog
        open={Boolean(mergeLeadTarget)}
        onOpenChange={(open) => {
          if (!open) setMergeLeadTarget(null);
        }}
        initialMode="absorb_lead"
        initialSourceLead={mergeLeadTarget}
        locale={locale}
        onMerged={(merged) => {
          setFeedback({
            type: 'success',
            message: copy.feedback.portalAccountProvisioned(merged.winningEmail || merged.targetPatientId),
          });
          setMergeLeadTarget(null);
          router.refresh();
        }}
      />
    </div>
  );
}
