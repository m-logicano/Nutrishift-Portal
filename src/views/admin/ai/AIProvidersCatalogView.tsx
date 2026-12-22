'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { Cpu, Pencil, Plus, Power, RefreshCw, Trash2 } from 'lucide-react';
import { getAiCopy, type AiCopyLocale } from '@/copy/ai';
import {
  deleteCustomAIProviderAction,
  syncAIProviderModelsAction,
  toggleAIProviderStatusAction,
} from '@/actions/ai';
import type { AIAccountDTO } from '@/modules/ai/domain/ai-account.types';
import type { AIProviderBlueprint } from '@/modules/ai/domain/ai-provider.types';
import { AIProviderBlueprintDialog } from '@/components/ai/AIProviderBlueprintDialog';

interface AIProvidersCatalogViewProps {
  readonly providers: readonly AIProviderBlueprint[];
  readonly accounts: readonly AIAccountDTO[];
  readonly canManageProviders: boolean;
  readonly locale: AiCopyLocale;
}

export function AIProvidersCatalogView({
  providers,
  accounts,
  canManageProviders,
  locale,
}: AIProvidersCatalogViewProps) {
  const router = useRouter();
  const copy = getAiCopy(locale);
  const [dialogOpen, setDialogOpen] = useState(false);
  const [editing, setEditing] = useState<AIProviderBlueprint | null>(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<{ ok: boolean; text: string } | null>(null);

  async function handleToggle(provider: AIProviderBlueprint) {
    setBusyId(provider.id);
    setFeedback(null);
    const res = await toggleAIProviderStatusAction(provider.id, !provider.isActive);
    setBusyId(null);
    if (!res.success) {
      setFeedback({ ok: false, text: res.error ?? copy.errors.unexpectedFailure });
      return;
    }
    setFeedback({ ok: true, text: copy.feedback.saved });
    router.refresh();
  }

  async function handleDelete(providerId: string) {
    setBusyId(providerId);
    setFeedback(null);
    const res = await deleteCustomAIProviderAction(providerId);
    setBusyId(null);
    setConfirmDeleteId(null);
    if (!res.success) {
      setFeedback({ ok: false, text: res.error ?? copy.errors.unexpectedFailure });
      return;
    }
    setFeedback({ ok: true, text: copy.feedback.deleted });
    router.refresh();
  }

  async function handleSyncModels(providerId: string) {
    const account = accounts.find((a) => a.providerId === providerId && a.isEnabled);
    if (!account) {
      setFeedback({ ok: false, text: copy.errors.noEligibleAccount });
      return;
    }
    setBusyId(providerId);
    setFeedback(null);
    const res = await syncAIProviderModelsAction(account.id);
    setBusyId(null);
    if (!res.success) {
      setFeedback({ ok: false, text: res.error ?? copy.errors.unexpectedFailure });
      return;
    }
    setFeedback({ ok: true, text: `${copy.feedback.modelsSynced} (${res.data?.length ?? 0})` });
    router.refresh();
  }

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 className="text-xl font-bold text-[#1C3B2B]">{copy.providersPage.heading}</h2>
          <p className="text-sm text-slate-600 mt-1">{copy.providersPage.description}</p>
        </div>
        {canManageProviders && (
          <button
            type="button"
            onClick={() => {
              setEditing(null);
              setDialogOpen(true);
            }}
            className="inline-flex items-center gap-2 rounded-xl bg-[#1C3B2B] px-4 py-2.5 text-sm font-semibold text-white hover:bg-[#142c20] shadow-xs"
          >
            <Plus className="h-4 w-4" />
            {copy.providersPage.addButton}
          </button>
        )}
      </div>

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

      {providers.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-10 text-center text-sm text-slate-500">
          {copy.providersPage.emptyState}
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          {providers.map((provider) => {
            const hasAccount = accounts.some((a) => a.providerId === provider.id && a.isEnabled);
            return (
              <div
                key={provider.id}
                className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs space-y-4"
              >
                <div className="flex items-start justify-between gap-3">
                  <div className="space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <Cpu className="h-4 w-4 text-[#C59B48]" />
                      <h3 className="text-base font-bold text-slate-900">
                        {locale === 'en' ? provider.displayName : provider.displayNameAr}
                      </h3>
                      <span className="rounded-md bg-[#F9F8F6] px-2 py-0.5 font-mono text-xs text-slate-600 border border-slate-200">
                        {provider.providerKey}
                      </span>
                    </div>
                    <p className="text-xs text-slate-500">
                      {copy.protocols[provider.protocolFamily]}
                    </p>
                  </div>

                  <div className="flex items-center gap-1.5">
                    <span
                      className={`rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${
                        provider.isBuiltIn
                          ? 'bg-[#C59B48]/15 text-[#8a6823]'
                          : 'bg-slate-100 text-slate-700'
                      }`}
                    >
                      {provider.isBuiltIn
                        ? copy.providersPage.builtInBadge
                        : copy.providersPage.customBadge}
                    </span>
                    <span
                      className={`rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${
                        provider.isActive
                          ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                          : 'bg-slate-100 text-slate-500'
                      }`}
                    >
                      {provider.isActive
                        ? copy.providersPage.activeLabel
                        : copy.providersPage.inactiveLabel}
                    </span>
                  </div>
                </div>

                {provider.description && (
                  <p className="text-xs text-slate-600">{provider.description}</p>
                )}

                <div className="flex flex-wrap gap-1.5">
                  {provider.capabilities.map((cap) => (
                    <span
                      key={cap}
                      className="rounded-lg bg-[#F9F8F6] border border-slate-200 px-2.5 py-1 text-[11px] font-medium text-slate-700"
                    >
                      {copy.capabilities[cap]}
                    </span>
                  ))}
                </div>

                <div className="grid grid-cols-2 gap-3 rounded-xl bg-[#F9F8F6] p-3 text-xs">
                  <div>
                    <span className="text-slate-500">{copy.providersPage.fieldsCountLabel}: </span>
                    <span className="font-bold text-slate-900">
                      {provider.credentialSchema.length}
                    </span>
                  </div>
                  <div>
                    <span className="text-slate-500">{copy.providersPage.modelsCountLabel}: </span>
                    <span className="font-bold text-slate-900">
                      {provider.availableModels.length}
                    </span>
                  </div>
                </div>

                {canManageProviders && (
                  <div className="flex flex-wrap items-center gap-2 pt-1 border-t border-slate-100">
                    <button
                      type="button"
                      onClick={() => {
                        setEditing(provider);
                        setDialogOpen(true);
                      }}
                      className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 hover:border-[#1C3B2B] hover:text-[#1C3B2B]"
                    >
                      <Pencil className="h-3.5 w-3.5" />
                      {copy.providersPage.editButton}
                    </button>

                    <button
                      type="button"
                      disabled={busyId === provider.id}
                      onClick={() => handleToggle(provider)}
                      className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-50"
                    >
                      <Power className="h-3.5 w-3.5" />
                      {provider.isActive
                        ? copy.providersPage.inactiveLabel
                        : copy.providersPage.activeLabel}
                    </button>

                    {hasAccount && (
                      <button
                        type="button"
                        disabled={busyId === provider.id}
                        onClick={() => handleSyncModels(provider.id)}
                        className="inline-flex items-center gap-1.5 rounded-lg border border-[#C59B48]/50 bg-white px-3 py-1.5 text-xs font-semibold text-[#1C3B2B] hover:bg-[#C59B48]/10 disabled:opacity-50"
                      >
                        <RefreshCw className="h-3.5 w-3.5" />
                        {copy.providersPage.syncModelsButton}
                      </button>
                    )}

                    {!provider.isBuiltIn && (
                      confirmDeleteId === provider.id ? (
                        <div className="flex items-center gap-1.5 ml-auto">
                          <button
                            type="button"
                            disabled={busyId === provider.id}
                            onClick={() => handleDelete(provider.id)}
                            className="rounded-lg bg-red-600 px-2.5 py-1 text-xs font-semibold text-white hover:bg-red-700"
                          >
                            {copy.providersPage.deleteButton}
                          </button>
                          <button
                            type="button"
                            onClick={() => setConfirmDeleteId(null)}
                            className="rounded-lg border border-slate-200 px-2.5 py-1 text-xs text-slate-600"
                          >
                            {copy.providerDialog.cancelButton}
                          </button>
                        </div>
                      ) : (
                        <button
                          type="button"
                          onClick={() => setConfirmDeleteId(provider.id)}
                          className="ml-auto inline-flex items-center gap-1 rounded-lg border border-red-200 px-2.5 py-1.5 text-xs font-semibold text-red-600 hover:bg-red-50"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                          {copy.providersPage.deleteButton}
                        </button>
                      )
                    )}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}

      <AIProviderBlueprintDialog
        open={dialogOpen}
        onOpenChange={setDialogOpen}
        provider={editing}
        locale={locale}
        onSaved={() => {
          setFeedback({ ok: true, text: copy.feedback.saved });
          router.refresh();
        }}
      />
    </div>
  );
}
