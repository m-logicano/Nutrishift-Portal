'use client';

import { useEffect, useState } from 'react';
import { useFieldArray, useForm, useWatch } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { ArrowDown, ArrowUp, Plus, Trash2 } from 'lucide-react';
import { AI_CONFIG, AI_PROFILE_CAPABILITIES } from '@/config/ai';
import { getAiCopy, type AiCopyLocale } from '@/copy/ai';
import { formatZodError } from '@/lib/validation/zod-error';
import { saveAIRoutingProfileAction } from '@/actions/ai';
import type { AIAccountDTO } from '@/modules/ai/domain/ai-account.types';
import type { AIRoutingProfileDTO } from '@/modules/ai/domain/ai-profile.types';
import type { AIProviderBlueprint } from '@/modules/ai/domain/ai-provider.types';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';

const RouteRowSchema = z.object({
  providerId: z.string().trim().min(1, 'Provider required'),
  accountId: z.string().optional(),
  modelName: z.string().trim().min(1, 'Model name required'),
  isEnabled: z.boolean(),
});

const ProfileFormSchema = z.object({
  scopeMode: z.enum(['platform', 'tenant']),
  profileKey: z
    .string()
    .trim()
    .regex(/^[a-z0-9_-]{2,80}$/, 'Use lowercase letters, digits, hyphens, or underscores'),
  displayName: z.string().trim().min(1, 'English name is required').max(140),
  displayNameAr: z.string().max(140).optional(),
  capability: z.enum(AI_PROFILE_CAPABILITIES),
  systemPrompt: z.string().max(12_000).optional(),
  temperature: z.number().min(0).max(2),
  maxOutputTokens: z.string().optional(),
  timeoutMs: z.number().int().min(1_000).max(180_000),
  maxRetries: z.number().int().min(0).max(5),
  isActive: z.boolean(),
  routes: z.array(RouteRowSchema).min(1, 'Add at least one execution route'),
});

type ProfileFormValues = z.infer<typeof ProfileFormSchema>;

interface AIRoutingProfileDialogProps {
  readonly open: boolean;
  readonly onOpenChange: (open: boolean) => void;
  readonly profile: AIRoutingProfileDTO | null;
  readonly providers: readonly AIProviderBlueprint[];
  readonly accounts: readonly AIAccountDTO[];
  readonly currentTenantId: string;
  readonly canManageSharedVault: boolean;
  readonly locale: AiCopyLocale;
  readonly onSaved: () => void;
}

function buildDefaults(
  profile: AIRoutingProfileDTO | null,
  providers: readonly AIProviderBlueprint[],
  canManageSharedVault: boolean
): ProfileFormValues {
  const firstProvider = providers[0];
  const firstModel = firstProvider?.availableModels[0]?.modelId ?? '';

  if (!profile) {
    return {
      scopeMode: canManageSharedVault ? 'platform' : 'tenant',
      profileKey: '',
      displayName: '',
      displayNameAr: '',
      capability: 'text_completion',
      systemPrompt: '',
      temperature: AI_CONFIG.execution.defaultTemperature,
      maxOutputTokens: '',
      timeoutMs: AI_CONFIG.execution.defaultTimeoutMs,
      maxRetries: AI_CONFIG.execution.defaultMaxTransientRetries,
      isActive: true,
      routes: [
        {
          providerId: firstProvider?.id ?? '',
          accountId: '',
          modelName: firstModel,
          isEnabled: true,
        },
      ],
    };
  }

  return {
    scopeMode: profile.tenantId === null ? 'platform' : 'tenant',
    profileKey: profile.profileKey,
    displayName: profile.displayName,
    displayNameAr: profile.displayNameAr ?? '',
    capability: profile.capability,
    systemPrompt: profile.systemPrompt ?? '',
    temperature: profile.temperature,
    maxOutputTokens: profile.maxOutputTokens ? String(profile.maxOutputTokens) : '',
    timeoutMs: profile.timeoutMs,
    maxRetries: profile.maxRetries,
    isActive: profile.isActive,
    routes: profile.routes.map((r) => ({
      providerId: r.providerId,
      accountId: r.accountId ?? '',
      modelName: r.modelName,
      isEnabled: r.isEnabled,
    })),
  };
}

export function AIRoutingProfileDialog({
  open,
  onOpenChange,
  profile,
  providers,
  accounts,
  currentTenantId,
  canManageSharedVault,
  locale,
  onSaved,
}: AIRoutingProfileDialogProps) {
  const copy = getAiCopy(locale);
  const [serverError, setServerError] = useState<string | null>(null);

  const form = useForm<ProfileFormValues>({
    resolver: zodResolver(ProfileFormSchema),
    defaultValues: buildDefaults(profile, providers, canManageSharedVault),
  });

  const { fields, append, remove, swap } = useFieldArray({
    control: form.control,
    name: 'routes',
  });

  useEffect(() => {
    if (open) {
      form.reset(buildDefaults(profile, providers, canManageSharedVault));
    }
  }, [open, profile, providers, canManageSharedVault, form]);

  function handleOpenChange(nextOpen: boolean) {
    if (!nextOpen) {
      setServerError(null);
    }
    onOpenChange(nextOpen);
  }

  const watchedRoutes = useWatch({ control: form.control, name: 'routes' }) ?? [];

  async function onSubmit(values: ProfileFormValues) {
    setServerError(null);
    const maxTokensNum = values.maxOutputTokens?.trim() ? Number(values.maxOutputTokens) : null;
    const res = await saveAIRoutingProfileAction({
      id: profile?.id,
      tenantId: values.scopeMode === 'platform' && canManageSharedVault ? null : currentTenantId,
      profileKey: values.profileKey,
      displayName: values.displayName,
      displayNameAr: values.displayNameAr?.trim() || null,
      capability: values.capability,
      systemPrompt: values.systemPrompt?.trim() || null,
      temperature: values.temperature,
      maxOutputTokens: maxTokensNum && Number.isInteger(maxTokensNum) ? maxTokensNum : null,
      timeoutMs: values.timeoutMs,
      maxRetries: values.maxRetries,
      isActive: values.isActive,
      routes: values.routes.map((r, idx) => ({
        routeOrder: idx + 1,
        providerId: r.providerId,
        accountId: r.accountId?.trim() || null,
        modelName: r.modelName,
        isEnabled: r.isEnabled,
      })),
    });

    if (!res.success) {
      setServerError(formatZodError(res.error, copy.errors.unexpectedFailure));
      return;
    }
    handleOpenChange(false);
    onSaved();
  }

  return (
    <Dialog open={open} onOpenChange={handleOpenChange}>
      <DialogContent className="max-w-3xl bg-white border-slate-200 text-slate-900">
        <DialogHeader>
          <DialogTitle className="text-[#1C3B2B]">
            {profile ? copy.profileDialog.editTitle : copy.profileDialog.createTitle}
          </DialogTitle>
          <DialogDescription>{copy.profilesPage.description}</DialogDescription>
        </DialogHeader>

        <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-4">
          {serverError && (
            <div className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
              {serverError}
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                {copy.profileDialog.profileKeyLabel}
              </label>
              <input
                {...form.register('profileKey')}
                placeholder="clinical_consultation"
                className="w-full rounded-xl border border-slate-200 bg-[#F9F8F6] px-3 py-2 text-sm font-mono"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                {copy.profileDialog.capabilityLabel}
              </label>
              <select
                {...form.register('capability')}
                className="w-full rounded-xl border border-slate-200 bg-[#F9F8F6] px-3 py-2 text-sm"
              >
                {AI_PROFILE_CAPABILITIES.map((cap) => (
                  <option key={cap} value={cap}>
                    {copy.profileCapabilities[cap]}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                {copy.profileDialog.displayNameEnLabel}
              </label>
              <input
                {...form.register('displayName')}
                className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                {copy.profileDialog.displayNameArLabel}
              </label>
              <input
                {...form.register('displayNameAr')}
                className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm"
              />
            </div>
          </div>

          {canManageSharedVault && (
            <div className="flex gap-4 text-xs font-semibold text-slate-700">
              <label className="inline-flex items-center gap-1.5">
                <input type="radio" value="platform" {...form.register('scopeMode')} />
                <span>{copy.profilesPage.platformBadge}</span>
              </label>
              <label className="inline-flex items-center gap-1.5">
                <input type="radio" value="tenant" {...form.register('scopeMode')} />
                <span>
                  {copy.profilesPage.tenantOverrideBadge} ({currentTenantId})
                </span>
              </label>
            </div>
          )}

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              {copy.profileDialog.systemPromptLabel}
            </label>
            <textarea
              {...form.register('systemPrompt')}
              rows={3}
              className="w-full rounded-xl border border-slate-200 bg-[#F9F8F6] p-3 text-sm"
            />
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                {copy.profileDialog.temperatureLabel}
              </label>
              <input
                type="number"
                step="0.05"
                {...form.register('temperature', { valueAsNumber: true })}
                className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                {copy.profileDialog.maxOutputTokensLabel}
              </label>
              <input
                type="number"
                {...form.register('maxOutputTokens')}
                className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                {copy.profileDialog.timeoutMsLabel}
              </label>
              <input
                type="number"
                {...form.register('timeoutMs', { valueAsNumber: true })}
                className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                {copy.profileDialog.maxRetriesLabel}
              </label>
              <input
                type="number"
                {...form.register('maxRetries', { valueAsNumber: true })}
                className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm"
              />
            </div>
          </div>

          <div className="rounded-xl border border-slate-200 bg-[#F9F8F6] p-4 space-y-3">
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold text-[#1C3B2B]">{copy.profileDialog.routesTitle}</span>
              <button
                type="button"
                onClick={() => {
                  const p = providers[0];
                  append({
                    providerId: p?.id ?? '',
                    accountId: '',
                    modelName: p?.availableModels[0]?.modelId ?? 'gpt-4o-mini',
                    isEnabled: true,
                  });
                }}
                className="inline-flex items-center gap-1 rounded-lg bg-[#1C3B2B] px-2.5 py-1 text-xs font-semibold text-white hover:bg-[#142c20]"
              >
                <Plus className="h-3.5 w-3.5" />
                {copy.profileDialog.addRouteButton}
              </button>
            </div>

            <div className="space-y-2">
              {fields.map((field, index) => {
                const selectedProvId = watchedRoutes[index]?.providerId ?? field.providerId;
                const matchedProvider = providers.find((p) => p.id === selectedProvId);
                const matchingAccounts = accounts.filter((a) => a.providerId === selectedProvId);
                const datalistId = `route-models-${field.id}`;

                return (
                  <div
                    key={field.id}
                    className="grid grid-cols-1 sm:grid-cols-12 gap-2 items-center rounded-lg border border-slate-200 bg-white p-2.5"
                  >
                    <span className="sm:col-span-1 text-xs font-bold text-[#C59B48]">
                      #{index + 1}
                    </span>

                    <select
                      {...form.register(`routes.${index}.providerId`)}
                      className="sm:col-span-3 rounded-lg border border-slate-200 px-2 py-1.5 text-xs"
                    >
                      {providers.map((p) => (
                        <option key={p.id} value={p.id}>
                          {locale === 'en' ? p.displayName : p.displayNameAr}
                        </option>
                      ))}
                    </select>

                    <div className="sm:col-span-3">
                      <input
                        {...form.register(`routes.${index}.modelName`)}
                        list={datalistId}
                        placeholder={copy.profileDialog.modelLabel}
                        className="w-full rounded-lg border border-slate-200 px-2 py-1.5 text-xs font-mono"
                      />
                      <datalist id={datalistId}>
                        {(matchedProvider?.availableModels ?? []).map((m) => (
                          <option key={m.modelId} value={m.modelId}>
                            {m.displayName}
                          </option>
                        ))}
                      </datalist>
                    </div>

                    <select
                      {...form.register(`routes.${index}.accountId`)}
                      className="sm:col-span-3 rounded-lg border border-slate-200 px-2 py-1.5 text-xs"
                    >
                      <option value="">{copy.profilesPage.dynamicAccountLabel}</option>
                      {matchingAccounts.map((acc) => (
                        <option key={acc.id} value={acc.id}>
                          {acc.accountName}
                        </option>
                      ))}
                    </select>

                    <div className="sm:col-span-2 flex items-center justify-end gap-1">
                      <button
                        type="button"
                        disabled={index === 0}
                        onClick={() => swap(index, index - 1)}
                        className="p-1 text-slate-500 hover:text-[#1C3B2B] disabled:opacity-30"
                        aria-label="Move up"
                      >
                        <ArrowUp className="h-3.5 w-3.5" />
                      </button>
                      <button
                        type="button"
                        disabled={index === fields.length - 1}
                        onClick={() => swap(index, index + 1)}
                        className="p-1 text-slate-500 hover:text-[#1C3B2B] disabled:opacity-30"
                        aria-label="Move down"
                      >
                        <ArrowDown className="h-3.5 w-3.5" />
                      </button>
                      <button
                        type="button"
                        disabled={fields.length <= 1}
                        onClick={() => remove(index)}
                        className="p-1 text-red-500 hover:text-red-700 disabled:opacity-30"
                        aria-label="Remove route"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          <label className="inline-flex items-center gap-2 text-sm font-medium text-slate-700">
            <input type="checkbox" {...form.register('isActive')} />
            <span>{copy.profileDialog.isActiveLabel}</span>
          </label>

          <DialogFooter className="gap-2">
            <button
              type="button"
              onClick={() => handleOpenChange(false)}
              className="rounded-xl border border-slate-200 bg-white px-4 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-50"
            >
              {copy.profileDialog.cancelButton}
            </button>
            <button
              type="submit"
              disabled={form.formState.isSubmitting}
              className="rounded-xl bg-[#1C3B2B] px-5 py-2 text-sm font-semibold text-white hover:bg-[#142c20] disabled:opacity-60"
            >
              {copy.profileDialog.saveButton}
            </button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
