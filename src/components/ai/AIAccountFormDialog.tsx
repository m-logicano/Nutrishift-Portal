'use client';

import { useEffect, useMemo, useState } from 'react';
import { useForm, useWatch } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { Sliders, Eye, EyeOff, Lock, ShieldAlert } from 'lucide-react';
import {
  AI_ACCOUNT_OWNERSHIP_SCOPES,
  AI_CONFIG,
  type AIOwnershipScope,
} from '@/config/ai';
import { getAiCopy, type AiCopyLocale } from '@/copy/ai';
import { formatZodError } from '@/lib/validation/zod-error';
import { saveAIAccountAction, updateAIAccountAction } from '@/actions/ai';
import type { AIAccountDTO } from '@/modules/ai/domain/ai-account.types';
import type {
  AIProviderBlueprint,
  AIProviderFieldDescriptor,
} from '@/modules/ai/domain/ai-provider.types';
import { getByDotPath, setByDotPath } from '@/modules/ai/domain/dot-path';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';

const AccountFormSchema = z.object({
  providerId: z.string().trim().min(1, 'Provider is required'),
  accountName: z.string().trim().min(1, 'Account label is required').max(140),
  ownershipScope: z.enum(AI_ACCOUNT_OWNERSHIP_SCOPES),
  ownerTenantId: z.string().optional(),
  branchId: z.string().optional(),
  ownerUserId: z.string().optional(),
  defaultModel: z.string().optional(),
  allowedModelsCsv: z.string().optional(),
  priority: z.number().int().min(1).max(10_000),
  dailyRequestLimit: z.string().optional(),
  dailyTokenLimit: z.string().optional(),
  monthlyTokenLimit: z.string().optional(),
  isEnabled: z.boolean(),
});

type AccountFormValues = z.infer<typeof AccountFormSchema>;

export interface TenantOption {
  readonly id: string;
  readonly name: string;
}

interface AIAccountFormDialogProps {
  readonly open: boolean;
  readonly onOpenChange: (open: boolean) => void;
  readonly account: AIAccountDTO | null;
  readonly providers: readonly AIProviderBlueprint[];
  readonly tenants: readonly TenantOption[];
  readonly currentTenantId: string;
  readonly canManageSharedVault: boolean;
  readonly locale: AiCopyLocale;
  readonly onSaved: () => void;
}

function parseOptionalInt(raw?: string): number | null {
  const trimmed = raw?.trim();
  if (!trimmed) return null;
  const parsed = Number(trimmed);
  return Number.isInteger(parsed) && parsed > 0 ? parsed : null;
}

function buildCredentialPayload(
  fields: readonly AIProviderFieldDescriptor[],
  rawMap: Record<string, string | boolean>,
  isEdit: boolean
): Record<string, unknown> {
  const payload: Record<string, unknown> = {};
  for (const field of fields) {
    const raw = rawMap[field.key];
    if (field.fieldType === 'boolean') {
      if (raw !== undefined) setByDotPath(payload, field.key, Boolean(raw));
      continue;
    }
    const text = typeof raw === 'string' ? raw.trim() : '';
    if (!text) {
      if (isEdit && field.secret) continue;
      if (!field.required) continue;
    }
    if (field.fieldType === 'number') {
      setByDotPath(payload, field.key, Number(text));
    } else if (field.fieldType === 'json') {
      setByDotPath(payload, field.key, JSON.parse(text));
    } else {
      setByDotPath(payload, field.key, text);
    }
  }
  return payload;
}

function initFieldValueMap(
  fields: readonly AIProviderFieldDescriptor[],
  sourceValues?: Readonly<Record<string, unknown>> | null,
  hints?: Readonly<Record<string, string>>
): Record<string, string | boolean> {
  const defaults: Record<string, string | boolean> = {};
  for (const field of fields) {
    if (field.fieldType === 'boolean') {
      const existing = sourceValues ? getByDotPath(sourceValues, field.key) : undefined;
      defaults[field.key] = existing !== undefined ? Boolean(existing) : Boolean(field.defaultValue);
    } else if (!field.secret) {
      const existing = sourceValues ? getByDotPath(sourceValues, field.key) : undefined;
      if (existing !== undefined && existing !== null) {
        defaults[field.key] =
          typeof existing === 'object' ? JSON.stringify(existing) : String(existing);
      } else {
        defaults[field.key] =
          hints?.[field.key] ?? (field.defaultValue !== undefined ? String(field.defaultValue) : '');
      }
    } else {
      defaults[field.key] = '';
    }
  }
  return defaults;
}

interface DynamicSchemaFieldGridProps {
  readonly fields: readonly AIProviderFieldDescriptor[];
  readonly values: Record<string, string | boolean>;
  readonly hints?: Readonly<Record<string, string>>;
  readonly isEdit: boolean;
  readonly locale: AiCopyLocale;
  readonly revealedKeys: Record<string, boolean>;
  readonly onToggleReveal: (key: string) => void;
  readonly onChange: (key: string, value: string | boolean) => void;
}

function DynamicSchemaFieldGrid({
  fields,
  values,
  hints,
  isEdit,
  locale,
  revealedKeys,
  onToggleReveal,
  onChange,
}: DynamicSchemaFieldGridProps) {
  return (
    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
      {fields.map((field) => {
        const label = locale === 'en' ? field.labelEn : field.labelAr;
        const isSecret = field.secret || field.fieldType === 'password';
        const hint = hints?.[field.key];
        const revealed = Boolean(revealedKeys[field.key]);

        return (
          <div key={field.key} className="space-y-1">
            <label className="block text-xs font-semibold text-slate-700">
              {label} {field.required && !isEdit ? <span className="text-red-500">*</span> : null}
            </label>

            {field.fieldType === 'boolean' ? (
              <input
                type="checkbox"
                checked={Boolean(values[field.key])}
                onChange={(e) => onChange(field.key, e.target.checked)}
              />
            ) : field.fieldType === 'select' && field.validation?.enumOptions?.length ? (
              <select
                value={String(values[field.key] ?? '')}
                onChange={(e) => onChange(field.key, e.target.value)}
                className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm"
              >
                <option value="">—</option>
                {field.validation.enumOptions.map((opt) => (
                  <option key={opt.value} value={opt.value}>
                    {locale === 'en' ? opt.labelEn : opt.labelAr}
                  </option>
                ))}
              </select>
            ) : (
              <div className="relative">
                <input
                  type={isSecret && !revealed ? 'password' : field.fieldType === 'number' ? 'number' : 'text'}
                  dir="ltr"
                  value={String(values[field.key] ?? '')}
                  placeholder={isEdit && isSecret && hint ? `•••• (${hint})` : (field.placeholder ?? '')}
                  onChange={(e) => onChange(field.key, e.target.value)}
                  className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm font-mono pr-9"
                />
                {isSecret && (
                  <button
                    type="button"
                    onClick={() => onToggleReveal(field.key)}
                    className="absolute right-2.5 top-2.5 text-slate-400 hover:text-slate-700"
                    aria-label="Toggle visibility"
                  >
                    {revealed ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                  </button>
                )}
              </div>
            )}
          </div>
        );
      })}
    </div>
  );
}

export function AIAccountFormDialog({
  open,
  onOpenChange,
  account,
  providers,
  tenants,
  currentTenantId,
  canManageSharedVault,
  locale,
  onSaved,
}: AIAccountFormDialogProps) {
  const copy = getAiCopy(locale);
  const isEdit = Boolean(account);
  const [credEditsByScope, setCredEditsByScope] = useState<
    Record<string, Record<string, string | boolean>>
  >({});
  const [modelCfgEditsByScope, setModelCfgEditsByScope] = useState<
    Record<string, Record<string, string | boolean>>
  >({});
  const [revealedKeys, setRevealedKeys] = useState<Record<string, boolean>>({});
  const [serverError, setServerError] = useState<string | null>(null);

  const allowedScopes: readonly AIOwnershipScope[] = canManageSharedVault
    ? AI_ACCOUNT_OWNERSHIP_SCOPES
    : ['tenant', 'user_byok'];

  const form = useForm<AccountFormValues>({
    resolver: zodResolver(AccountFormSchema),
    defaultValues: {
      providerId: account?.providerId ?? providers[0]?.id ?? '',
      accountName: account?.accountName ?? '',
      ownershipScope: account?.ownershipScope ?? 'tenant',
      ownerTenantId: account?.ownerTenantId ?? currentTenantId,
      branchId: account?.branchId ?? '',
      ownerUserId: account?.ownerUserId ?? '',
      defaultModel: account?.defaultModel ?? '',
      allowedModelsCsv: account?.allowedModels?.join(', ') ?? '',
      priority: account?.priority ?? AI_CONFIG.execution.defaultPriority,
      dailyRequestLimit: account?.dailyRequestLimit ? String(account.dailyRequestLimit) : '',
      dailyTokenLimit: account?.dailyTokenLimit ? String(account.dailyTokenLimit) : '',
      monthlyTokenLimit: account?.monthlyTokenLimit ? String(account.monthlyTokenLimit) : '',
      isEnabled: account?.isEnabled ?? true,
    },
  });

  const selectedProviderId = useWatch({ control: form.control, name: 'providerId' });
  const selectedScope = useWatch({ control: form.control, name: 'ownershipScope' });
  const activeProvider = useMemo(
    () => providers.find((p) => p.id === selectedProviderId) ?? providers[0] ?? null,
    [providers, selectedProviderId]
  );

  const credScopeKey = `${account?.id ?? 'new'}:${activeProvider?.id ?? ''}`;

  const defaultCredValues = useMemo(
    () =>
      activeProvider
        ? initFieldValueMap(activeProvider.credentialSchema, undefined, account?.credentialHints)
        : {},
    [activeProvider, account]
  );

  const defaultModelCfgValues = useMemo(
    () =>
      activeProvider
        ? initFieldValueMap(activeProvider.modelConfigSchema, account?.modelConfigOverrides)
        : {},
    [activeProvider, account]
  );

  const credValues = useMemo(
    () => ({ ...defaultCredValues, ...(credEditsByScope[credScopeKey] ?? {}) }),
    [defaultCredValues, credEditsByScope, credScopeKey]
  );

  const modelCfgValues = useMemo(
    () => ({ ...defaultModelCfgValues, ...(modelCfgEditsByScope[credScopeKey] ?? {}) }),
    [defaultModelCfgValues, modelCfgEditsByScope, credScopeKey]
  );

  function setCredField(key: string, value: string | boolean) {
    setCredEditsByScope((prev) => ({
      ...prev,
      [credScopeKey]: { ...(prev[credScopeKey] ?? {}), [key]: value },
    }));
  }

  function setModelCfgField(key: string, value: string | boolean) {
    setModelCfgEditsByScope((prev) => ({
      ...prev,
      [credScopeKey]: { ...(prev[credScopeKey] ?? {}), [key]: value },
    }));
  }

  function handleOpenChange(nextOpen: boolean) {
    if (!nextOpen) {
      setServerError(null);
      setRevealedKeys({});
      setCredEditsByScope({});
      setModelCfgEditsByScope({});
    }
    onOpenChange(nextOpen);
  }

  useEffect(() => {
    if (!open) return;
    form.reset({
      providerId: account?.providerId ?? providers[0]?.id ?? '',
      accountName: account?.accountName ?? '',
      ownershipScope: account?.ownershipScope ?? 'tenant',
      ownerTenantId: account?.ownerTenantId ?? currentTenantId,
      branchId: account?.branchId ?? '',
      ownerUserId: account?.ownerUserId ?? '',
      defaultModel: account?.defaultModel ?? '',
      allowedModelsCsv: account?.allowedModels?.join(', ') ?? '',
      priority: account?.priority ?? AI_CONFIG.execution.defaultPriority,
      dailyRequestLimit: account?.dailyRequestLimit ? String(account.dailyRequestLimit) : '',
      dailyTokenLimit: account?.dailyTokenLimit ? String(account.dailyTokenLimit) : '',
      monthlyTokenLimit: account?.monthlyTokenLimit ? String(account.monthlyTokenLimit) : '',
      isEnabled: account?.isEnabled ?? true,
    });
  }, [open, account, providers, currentTenantId, form]);

  async function onSubmit(values: AccountFormValues) {
    if (!activeProvider) return;
    setServerError(null);
    try {
      const credentials = buildCredentialPayload(activeProvider.credentialSchema, credValues, isEdit);
      const modelCfgPayload =
        activeProvider.modelConfigSchema.length > 0
          ? buildCredentialPayload(activeProvider.modelConfigSchema, modelCfgValues, isEdit)
          : null;
      const hasModelCfg = modelCfgPayload && Object.keys(modelCfgPayload).length > 0;
      const allowedModels = values.allowedModelsCsv
        ?.split(',')
        .map((m) => m.trim())
        .filter(Boolean);

      if (isEdit && account) {
        const res = await updateAIAccountAction({
          accountId: account.id,
          accountName: values.accountName,
          branchId: values.branchId?.trim() || null,
          credentialsPatch: credentials,
          modelConfigOverrides: hasModelCfg ? modelCfgPayload : null,
          defaultModel: values.defaultModel?.trim() || null,
          allowedModels: allowedModels?.length ? allowedModels : null,
          priority: values.priority,
          dailyRequestLimit: parseOptionalInt(values.dailyRequestLimit),
          dailyTokenLimit: parseOptionalInt(values.dailyTokenLimit),
          monthlyTokenLimit: parseOptionalInt(values.monthlyTokenLimit),
          isEnabled: values.isEnabled,
        });
        if (!res.success) {
          setServerError(res.error ?? copy.errors.unexpectedFailure);
          return;
        }
      } else {
        const isSharedScope =
          values.ownershipScope === 'shared_assigned' || values.ownershipScope === 'platform_global';
        const res = await saveAIAccountAction({
          providerId: values.providerId,
          accountName: values.accountName,
          ownershipScope: values.ownershipScope,
          ownerTenantId: isSharedScope ? null : (values.ownerTenantId?.trim() || currentTenantId),
          branchId: isSharedScope ? null : (values.branchId?.trim() || null),
          ownerUserId: values.ownershipScope === 'user_byok' ? (values.ownerUserId?.trim() || null) : null,
          credentials,
          modelConfigOverrides: hasModelCfg ? modelCfgPayload : null,
          defaultModel: values.defaultModel?.trim() || null,
          allowedModels: allowedModels?.length ? allowedModels : null,
          priority: values.priority,
          dailyRequestLimit: parseOptionalInt(values.dailyRequestLimit),
          dailyTokenLimit: parseOptionalInt(values.dailyTokenLimit),
          monthlyTokenLimit: parseOptionalInt(values.monthlyTokenLimit),
          isEnabled: values.isEnabled,
        });
        if (!res.success) {
          setServerError(res.error ?? copy.errors.unexpectedFailure);
          return;
        }
      }

      handleOpenChange(false);
      onSaved();
    } catch (error) {
      setServerError(formatZodError(error, copy.errors.unexpectedFailure));
    }
  }

  return (
    <Dialog open={open} onOpenChange={handleOpenChange}>
      <DialogContent className="max-w-2xl bg-white border-slate-200 text-slate-900">
        <DialogHeader>
          <DialogTitle className="text-[#1C3B2B]">
            {isEdit ? copy.accountDialog.editTitle : copy.accountDialog.createTitle}
          </DialogTitle>
          <DialogDescription>{copy.accountsPage.description}</DialogDescription>
        </DialogHeader>

        <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-4">
          {serverError && (
            <div className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
              {serverError}
            </div>
          )}

          {isEdit && (
            <div className="flex items-start gap-2 rounded-xl border border-[#C59B48]/40 bg-[#F9F8F6] px-3.5 py-2.5 text-xs text-slate-700">
              <ShieldAlert className="h-4 w-4 shrink-0 text-[#C59B48] mt-0.5" />
              <div className="space-y-1">
                <p>{copy.accountDialog.immutableScopeHint}</p>
                <p className="font-medium text-[#1C3B2B]">{copy.accountDialog.secretRotationHint}</p>
              </div>
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                {copy.accountDialog.providerLabel}
              </label>
              <select
                {...form.register('providerId')}
                disabled={isEdit}
                className="w-full rounded-xl border border-slate-200 bg-[#F9F8F6] px-3 py-2 text-sm disabled:opacity-60"
              >
                {providers.map((p) => (
                  <option key={p.id} value={p.id}>
                    {locale === 'en' ? p.displayName : p.displayNameAr}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                {copy.accountDialog.accountNameLabel}
              </label>
              <input
                {...form.register('accountName')}
                className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                {copy.accountDialog.ownershipScopeLabel}
              </label>
              <select
                {...form.register('ownershipScope')}
                disabled={isEdit}
                className="w-full rounded-xl border border-slate-200 bg-[#F9F8F6] px-3 py-2 text-sm disabled:opacity-60"
              >
                {allowedScopes.map((scope) => (
                  <option key={scope} value={scope}>
                    {copy.ownershipScopes[scope]}
                  </option>
                ))}
              </select>
            </div>

            {(selectedScope === 'tenant' || selectedScope === 'user_byok') && (
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  {copy.accountDialog.ownerTenantLabel}
                </label>
                <select
                  {...form.register('ownerTenantId')}
                  disabled={isEdit || !canManageSharedVault}
                  className="w-full rounded-xl border border-slate-200 bg-[#F9F8F6] px-3 py-2 text-sm disabled:opacity-60"
                >
                  {tenants.map((t) => (
                    <option key={t.id} value={t.id}>
                      {t.name} ({t.id})
                    </option>
                  ))}
                </select>
              </div>
            )}

            {selectedScope === 'tenant' && (
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  {copy.accountDialog.branchIdLabel}
                </label>
                <input
                  {...form.register('branchId')}
                  className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm"
                />
              </div>
            )}

            {selectedScope === 'user_byok' && (
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  {copy.accountDialog.ownerUserIdLabel}
                </label>
                <input
                  {...form.register('ownerUserId')}
                  disabled={isEdit}
                  className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm disabled:opacity-60"
                />
              </div>
            )}
          </div>

          {activeProvider && (
            <div className="rounded-xl border border-slate-200 bg-[#F9F8F6] p-4 space-y-3">
              <div className="flex items-center gap-2 text-xs font-bold text-[#1C3B2B]">
                <Lock className="h-3.5 w-3.5 text-[#C59B48]" />
                <span>{copy.accountDialog.dynamicCredentialsTitle}</span>
              </div>

              <DynamicSchemaFieldGrid
                fields={activeProvider.credentialSchema}
                values={credValues}
                hints={account?.credentialHints}
                isEdit={isEdit}
                locale={locale}
                revealedKeys={revealedKeys}
                onToggleReveal={(key) =>
                  setRevealedKeys((prev) => ({ ...prev, [key]: !prev[key] }))
                }
                onChange={setCredField}
              />
            </div>
          )}

          {activeProvider && activeProvider.modelConfigSchema.length > 0 && (
            <div className="rounded-xl border border-slate-200 bg-[#F9F8F6] p-4 space-y-3">
              <div className="flex items-center gap-2 text-xs font-bold text-[#1C3B2B]">
                <Sliders className="h-3.5 w-3.5 text-[#C59B48]" />
                <span>{copy.accountDialog.dynamicModelConfigTitle}</span>
              </div>

              <DynamicSchemaFieldGrid
                fields={activeProvider.modelConfigSchema}
                values={modelCfgValues}
                isEdit={false}
                locale={locale}
                revealedKeys={revealedKeys}
                onToggleReveal={(key) =>
                  setRevealedKeys((prev) => ({ ...prev, [key]: !prev[key] }))
                }
                onChange={setModelCfgField}
              />
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                {copy.accountDialog.defaultModelLabel}
              </label>
              <input
                {...form.register('defaultModel')}
                list="ai-provider-models-list"
                className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm font-mono"
              />
              <datalist id="ai-provider-models-list">
                {(activeProvider?.availableModels ?? []).map((m) => (
                  <option key={m.modelId} value={m.modelId}>
                    {m.displayName}
                  </option>
                ))}
              </datalist>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                {copy.accountDialog.priorityLabel}
              </label>
              <input
                type="number"
                {...form.register('priority', { valueAsNumber: true })}
                className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                {copy.accountDialog.allowedModelsLabel}
              </label>
              <input
                {...form.register('allowedModelsCsv')}
                dir="ltr"
                className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm font-mono"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                {copy.accountDialog.dailyRequestLimitLabel}
              </label>
              <input
                type="number"
                {...form.register('dailyRequestLimit')}
                className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                {copy.accountDialog.dailyTokenLimitLabel}
              </label>
              <input
                type="number"
                {...form.register('dailyTokenLimit')}
                className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                {copy.accountDialog.monthlyTokenLimitLabel}
              </label>
              <input
                type="number"
                {...form.register('monthlyTokenLimit')}
                className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm"
              />
            </div>
          </div>

          <label className="inline-flex items-center gap-2 text-sm font-medium text-slate-700">
            <input type="checkbox" {...form.register('isEnabled')} />
            <span>{copy.accountDialog.isEnabledLabel}</span>
          </label>

          <DialogFooter className="gap-2">
            <button
              type="button"
              onClick={() => handleOpenChange(false)}
              className="rounded-xl border border-slate-200 bg-white px-4 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-50"
            >
              {copy.accountDialog.cancelButton}
            </button>
            <button
              type="submit"
              disabled={form.formState.isSubmitting}
              className="rounded-xl bg-[#1C3B2B] px-5 py-2 text-sm font-semibold text-white hover:bg-[#142c20] disabled:opacity-60"
            >
              {copy.accountDialog.saveButton}
            </button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
