'use client';

import { useEffect, useState } from 'react';
import { useFieldArray, useForm, useWatch } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { CheckCircle2, FlaskConical, Plus, Trash2, XCircle } from 'lucide-react';
import {
  AI_CAPABILITIES,
  AI_CONFIG,
  AI_FIELD_TYPES,
  AI_PROTOCOL_FAMILIES,
  type AICapability,
} from '@/config/ai';
import { getAiCopy, type AiCopyLocale } from '@/copy/ai';
import { formatZodError } from '@/lib/validation/zod-error';
import {
  saveAIProviderBlueprintAction,
  testAIProviderMappingAction,
} from '@/actions/ai';
import {
  UpsertAIProviderInputSchema,
  type AIProviderBlueprint,
  type UpsertAIProviderInput,
} from '@/modules/ai/domain/ai-provider.types';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';

const ProviderFormSchema = z.object({
  providerKey: z
    .string()
    .trim()
    .regex(/^[a-z0-9_]{2,64}$/, 'Use 2-64 lowercase letters, digits, or underscores'),
  displayName: z.string().trim().min(1, 'English display name is required').max(120),
  displayNameAr: z.string().trim().min(1, 'Arabic display name is required').max(120),
  protocolFamily: z.enum(AI_PROTOCOL_FAMILIES),
  description: z.string().max(500).optional(),
  isActive: z.boolean(),
  capabilities: z.array(z.enum(AI_CAPABILITIES)).min(1, 'Select at least one capability'),
  credentialFields: z.array(
    z.object({
      key: z.string().trim().min(1, 'Field key is required'),
      labelEn: z.string().trim().min(1, 'EN label required'),
      labelAr: z.string().trim().min(1, 'AR label required'),
      fieldType: z.enum(AI_FIELD_TYPES),
      secret: z.boolean(),
      required: z.boolean(),
      defaultValue: z.string().optional(),
    })
  ),
  modelConfigSchemaJson: z.string().min(2),
  mappingConfigJson: z.string().min(2),
  availableModelsJson: z.string().min(2),
  testCredentialsJson: z.string().optional(),
});

type ProviderFormValues = z.infer<typeof ProviderFormSchema>;

function buildInitialValues(provider: AIProviderBlueprint | null): ProviderFormValues {
  if (!provider) {
    const starter = AI_CONFIG.customProviderStarter;
    return {
      providerKey: '',
      displayName: '',
      displayNameAr: '',
      protocolFamily: starter.protocolFamily,
      description: '',
      isActive: true,
      capabilities: [...starter.capabilities],
      credentialFields: starter.credentialSchema.map((f) => ({
        key: f.key,
        labelEn: f.labelEn,
        labelAr: f.labelAr,
        fieldType: f.fieldType,
        secret: f.secret,
        required: f.required,
        defaultValue: f.defaultValue,
      })),
      modelConfigSchemaJson: JSON.stringify(starter.modelConfigSchema, null, 2),
      mappingConfigJson: JSON.stringify(starter.mappingConfig, null, 2),
      availableModelsJson: JSON.stringify(starter.availableModels, null, 2),
      testCredentialsJson: '{}',
    };
  }

  return {
    providerKey: provider.providerKey,
    displayName: provider.displayName,
    displayNameAr: provider.displayNameAr,
    protocolFamily: provider.protocolFamily,
    description: provider.description ?? '',
    isActive: provider.isActive,
    capabilities: [...provider.capabilities],
    credentialFields: provider.credentialSchema.map((f) => ({
      key: f.key,
      labelEn: f.labelEn,
      labelAr: f.labelAr,
      fieldType: f.fieldType,
      secret: f.secret,
      required: f.required,
      defaultValue: f.defaultValue === undefined ? '' : String(f.defaultValue),
    })),
    modelConfigSchemaJson: JSON.stringify(provider.modelConfigSchema, null, 2),
    mappingConfigJson: JSON.stringify(provider.mappingConfig, null, 2),
    availableModelsJson: JSON.stringify(provider.availableModels, null, 2),
    testCredentialsJson: '{}',
  };
}

function parseProviderPayload(
  values: ProviderFormValues,
  existingId?: string
): UpsertAIProviderInput {
  const credentialSchema = values.credentialFields.map((f) => ({
    key: f.key.trim(),
    labelEn: f.labelEn.trim(),
    labelAr: f.labelAr.trim(),
    fieldType: f.fieldType,
    secret: f.secret || f.fieldType === 'password',
    required: f.required,
    ...(f.defaultValue?.trim() ? { defaultValue: f.defaultValue.trim() } : {}),
  }));

  return UpsertAIProviderInputSchema.parse({
    id: existingId,
    providerKey: values.providerKey.trim(),
    displayName: values.displayName.trim(),
    displayNameAr: values.displayNameAr.trim(),
    protocolFamily: values.protocolFamily,
    description: values.description?.trim() || null,
    isActive: values.isActive,
    capabilities: values.capabilities,
    credentialSchema,
    modelConfigSchema: JSON.parse(values.modelConfigSchemaJson),
    mappingConfig: JSON.parse(values.mappingConfigJson),
    availableModels: JSON.parse(values.availableModelsJson),
  });
}

interface AIProviderBlueprintDialogProps {
  readonly open: boolean;
  readonly onOpenChange: (open: boolean) => void;
  readonly provider: AIProviderBlueprint | null;
  readonly locale: AiCopyLocale;
  readonly onSaved: () => void;
}

export function AIProviderBlueprintDialog({
  open,
  onOpenChange,
  provider,
  locale,
  onSaved,
}: AIProviderBlueprintDialogProps) {
  const copy = getAiCopy(locale);
  const [serverError, setServerError] = useState<string | null>(null);
  const [probeState, setProbeState] = useState<{ ok: boolean; text: string } | null>(null);
  const [isProbing, setIsProbing] = useState(false);

  const form = useForm<ProviderFormValues>({
    resolver: zodResolver(ProviderFormSchema),
    defaultValues: buildInitialValues(provider),
  });

  const { fields, append, remove } = useFieldArray({
    control: form.control,
    name: 'credentialFields',
  });

  useEffect(() => {
    if (open) {
      form.reset(buildInitialValues(provider));
    }
  }, [open, provider, form]);

  function handleOpenChange(nextOpen: boolean) {
    if (!nextOpen) {
      setServerError(null);
      setProbeState(null);
    }
    onOpenChange(nextOpen);
  }

  const capabilities = useWatch({ control: form.control, name: 'capabilities' }) ?? [];

  function toggleCapability(cap: AICapability) {
    const next = capabilities.includes(cap)
      ? capabilities.filter((item) => item !== cap)
      : [...capabilities, cap];
    form.setValue('capabilities', next, { shouldValidate: true });
  }

  async function handleTestMapping() {
    setServerError(null);
    setProbeState(null);
    setIsProbing(true);
    try {
      const payload = parseProviderPayload(form.getValues(), provider?.id);
      const rawCreds = form.getValues('testCredentialsJson')?.trim() || '{}';
      const parsedCreds = JSON.parse(rawCreds) as Record<string, unknown>;
      const res = await testAIProviderMappingAction({
        blueprint: payload,
        testCredentials: parsedCreds,
      });
      if (!res.success || !res.data) {
        setProbeState({ ok: false, text: res.error ?? copy.feedback.connectionFailed });
      } else {
        setProbeState({
          ok: res.data.ok,
          text: res.data.ok
            ? `${copy.feedback.connectionHealthy} (${res.data.latencyMs}ms)`
            : res.data.message || copy.feedback.connectionFailed,
        });
      }
    } catch (error) {
      setServerError(formatZodError(error, copy.errors.invalidMappingSchema));
    } finally {
      setIsProbing(false);
    }
  }

  async function onSubmit(values: ProviderFormValues) {
    setServerError(null);
    try {
      const payload = parseProviderPayload(values, provider?.id);
      const res = await saveAIProviderBlueprintAction(payload);
      if (!res.success) {
        setServerError(res.error ?? copy.errors.unexpectedFailure);
        return;
      }
      handleOpenChange(false);
      onSaved();
    } catch (error) {
      setServerError(formatZodError(error, copy.errors.invalidMappingSchema));
    }
  }

  return (
    <Dialog open={open} onOpenChange={handleOpenChange}>
      <DialogContent className="max-w-3xl bg-white border-slate-200 text-slate-900">
        <DialogHeader>
          <DialogTitle className="text-[#1C3B2B]">
            {provider ? copy.providerDialog.editTitle : copy.providerDialog.createTitle}
          </DialogTitle>
          <DialogDescription>{copy.providersPage.description}</DialogDescription>
        </DialogHeader>

        <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-5">
          {serverError && (
            <div className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
              {serverError}
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                {copy.providerDialog.providerKeyLabel}
              </label>
              <input
                {...form.register('providerKey')}
                disabled={Boolean(provider?.isBuiltIn)}
                placeholder="openrouter"
                className="w-full rounded-xl border border-slate-200 bg-[#F9F8F6] px-3 py-2 text-sm disabled:opacity-60"
              />
              {form.formState.errors.providerKey && (
                <p className="mt-1 text-xs text-red-600">{form.formState.errors.providerKey.message}</p>
              )}
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                {copy.providerDialog.protocolFamilyLabel}
              </label>
              <select
                {...form.register('protocolFamily')}
                className="w-full rounded-xl border border-slate-200 bg-[#F9F8F6] px-3 py-2 text-sm"
              >
                {AI_PROTOCOL_FAMILIES.map((family) => (
                  <option key={family} value={family}>
                    {copy.protocols[family]}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                {copy.providerDialog.displayNameEnLabel}
              </label>
              <input
                {...form.register('displayName')}
                className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                {copy.providerDialog.displayNameArLabel}
              </label>
              <input
                {...form.register('displayNameAr')}
                className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              {copy.providerDialog.descriptionLabel}
            </label>
            <input
              {...form.register('description')}
              className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm"
            />
          </div>

          <div>
            <p className="text-xs font-semibold text-slate-700 mb-2">
              {copy.providerDialog.capabilitiesLabel}
            </p>
            <div className="flex flex-wrap gap-2">
              {AI_CAPABILITIES.map((cap) => {
                const selected = capabilities.includes(cap);
                return (
                  <button
                    key={cap}
                    type="button"
                    onClick={() => toggleCapability(cap)}
                    className={`rounded-lg border px-3 py-1.5 text-xs font-medium transition ${
                      selected
                        ? 'border-[#1C3B2B] bg-[#1C3B2B] text-white'
                        : 'border-slate-200 bg-[#F9F8F6] text-slate-700 hover:border-[#C59B48]'
                    }`}
                  >
                    {copy.capabilities[cap]}
                  </button>
                );
              })}
            </div>
          </div>

          <div className="rounded-xl border border-slate-200 bg-[#F9F8F6] p-4 space-y-3">
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold text-[#1C3B2B]">
                {copy.providerDialog.credentialSchemaLabel}
              </span>
              <button
                type="button"
                onClick={() =>
                  append({
                    key: '',
                    labelEn: '',
                    labelAr: '',
                    fieldType: 'text',
                    secret: false,
                    required: false,
                    defaultValue: '',
                  })
                }
                className="inline-flex items-center gap-1 rounded-lg bg-[#1C3B2B] px-2.5 py-1 text-xs font-semibold text-white hover:bg-[#142c20]"
              >
                <Plus className="h-3.5 w-3.5" />
                {copy.providerDialog.addFieldButton}
              </button>
            </div>

            <div className="space-y-2">
              {fields.map((field, index) => (
                <div
                  key={field.id}
                  className="grid grid-cols-1 sm:grid-cols-12 gap-2 rounded-lg border border-slate-200 bg-white p-2.5 items-center"
                >
                  <input
                    {...form.register(`credentialFields.${index}.key`)}
                    placeholder={copy.providerDialog.fieldKeyLabel}
                    className="sm:col-span-2 rounded-lg border border-slate-200 px-2 py-1.5 text-xs font-mono"
                  />
                  <input
                    {...form.register(`credentialFields.${index}.labelEn`)}
                    placeholder={copy.providerDialog.fieldLabelEn}
                    className="sm:col-span-2 rounded-lg border border-slate-200 px-2 py-1.5 text-xs"
                  />
                  <input
                    {...form.register(`credentialFields.${index}.labelAr`)}
                    placeholder={copy.providerDialog.fieldLabelAr}
                    className="sm:col-span-2 rounded-lg border border-slate-200 px-2 py-1.5 text-xs"
                  />
                  <select
                    {...form.register(`credentialFields.${index}.fieldType`)}
                    className="sm:col-span-2 rounded-lg border border-slate-200 px-2 py-1.5 text-xs"
                  >
                    {AI_FIELD_TYPES.map((type) => (
                      <option key={type} value={type}>
                        {type}
                      </option>
                    ))}
                  </select>
                  <label className="sm:col-span-1 flex items-center gap-1 text-[11px] text-slate-600">
                    <input type="checkbox" {...form.register(`credentialFields.${index}.secret`)} />
                    <span>Sec</span>
                  </label>
                  <label className="sm:col-span-1 flex items-center gap-1 text-[11px] text-slate-600">
                    <input type="checkbox" {...form.register(`credentialFields.${index}.required`)} />
                    <span>Req</span>
                  </label>
                  <input
                    {...form.register(`credentialFields.${index}.defaultValue`)}
                    placeholder={copy.providerDialog.fieldDefaultLabel}
                    className="sm:col-span-1 rounded-lg border border-slate-200 px-2 py-1.5 text-xs"
                  />
                  <button
                    type="button"
                    onClick={() => remove(index)}
                    className="sm:col-span-1 inline-flex justify-center text-red-500 hover:text-red-700"
                    aria-label="Remove field"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>
              ))}
            </div>
          </div>

          <div className="grid grid-cols-1 gap-4">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                {copy.providerDialog.mappingConfigLabel}
              </label>
              <textarea
                {...form.register('mappingConfigJson')}
                rows={7}
                dir="ltr"
                className="w-full rounded-xl border border-slate-200 bg-[#F9F8F6] p-3 font-mono text-xs"
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  {copy.providerDialog.availableModelsLabel}
                </label>
                <textarea
                  {...form.register('availableModelsJson')}
                  rows={5}
                  dir="ltr"
                  className="w-full rounded-xl border border-slate-200 bg-[#F9F8F6] p-3 font-mono text-xs"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  {copy.providerDialog.modelConfigSchemaLabel}
                </label>
                <textarea
                  {...form.register('modelConfigSchemaJson')}
                  rows={5}
                  dir="ltr"
                  className="w-full rounded-xl border border-slate-200 bg-[#F9F8F6] p-3 font-mono text-xs"
                />
              </div>
            </div>

            <div className="rounded-xl border border-[#C59B48]/40 bg-[#F9F8F6] p-3 space-y-2">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="text-xs font-semibold text-[#1C3B2B]">
                  {copy.providersPage.testMappingButton} (JSON)
                </span>
                <button
                  type="button"
                  disabled={isProbing}
                  onClick={handleTestMapping}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-[#C59B48] bg-white px-3 py-1 text-xs font-semibold text-[#1C3B2B] hover:bg-[#C59B48]/10 disabled:opacity-60"
                >
                  <FlaskConical className="h-3.5 w-3.5" />
                  {copy.providersPage.testMappingButton}
                </button>
              </div>
              <input
                {...form.register('testCredentialsJson')}
                dir="ltr"
                placeholder='{"apiKey":"sk-...","baseUrl":"https://api.example.com/v1"}'
                className="w-full rounded-lg border border-slate-200 bg-white px-3 py-1.5 font-mono text-xs"
              />
              {probeState && (
                <p
                  className={`flex items-center gap-1.5 text-xs font-medium ${
                    probeState.ok ? 'text-emerald-700' : 'text-red-600'
                  }`}
                >
                  {probeState.ok ? (
                    <CheckCircle2 className="h-4 w-4" />
                  ) : (
                    <XCircle className="h-4 w-4" />
                  )}
                  <span>{probeState.text}</span>
                </p>
              )}
            </div>
          </div>

          <DialogFooter className="gap-2">
            <button
              type="button"
              onClick={() => handleOpenChange(false)}
              className="rounded-xl border border-slate-200 bg-white px-4 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-50"
            >
              {copy.providerDialog.cancelButton}
            </button>
            <button
              type="submit"
              disabled={form.formState.isSubmitting}
              className="rounded-xl bg-[#1C3B2B] px-5 py-2 text-sm font-semibold text-white hover:bg-[#142c20] disabled:opacity-60"
            >
              {copy.providerDialog.saveButton}
            </button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
