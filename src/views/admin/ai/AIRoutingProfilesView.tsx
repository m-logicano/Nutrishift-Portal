'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { GitBranch, Pencil, Plus, Trash2 } from 'lucide-react';
import { getAiCopy, type AiCopyLocale } from '@/copy/ai';
import { deleteAIRoutingProfileAction } from '@/actions/ai';
import type { AIAccountDTO } from '@/modules/ai/domain/ai-account.types';
import type { AIRoutingProfileDTO } from '@/modules/ai/domain/ai-profile.types';
import type { AIProviderBlueprint } from '@/modules/ai/domain/ai-provider.types';
import { AIRoutingProfileDialog } from '@/components/ai/AIRoutingProfileDialog';

interface AIRoutingProfilesViewProps {
  readonly profiles: readonly AIRoutingProfileDTO[];
  readonly providers: readonly AIProviderBlueprint[];
  readonly accounts: readonly AIAccountDTO[];
  readonly currentTenantId: string;
  readonly canManageProfiles: boolean;
  readonly canManageSharedVault: boolean;
  readonly locale: AiCopyLocale;
}

export function AIRoutingProfilesView({
  profiles,
  providers,
  accounts,
  currentTenantId,
  canManageProfiles,
  canManageSharedVault,
  locale,
}: AIRoutingProfilesViewProps) {
  const router = useRouter();
  const copy = getAiCopy(locale);
  const [dialogOpen, setDialogOpen] = useState(false);
  const [editing, setEditing] = useState<AIRoutingProfileDTO | null>(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<{ ok: boolean; text: string } | null>(null);

  const accountById = new Map(accounts.map((a) => [a.id, a]));
  const providerById = new Map(providers.map((p) => [p.id, p]));

  function canEditProfile(profile: AIRoutingProfileDTO): boolean {
    if (!canManageProfiles) return false;
    if (profile.tenantId === null) return canManageSharedVault;
    return canManageSharedVault || profile.tenantId === currentTenantId;
  }

  async function handleDelete(profileId: string) {
    setBusyId(profileId);
    setFeedback(null);
    const res = await deleteAIRoutingProfileAction(profileId);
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
          <h2 className="text-xl font-bold text-[#1C3B2B]">{copy.profilesPage.heading}</h2>
          <p className="text-sm text-slate-600 mt-1">{copy.profilesPage.description}</p>
        </div>
        {canManageProfiles && providers.length > 0 && (
          <button
            type="button"
            onClick={() => {
              setEditing(null);
              setDialogOpen(true);
            }}
            className="inline-flex items-center gap-2 rounded-xl bg-[#1C3B2B] px-4 py-2.5 text-sm font-semibold text-white hover:bg-[#142c20] shadow-xs"
          >
            <Plus className="h-4 w-4" />
            {copy.profilesPage.addButton}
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

      {profiles.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-10 text-center text-sm text-slate-500">
          {copy.profilesPage.emptyState}
        </div>
      ) : (
        <div className="space-y-4">
          {profiles.map((profile) => {
            const editable = canEditProfile(profile);
            return (
              <div
                key={profile.id}
                className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs space-y-4"
              >
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div className="space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <GitBranch className="h-4 w-4 text-[#C59B48]" />
                      <h3 className="text-base font-bold text-slate-900">
                        {locale === 'en'
                          ? profile.displayName
                          : (profile.displayNameAr || profile.displayName)}
                      </h3>
                      <span className="rounded-md bg-[#F9F8F6] border border-slate-200 px-2 py-0.5 font-mono text-xs text-slate-700">
                        {profile.profileKey}
                      </span>
                    </div>
                    <p className="text-xs text-slate-500">
                      {copy.profileCapabilities[profile.capability]} · Temp: {profile.temperature} ·
                      Timeout: {profile.timeoutMs}ms · Retries: {profile.maxRetries}
                    </p>
                  </div>

                  <span
                    className={`rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${
                      profile.tenantId === null
                        ? 'bg-[#C59B48]/15 text-[#8a6823]'
                        : 'bg-[#1C3B2B]/10 text-[#1C3B2B]'
                    }`}
                  >
                    {profile.tenantId === null
                      ? copy.profilesPage.platformBadge
                      : `${copy.profilesPage.tenantOverrideBadge} (${profile.tenantId})`}
                  </span>
                </div>

                <div className="space-y-2 rounded-xl bg-[#F9F8F6] p-3">
                  {profile.routes.map((route) => {
                    const prov = providerById.get(route.providerId);
                    const pinnedAcct = route.accountId ? accountById.get(route.accountId) : null;
                    return (
                      <div
                        key={route.id}
                        className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs"
                      >
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="rounded bg-[#1C3B2B] px-1.5 py-0.5 font-bold text-white">
                            {copy.profilesPage.routeOrderLabel} #{route.routeOrder}
                          </span>
                          <span className="font-semibold text-slate-900">
                            {prov
                              ? locale === 'en'
                                ? prov.displayName
                                : prov.displayNameAr
                              : route.providerKey}
                          </span>
                          <span className="font-mono text-[#1C3B2B]">{route.modelName}</span>
                        </div>
                        <span className="text-slate-500">
                          {pinnedAcct
                            ? `${copy.profilesPage.pinnedAccountLabel}: ${pinnedAcct.accountName}`
                            : copy.profilesPage.dynamicAccountLabel}
                        </span>
                      </div>
                    );
                  })}
                </div>

                {editable && (
                  <div className="flex flex-wrap items-center gap-2 pt-1 border-t border-slate-100">
                    <button
                      type="button"
                      onClick={() => {
                        setEditing(profile);
                        setDialogOpen(true);
                      }}
                      className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 hover:border-[#1C3B2B] hover:text-[#1C3B2B]"
                    >
                      <Pencil className="h-3.5 w-3.5" />
                      {copy.profilesPage.editButton}
                    </button>

                    {confirmDeleteId === profile.id ? (
                      <div className="flex items-center gap-1.5 ml-auto">
                        <button
                          type="button"
                          disabled={busyId === profile.id}
                          onClick={() => handleDelete(profile.id)}
                          className="rounded-lg bg-red-600 px-2.5 py-1 text-xs font-semibold text-white hover:bg-red-700"
                        >
                          {copy.profilesPage.deleteButton}
                        </button>
                        <button
                          type="button"
                          onClick={() => setConfirmDeleteId(null)}
                          className="rounded-lg border border-slate-200 px-2.5 py-1 text-xs text-slate-600"
                        >
                          {copy.profileDialog.cancelButton}
                        </button>
                      </div>
                    ) : (
                      <button
                        type="button"
                        onClick={() => setConfirmDeleteId(profile.id)}
                        className="ml-auto inline-flex items-center gap-1 rounded-lg border border-red-200 px-2.5 py-1.5 text-xs font-semibold text-red-600 hover:bg-red-50"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                        {copy.profilesPage.deleteButton}
                      </button>
                    )}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}

      <AIRoutingProfileDialog
        open={dialogOpen}
        onOpenChange={setDialogOpen}
        profile={editing}
        providers={providers}
        accounts={accounts}
        currentTenantId={currentTenantId}
        canManageSharedVault={canManageSharedVault}
        locale={locale}
        onSaved={() => {
          setFeedback({ ok: true, text: copy.feedback.saved });
          router.refresh();
        }}
      />
    </div>
  );
}
