'use client';

import { useCallback, useEffect, useState } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { Building2, Trash2, Users } from 'lucide-react';
import { AI_CONFIG } from '@/config/ai';
import { getAiCopy, type AiCopyLocale } from '@/copy/ai';
import { formatZodError } from '@/lib/validation/zod-error';
import {
  deleteAIAccountTenantAssignmentAction,
  grantAIUserAccountAccessAction,
  revokeAIUserAccountAccessAction,
  upsertAIAccountTenantAssignmentAction,
} from '@/actions/ai';
import type {
  AIAccountAssignmentDTO,
  AIAccountDTO,
  AIUserAccountAccessDTO,
} from '@/modules/ai/domain/ai-account.types';
import type { TenantOption } from './AIAccountFormDialog';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';

const TenantAssignFormSchema = z.object({
  tenantId: z.string().trim().min(1),
  priority: z.number().int().min(1).max(10_000),
  allowedModelsCsv: z.string().optional(),
  dailyRequestLimit: z.string().optional(),
  dailyTokenLimit: z.string().optional(),
  monthlyTokenLimit: z.string().optional(),
});

const UserAccessFormSchema = z.object({
  userId: z.string().trim().min(1),
  dailyTokenLimit: z.string().optional(),
  monthlyTokenLimit: z.string().optional(),
});

type TenantAssignValues = z.infer<typeof TenantAssignFormSchema>;
type UserAccessValues = z.infer<typeof UserAccessFormSchema>;

function parseOptInt(val?: string): number | null {
  const t = val?.trim();
  if (!t) return null;
  const n = Number(t);
  return Number.isInteger(n) && n > 0 ? n : null;
}

interface AIAccountAssignmentsDialogProps {
  readonly open: boolean;
  readonly onOpenChange: (open: boolean) => void;
  readonly account: AIAccountDTO | null;
  readonly tenants: readonly TenantOption[];
  readonly currentTenantId: string;
  readonly canManageSharedVault: boolean;
  readonly locale: AiCopyLocale;
}

export function AIAccountAssignmentsDialog({
  open,
  onOpenChange,
  account,
  tenants,
  currentTenantId,
  canManageSharedVault,
  locale,
}: AIAccountAssignmentsDialogProps) {
  const copy = getAiCopy(locale);
  const canAssignTenants = canManageSharedVault && account?.ownershipScope === 'shared_assigned';
  const [userSelectedSection, setUserSelectedSection] = useState<'tenants' | 'users' | null>(null);
  const section: 'tenants' | 'users' = !canAssignTenants
    ? 'users'
    : (userSelectedSection ?? 'tenants');
  const [assignments, setAssignments] = useState<readonly AIAccountAssignmentDTO[]>([]);
  const [userAccess, setUserAccess] = useState<readonly AIUserAccountAccessDTO[]>([]);
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const tenantForm = useForm<TenantAssignValues>({
    resolver: zodResolver(TenantAssignFormSchema),
    defaultValues: {
      tenantId: tenants[0]?.id ?? currentTenantId,
      priority: AI_CONFIG.execution.defaultPriority,
    },
  });

  const userForm = useForm<UserAccessValues>({
    resolver: zodResolver(UserAccessFormSchema),
    defaultValues: { userId: '' },
  });

  const refreshLists = useCallback(async () => {
    if (!account) return;
    setLoading(true);
    setErrorMsg(null);
    try {
      const requests: Promise<void>[] = [];
      if (canAssignTenants) {
        requests.push(
          fetch(AI_CONFIG.api.accountsAssignments(account.id))
            .then((r) => r.json())
            .then((data: { assignments?: AIAccountAssignmentDTO[]; error?: string }) => {
              if (data.error) throw new Error(data.error);
              setAssignments(data.assignments ?? []);
            })
        );
      }
      requests.push(
        fetch(
          `${AI_CONFIG.api.accountsUserAccess(account.id)}?tenantId=${encodeURIComponent(currentTenantId)}`
        )
          .then((r) => r.json())
          .then((data: { userAccess?: AIUserAccountAccessDTO[]; error?: string }) => {
            if (data.error) throw new Error(data.error);
            setUserAccess(data.userAccess ?? []);
          })
      );
      await Promise.all(requests);
    } catch (error) {
      setErrorMsg(formatZodError(error, copy.errors.unexpectedFailure));
    } finally {
      setLoading(false);
    }
  }, [account, canAssignTenants, currentTenantId, copy.errors.unexpectedFailure]);

  useEffect(() => {
    if (!open || !account) return;
    let active = true;
    const load = async () => {
      try {
        const requests: Promise<void>[] = [];
        if (canAssignTenants) {
          requests.push(
            fetch(AI_CONFIG.api.accountsAssignments(account.id))
              .then((r) => r.json())
              .then((data: { assignments?: AIAccountAssignmentDTO[]; error?: string }) => {
                if (data.error) throw new Error(data.error);
                if (active) setAssignments(data.assignments ?? []);
              })
          );
        }
        requests.push(
          fetch(
            `${AI_CONFIG.api.accountsUserAccess(account.id)}?tenantId=${encodeURIComponent(currentTenantId)}`
          )
            .then((r) => r.json())
            .then((data: { userAccess?: AIUserAccountAccessDTO[]; error?: string }) => {
              if (data.error) throw new Error(data.error);
              if (active) setUserAccess(data.userAccess ?? []);
            })
        );
        await Promise.all(requests);
      } catch (error) {
        if (active) setErrorMsg(formatZodError(error, copy.errors.unexpectedFailure));
      }
    };
    void load();
    return () => {
      active = false;
    };
  }, [open, account, canAssignTenants, currentTenantId, copy.errors.unexpectedFailure]);

  async function onSaveTenantAssignment(values: TenantAssignValues) {
    if (!account) return;
    setErrorMsg(null);
    const allowedModels = values.allowedModelsCsv
      ?.split(',')
      .map((s) => s.trim())
      .filter(Boolean);
    const res = await upsertAIAccountTenantAssignmentAction({
      accountId: account.id,
      tenantId: values.tenantId,
      priority: values.priority,
      allowedModels: allowedModels?.length ? allowedModels : null,
      dailyRequestLimit: parseOptInt(values.dailyRequestLimit),
      dailyTokenLimit: parseOptInt(values.dailyTokenLimit),
      monthlyTokenLimit: parseOptInt(values.monthlyTokenLimit),
      isEnabled: true,
    });
    if (!res.success) {
      setErrorMsg(res.error ?? copy.errors.unexpectedFailure);
      return;
    }
    await refreshLists();
  }

  async function onRevokeTenant(tenantId: string) {
    if (!account) return;
    const res = await deleteAIAccountTenantAssignmentAction(account.id, tenantId);
    if (!res.success) setErrorMsg(res.error ?? copy.errors.unexpectedFailure);
    await refreshLists();
  }

  async function onGrantUser(values: UserAccessValues) {
    if (!account) return;
    setErrorMsg(null);
    const res = await grantAIUserAccountAccessAction({
      accountId: account.id,
      tenantId: currentTenantId,
      userId: values.userId,
      isEnabled: true,
      dailyTokenLimit: parseOptInt(values.dailyTokenLimit),
      monthlyTokenLimit: parseOptInt(values.monthlyTokenLimit),
    });
    if (!res.success) {
      setErrorMsg(res.error ?? copy.errors.unexpectedFailure);
      return;
    }
    userForm.reset({ userId: '', dailyTokenLimit: '', monthlyTokenLimit: '' });
    await refreshLists();
  }

  async function onRevokeUser(userId: string) {
    if (!account) return;
    const res = await revokeAIUserAccountAccessAction(account.id, currentTenantId, userId);
    if (!res.success) setErrorMsg(res.error ?? copy.errors.unexpectedFailure);
    await refreshLists();
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-2xl bg-white border-slate-200 text-slate-900">
        <DialogHeader>
          <DialogTitle className="text-[#1C3B2B]">
            {copy.assignmentsDialog.title} — {account?.accountName}
          </DialogTitle>
          <DialogDescription>{copy.assignmentsDialog.subtitle}</DialogDescription>
        </DialogHeader>

        {errorMsg && (
          <div className="rounded-xl border border-red-200 bg-red-50 px-3.5 py-2.5 text-xs text-red-700">
            {errorMsg}
          </div>
        )}

        <div className="flex gap-2 border-b border-slate-200 pb-2">
          {canAssignTenants && (
            <button
              type="button"
              onClick={() => setUserSelectedSection('tenants')}
              className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold ${
                section === 'tenants'
                  ? 'bg-[#1C3B2B] text-white'
                  : 'bg-[#F9F8F6] text-slate-700 hover:text-[#1C3B2B]'
              }`}
            >
              <Building2 className="h-3.5 w-3.5" />
              {copy.assignmentsDialog.tenantTab}
            </button>
          )}
          <button
            type="button"
            onClick={() => setUserSelectedSection('users')}
            className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold ${
              section === 'users'
                ? 'bg-[#1C3B2B] text-white'
                : 'bg-[#F9F8F6] text-slate-700 hover:text-[#1C3B2B]'
            }`}
          >
            <Users className="h-3.5 w-3.5" />
            {copy.assignmentsDialog.userAccessTab}
          </button>
        </div>

        {section === 'tenants' && canAssignTenants ? (
          <div className="space-y-4">
            <form
              onSubmit={tenantForm.handleSubmit(onSaveTenantAssignment)}
              className="grid grid-cols-1 sm:grid-cols-3 gap-3 rounded-xl border border-slate-200 bg-[#F9F8F6] p-3.5"
            >
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  {copy.assignmentsDialog.selectTenantLabel}
                </label>
                <select
                  {...tenantForm.register('tenantId')}
                  className="w-full rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs"
                >
                  {tenants.map((t) => (
                    <option key={t.id} value={t.id}>
                      {t.name} ({t.id})
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  {copy.assignmentsDialog.priorityLabel}
                </label>
                <input
                  type="number"
                  {...tenantForm.register('priority', { valueAsNumber: true })}
                  className="w-full rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  {copy.assignmentsDialog.dailyRequestLimitLabel}
                </label>
                <input
                  type="number"
                  {...tenantForm.register('dailyRequestLimit')}
                  className="w-full rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  {copy.assignmentsDialog.dailyTokenLimitLabel}
                </label>
                <input
                  type="number"
                  {...tenantForm.register('dailyTokenLimit')}
                  className="w-full rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  {copy.assignmentsDialog.monthlyTokenLimitLabel}
                </label>
                <input
                  type="number"
                  {...tenantForm.register('monthlyTokenLimit')}
                  className="w-full rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs"
                />
              </div>
              <div className="flex items-end">
                <button
                  type="submit"
                  className="w-full rounded-lg bg-[#1C3B2B] px-3 py-2 text-xs font-semibold text-white hover:bg-[#142c20]"
                >
                  {copy.assignmentsDialog.addOrUpdateButton}
                </button>
              </div>
            </form>

            {loading ? (
              <p className="text-xs text-slate-500">{copy.assignmentsDialog.loadingLabel}</p>
            ) : assignments.length === 0 ? (
              <p className="text-xs text-slate-500">{copy.assignmentsDialog.emptyAssignments}</p>
            ) : (
              <div className="divide-y divide-slate-200 rounded-xl border border-slate-200">
                {assignments.map((row) => (
                  <div key={row.id} className="flex items-center justify-between px-3.5 py-2.5 text-xs">
                    <div>
                      <p className="font-semibold text-slate-900">{row.tenantId}</p>
                      <p className="text-slate-500">
                        {copy.assignmentsDialog.priorityShort}: {row.priority} ·{' '}
                        {copy.assignmentsDialog.reqDayShort}: {row.dailyRequestLimit ?? '∞'} ·{' '}
                        {copy.assignmentsDialog.tokDayShort}: {row.dailyTokenLimit ?? '∞'}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => onRevokeTenant(row.tenantId)}
                      className="inline-flex items-center gap-1 rounded-lg border border-red-200 px-2.5 py-1 text-red-600 hover:bg-red-50"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                      {copy.assignmentsDialog.revokeButton}
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>
        ) : (
          <div className="space-y-4">
            <form
              onSubmit={userForm.handleSubmit(onGrantUser)}
              className="grid grid-cols-1 sm:grid-cols-4 gap-3 rounded-xl border border-slate-200 bg-[#F9F8F6] p-3.5"
            >
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  {copy.assignmentsDialog.userIdLabel}
                </label>
                <input
                  {...userForm.register('userId')}
                  className="w-full rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  {copy.assignmentsDialog.dailyTokenLimitLabel}
                </label>
                <input
                  type="number"
                  {...userForm.register('dailyTokenLimit')}
                  className="w-full rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  {copy.assignmentsDialog.monthlyTokenLimitLabel}
                </label>
                <input
                  type="number"
                  {...userForm.register('monthlyTokenLimit')}
                  className="w-full rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs"
                />
              </div>
              <div className="flex items-end">
                <button
                  type="submit"
                  className="w-full rounded-lg bg-[#1C3B2B] px-3 py-2 text-xs font-semibold text-white hover:bg-[#142c20]"
                >
                  {copy.assignmentsDialog.grantUserButton}
                </button>
              </div>
            </form>

            {loading ? (
              <p className="text-xs text-slate-500">{copy.assignmentsDialog.loadingLabel}</p>
            ) : userAccess.length === 0 ? (
              <p className="text-xs text-slate-500">{copy.assignmentsDialog.emptyUserAccess}</p>
            ) : (
              <div className="divide-y divide-slate-200 rounded-xl border border-slate-200">
                {userAccess.map((row) => (
                  <div key={row.id} className="flex items-center justify-between px-3.5 py-2.5 text-xs">
                    <div>
                      <p className="font-semibold text-slate-900">{row.userId}</p>
                      <p className="text-slate-500">
                        {copy.assignmentsDialog.tokDayShort}: {row.dailyTokenLimit ?? '∞'} ·{' '}
                        {copy.assignmentsDialog.tokMonthShort}: {row.monthlyTokenLimit ?? '∞'}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => onRevokeUser(row.userId)}
                      className="inline-flex items-center gap-1 rounded-lg border border-red-200 px-2.5 py-1 text-red-600 hover:bg-red-50"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                      {copy.assignmentsDialog.revokeButton}
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        <DialogFooter>
          <button
            type="button"
            onClick={() => onOpenChange(false)}
            className="rounded-xl border border-slate-200 bg-white px-4 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-50"
          >
            {copy.assignmentsDialog.closeButton}
          </button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
