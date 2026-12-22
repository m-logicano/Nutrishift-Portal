'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import {
  Activity,
  KeyRound,
  Pencil,
  Plus,
  ShieldCheck,
  Trash2,
  Users,
} from 'lucide-react';
import { getAiCopy, type AiCopyLocale } from '@/copy/ai';
import { deleteAIAccountAction, testAIAccountHealthAction } from '@/actions/ai';
import type { AIAccountDTO } from '@/modules/ai/domain/ai-account.types';
import type { AIProviderBlueprint } from '@/modules/ai/domain/ai-provider.types';
import {
  AIAccountFormDialog,
  type TenantOption,
} from '@/components/ai/AIAccountFormDialog';
import { AIAccountAssignmentsDialog } from '@/components/ai/AIAccountAssignmentsDialog';

interface AIAccountsVaultViewProps {
  readonly accounts: readonly AIAccountDTO[];
  readonly providers: readonly AIProviderBlueprint[];
  readonly tenants: readonly TenantOption[];
  readonly currentTenantId: string;
  readonly canManageAccounts: boolean;
  readonly canManageSharedVault: boolean;
  readonly locale: AiCopyLocale;
}

function getHealthBadgeClasses(status: AIAccountDTO['healthStatus']): string {
  switch (status) {
    case 'healthy':
      return 'bg-emerald-50 text-emerald-700 border-emerald-200';
    case 'degraded':
      return 'bg-amber-50 text-amber-700 border-amber-200';
    case 'failing':
      return 'bg-red-50 text-red-700 border-red-200';
    default:
      return 'bg-slate-100 text-slate-600 border-slate-200';
  }
}

export function AIAccountsVaultView({
  accounts,
  providers,
  tenants,
  currentTenantId,
  canManageAccounts,
  canManageSharedVault,
  locale,
}: AIAccountsVaultViewProps) {
  const router = useRouter();
  const copy = getAiCopy(locale);
  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState<AIAccountDTO | null>(null);
  const [assignAccount, setAssignAccount] = useState<AIAccountDTO | null>(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<{ ok: boolean; text: string } | null>(null);

  const providerById = new Map(providers.map((p) => [p.id, p]));

  function canWriteAccount(acct: AIAccountDTO): boolean {
    if (!canManageAccounts) return false;
    if (acct.ownershipScope === 'shared_assigned' || acct.ownershipScope === 'platform_global') {
      return canManageSharedVault;
    }
    return canManageSharedVault || acct.ownerTenantId === currentTenantId;
  }

  async function handleTest(accountId: string) {
    setBusyId(accountId);
    setFeedback(null);
    const res = await testAIAccountHealthAction(accountId);
    setBusyId(null);
    if (!res.success || !res.data) {
      setFeedback({ ok: false, text: res.error ?? copy.feedback.connectionFailed });
      return;
    }
    setFeedback({
      ok: res.data.ok,
      text: res.data.ok
        ? `${copy.feedback.connectionHealthy} (${res.data.latencyMs}ms)`
        : res.data.message || copy.feedback.connectionFailed,
    });
    router.refresh();
  }

  async function handleDelete(accountId: string) {
    setBusyId(accountId);
    setFeedback(null);
    const res = await deleteAIAccountAction(accountId);
    setBusyId(null);
    setConfirmDeleteId(null);
    if (!res.success) {
      setFeedback({ ok: false, text: res.error ?? copy.errors.unexpectedFailure });
      return;
    }
    setFeedback({ ok: true, text: copy.feedback.deleted });
    router.refresh();
  }

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 className="text-xl font-bold text-[#1C3B2B]">{copy.accountsPage.heading}</h2>
          <p className="text-sm text-slate-600 mt-1">{copy.accountsPage.description}</p>
        </div>
        {canManageAccounts && providers.length > 0 && (
          <button
            type="button"
            onClick={() => {
              setEditing(null);
              setFormOpen(true);
            }}
            className="inline-flex items-center gap-2 rounded-xl bg-[#1C3B2B] px-4 py-2.5 text-sm font-semibold text-white hover:bg-[#142c20] shadow-xs"
          >
            <Plus className="h-4 w-4" />
            {copy.accountsPage.addButton}
          </button>
        )}
      </div>

      {!canManageSharedVault && (
        <div className="flex items-center gap-2 rounded-xl border border-[#C59B48]/40 bg-[#F9F8F6] px-4 py-2.5 text-xs text-slate-700">
          <ShieldCheck className="h-4 w-4 text-[#C59B48] shrink-0" />
          <span>{copy.accountsPage.superAdminOnlyHint}</span>
        </div>
      )}

      {feedback && (
        <div
          className={`rounded-xl border px-4 py-3 text-sm ${
            feedback.ok
              ? 'border-emerald-200 bg-emerald-50 text-emerald-800'
              : 'border-red-200 bg-red-50 text-red-700'
          }`}
        >
          {feedback.text}
        </div>
      )}

      {accounts.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-10 text-center text-sm text-slate-500">
          {copy.accountsPage.emptyState}
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          {accounts.map((account) => {
            const provider = providerById.get(account.providerId);
            const writable = canWriteAccount(account);
            const inCooldown = Boolean(account.cooldownUntil && account.cooldownUntil > new Date().toISOString());

            return (
              <div
                key={account.id}
                className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs space-y-4"
              >
                <div className="flex items-start justify-between gap-3">
                  <div className="space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <KeyRound className="h-4 w-4 text-[#C59B48]" />
                      <h3 className="text-base font-bold text-slate-900">{account.accountName}</h3>
                    </div>
                    <p className="text-xs text-slate-500">
                      {provider
                        ? locale === 'en'
                          ? provider.displayName
                          : provider.displayNameAr
                        : account.providerId}{' '}
                      · {copy.ownershipScopes[account.ownershipScope]}
                      {account.ownerTenantId ? ` (${account.ownerTenantId})` : ''}
                    </p>
                  </div>

                  <div className="flex flex-wrap items-center gap-1.5">
                    <span
                      className={`rounded-full border px-2.5 py-0.5 text-[11px] font-semibold ${getHealthBadgeClasses(
                        account.healthStatus
                      )}`}
                    >
                      {copy.healthStatuses[account.healthStatus]}
                    </span>
                    {inCooldown && (
                      <span className="rounded-full bg-amber-100 px-2.5 py-0.5 text-[11px] font-semibold text-amber-800">
                        {copy.accountsPage.cooldownBadge}
                      </span>
                    )}
                  </div>
                </div>

                {account.lastHealthError && (
                  <p className="rounded-lg bg-red-50 border border-red-200 px-3 py-2 text-xs text-red-700">
                    {account.lastHealthError}
                  </p>
                )}

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 rounded-xl bg-[#F9F8F6] p-3 text-xs">
                  <div>
                    <p className="text-slate-500">{copy.accountsPage.hintsLabel}</p>
                    <div className="mt-1 space-y-0.5 font-mono text-[11px] text-slate-800">
                      {Object.entries(account.credentialHints).map(([k, v]) => (
                        <div key={k}>
                          <span className="text-slate-500">{k}:</span> {v}
                        </div>
                      ))}
                    </div>
                  </div>
                  <div className="space-y-1">
                    <p>
                      <span className="text-slate-500">{copy.accountsPage.priorityLabel}: </span>
                      <span className="font-bold text-slate-900">{account.priority}</span>
                    </p>
                    <p>
                      <span className="text-slate-500">{copy.accountsPage.limitsLabel}: </span>
                      <span className="font-semibold text-slate-800">
                        {account.dailyRequestLimit ?? '∞'} req/d · {account.dailyTokenLimit ?? '∞'} tok/d
                      </span>
                    </p>
                    {account.defaultModel && (
                      <p className="font-mono text-[11px] text-[#1C3B2B]">{account.defaultModel}</p>
                    )}
                  </div>
                </div>

                {writable && (
                  <div className="flex flex-wrap items-center gap-2 pt-1 border-t border-slate-100">
                    <button
                      type="button"
                      onClick={() => {
                        setEditing(account);
                        setFormOpen(true);
                      }}
                      className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 hover:border-[#1C3B2B] hover:text-[#1C3B2B]"
                    >
                      <Pencil className="h-3.5 w-3.5" />
                      {copy.accountsPage.editButton}
                    </button>

                    <button
                      type="button"
                      disabled={busyId === account.id}
                      onClick={() => handleTest(account.id)}
                      className="inline-flex items-center gap-1.5 rounded-lg border border-[#C59B48]/50 bg-white px-3 py-1.5 text-xs font-semibold text-[#1C3B2B] hover:bg-[#C59B48]/10 disabled:opacity-50"
                    >
                      <Activity className="h-3.5 w-3.5" />
                      {copy.accountsPage.testConnectionButton}
                    </button>

                    <button
                      type="button"
                      onClick={() => setAssignAccount(account)}
                      className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 hover:border-[#1C3B2B]"
                    >
                      <Users className="h-3.5 w-3.5" />
                      {copy.accountsPage.assignmentsButton}
                    </button>

                    {confirmDeleteId === account.id ? (
                      <div className="flex items-center gap-1.5 ml-auto">
                        <button
                          type="button"
                          disabled={busyId === account.id}
                          onClick={() => handleDelete(account.id)}
                          className="rounded-lg bg-red-600 px-2.5 py-1 text-xs font-semibold text-white hover:bg-red-700"
                        >
                          {copy.accountsPage.deleteButton}
                        </button>
                        <button
                          type="button"
                          onClick={() => setConfirmDeleteId(null)}
                          className="rounded-lg border border-slate-200 px-2.5 py-1 text-xs text-slate-600"
                        >
                          {copy.accountDialog.cancelButton}
                        </button>
                      </div>
                    ) : (
                      <button
                        type="button"
                        onClick={() => setConfirmDeleteId(account.id)}
                        className="ml-auto inline-flex items-center gap-1 rounded-lg border border-red-200 px-2.5 py-1.5 text-xs font-semibold text-red-600 hover:bg-red-50"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                        {copy.accountsPage.deleteButton}
                      </button>
                    )}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}

      <AIAccountFormDialog
        open={formOpen}
        onOpenChange={setFormOpen}
        account={editing}
        providers={providers}
        tenants={tenants}
        currentTenantId={currentTenantId}
        canManageSharedVault={canManageSharedVault}
        locale={locale}
        onSaved={() => {
          setFeedback({ ok: true, text: copy.feedback.saved });
          router.refresh();
        }}
      />

      <AIAccountAssignmentsDialog
        open={Boolean(assignAccount)}
        onOpenChange={(open) => {
          if (!open) setAssignAccount(null);
        }}
        account={assignAccount}
        tenants={tenants}
        currentTenantId={currentTenantId}
        canManageSharedVault={canManageSharedVault}
        locale={locale}
      />
    </div>
  );
}
