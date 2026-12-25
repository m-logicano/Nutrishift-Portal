'use client';

import React, { useMemo, useState } from 'react';
import { useForm, useWatch } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { GitFork, Loader2 } from 'lucide-react';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { WORKFLOW_API_ROUTES, WORKFLOW_TRIGGER_MODES } from '@/config/workflows';
import { getResourcesCopy } from '@/copy/resources';
import { WORKFLOWS_COPY_AR } from '@/copy/workflows.ar';
import { WORKFLOWS_COPY_EN } from '@/copy/workflows.en';
import { useSafeLocale } from '@/lib/i18n/LocaleContext';
import type { WorkflowTriggerCatalogEntry } from '@/lib/workflows/workflow-catalog';
import type { WorkflowAst } from '@/modules/workflows/domain/contracts/workflow-ast.contract';
import type { WorkflowDefinitionEntity } from '@/modules/workflows/domain/types';

const CUSTOM_EVENT_SENTINEL = '__custom__';

interface CreateWorkflowDialogProps {
  readonly open: boolean;
  readonly onClose: () => void;
  readonly triggers: readonly WorkflowTriggerCatalogEntry[];
  readonly onCreated: (workflow: WorkflowDefinitionEntity) => void;
}

function buildFormSchema(nameError: string, triggerError: string) {
  return z
    .object({
      name: z.string().trim().min(2, nameError).max(128, nameError),
      description: z.string().max(500).optional(),
      selectedTrigger: z.string().min(1, triggerError),
      customTriggerEvent: z.string().trim().max(128).optional(),
      triggerMode: z.enum(WORKFLOW_TRIGGER_MODES),
      categoryTag: z.string().trim().max(64).optional(),
      isActive: z.boolean(),
    })
    .refine(
      (data) =>
        data.selectedTrigger !== CUSTOM_EVENT_SENTINEL ||
        Boolean(data.customTriggerEvent && data.customTriggerEvent.trim().length > 0),
      {
        message: triggerError,
        path: ['customTriggerEvent'],
      }
    );
}

type FormValues = z.infer<ReturnType<typeof buildFormSchema>>;

/**
 * Light clinical dialog for creating a new workflow definition with metadata
 * before navigating to the visual DAG canvas editor.
 */
export function CreateWorkflowDialog({
  open,
  onClose,
  triggers,
  onCreated,
}: CreateWorkflowDialogProps): React.ReactElement {
  const { locale } = useSafeLocale();
  const uiLocale: 'ar' | 'en' = locale === 'en' ? 'en' : 'ar';
  const copy = uiLocale === 'en' ? WORKFLOWS_COPY_EN : WORKFLOWS_COPY_AR;
  const resCopy = getResourcesCopy(uiLocale);
  const [submitError, setSubmitError] = useState<string | null>(null);

  const schema = useMemo(
    () => buildFormSchema(copy.createDialog.nameError, copy.createDialog.triggerEventError),
    [copy.createDialog.nameError, copy.createDialog.triggerEventError]
  );

  const defaultTrigger = triggers[0]?.event ?? CUSTOM_EVENT_SENTINEL;

  const form = useForm<FormValues>({
    resolver: zodResolver(schema),
    mode: 'onTouched',
    defaultValues: {
      name: '',
      description: '',
      selectedTrigger: defaultTrigger,
      customTriggerEvent: '',
      triggerMode: 'event',
      categoryTag: '',
      isActive: false,
    },
  });

  const selectedTrigger = useWatch({ control: form.control, name: 'selectedTrigger' });
  const isSubmitting = form.formState.isSubmitting;

  const handleClose = () => {
    setSubmitError(null);
    form.reset({
      name: '',
      description: '',
      selectedTrigger: defaultTrigger,
      customTriggerEvent: '',
      triggerMode: 'event',
      categoryTag: '',
      isActive: false,
    });
    onClose();
  };

  const onSubmit = async (values: FormValues) => {
    setSubmitError(null);
    const triggerEvent =
      values.selectedTrigger === CUSTOM_EVENT_SENTINEL
        ? (values.customTriggerEvent ?? '').trim()
        : values.selectedTrigger;

    const initialAst: WorkflowAst = {
      nodes: [
        {
          id: 'node_trigger',
          type: 'trigger',
          position: { x: 240, y: 80 },
          data: { event: triggerEvent },
        },
      ],
      edges: [],
    };

    try {
      const res = await fetch(WORKFLOW_API_ROUTES.definitions, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name: values.name.trim(),
          description: values.description?.trim() ? values.description.trim() : null,
          triggerEvent,
          triggerMode: values.triggerMode,
          categoryTag: values.categoryTag?.trim() ? values.categoryTag.trim() : null,
          isActive: values.isActive,
          astDefinition: initialAst,
        }),
      });

      const payload = (await res.json()) as {
        workflow?: WorkflowDefinitionEntity;
        error?: string;
      };
      if (!res.ok || !payload.workflow) {
        throw new Error(payload.error || copy.createDialog.createError);
      }

      handleClose();
      onCreated(payload.workflow);
    } catch (err) {
      setSubmitError(err instanceof Error ? err.message : copy.createDialog.createError);
    }
  };

  return (
    <Dialog open={open} onOpenChange={(nextOpen) => (!nextOpen ? handleClose() : undefined)}>
      <DialogContent
        dir={uiLocale === 'ar' ? 'rtl' : 'ltr'}
        className="max-w-lg rounded-[24px] border-[#C59B48]/25 bg-white p-6 ring-1 ring-[#C59B48]/20"
      >
        <DialogHeader className={uiLocale === 'ar' ? 'sm:text-right' : 'sm:text-left'}>
          <div className="mb-1 flex items-center gap-2 text-[#1C3B2B]">
            <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-[#1C3B2B]/10">
              <GitFork className="h-4 w-4 text-[#1C3B2B]" />
            </div>
            <DialogTitle className="text-lg font-bold text-[#1C3B2B]">
              {copy.createDialog.title}
            </DialogTitle>
          </div>
          <DialogDescription className="text-xs text-slate-500">
            {copy.createDialog.subtitle}
          </DialogDescription>
        </DialogHeader>

        <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-4">
          <div className="space-y-1">
            <label className="block text-xs font-semibold text-[#1C3B2B]">
              {copy.createDialog.nameLabel}
            </label>
            <input
              type="text"
              {...form.register('name')}
              placeholder={copy.createDialog.namePlaceholder}
              className="w-full rounded-lg border border-slate-200 bg-[#F9F8F6] px-3 py-2 text-sm text-slate-900 focus:border-[#1C3B2B] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#1C3B2B]/15"
            />
            {form.formState.errors.name && (
              <p className="text-[11px] text-rose-600">{form.formState.errors.name.message}</p>
            )}
          </div>

          <div className="space-y-1">
            <label className="block text-xs font-semibold text-[#1C3B2B]">
              {copy.createDialog.descriptionLabel}
            </label>
            <textarea
              rows={2}
              {...form.register('description')}
              placeholder={copy.createDialog.descriptionPlaceholder}
              className="w-full rounded-lg border border-slate-200 bg-[#F9F8F6] px-3 py-2 text-xs text-slate-900 focus:border-[#1C3B2B] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#1C3B2B]/15"
            />
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div className="space-y-1">
              <label className="block text-xs font-semibold text-[#1C3B2B]">
                {copy.createDialog.triggerEventLabel}
              </label>
              <select
                {...form.register('selectedTrigger')}
                className="w-full rounded-lg border border-slate-200 bg-[#F9F8F6] px-2.5 py-2 text-xs text-slate-900 focus:border-[#1C3B2B] focus:bg-white focus:outline-none"
              >
                {triggers.map((t) => (
                  <option key={t.event} value={t.event}>
                    [{t.module}] {t.label}
                  </option>
                ))}
                <option value={CUSTOM_EVENT_SENTINEL}>{copy.createDialog.customOption}</option>
              </select>
            </div>

            <div className="space-y-1">
              <label className="block text-xs font-semibold text-[#1C3B2B]">
                {copy.createDialog.triggerModeLabel}
              </label>
              <select
                {...form.register('triggerMode')}
                className="w-full rounded-lg border border-slate-200 bg-[#F9F8F6] px-2.5 py-2 text-xs text-slate-900 focus:border-[#1C3B2B] focus:bg-white focus:outline-none"
              >
                {WORKFLOW_TRIGGER_MODES.map((m) => (
                  <option key={m} value={m}>
                    {resCopy.workflowNode.triggerModes[m]}
                  </option>
                ))}
              </select>
            </div>
          </div>

          {selectedTrigger === CUSTOM_EVENT_SENTINEL && (
            <div className="space-y-1">
              <label className="block text-xs font-semibold text-[#1C3B2B]">
                {copy.createDialog.customTriggerLabel}
              </label>
              <input
                type="text"
                dir="ltr"
                {...form.register('customTriggerEvent')}
                placeholder={copy.createDialog.customTriggerPlaceholder}
                className="w-full rounded-lg border border-slate-200 bg-[#F9F8F6] px-3 py-2 font-mono text-xs text-slate-900 focus:border-[#1C3B2B] focus:bg-white focus:outline-none"
              />
              {form.formState.errors.customTriggerEvent && (
                <p className="text-[11px] text-rose-600">
                  {form.formState.errors.customTriggerEvent.message}
                </p>
              )}
            </div>
          )}

          <div className="space-y-1">
            <label className="block text-xs font-semibold text-[#1C3B2B]">
              {copy.createDialog.categoryTagLabel}
            </label>
            <input
              type="text"
              {...form.register('categoryTag')}
              placeholder={copy.createDialog.categoryTagPlaceholder}
              className="w-full rounded-lg border border-slate-200 bg-[#F9F8F6] px-3 py-2 text-xs text-slate-900 focus:border-[#1C3B2B] focus:bg-white focus:outline-none"
            />
          </div>

          <label className="flex cursor-pointer items-center gap-2 rounded-lg border border-[#E5E2DC] bg-[#F9F8F6] px-3 py-2 text-xs text-slate-700">
            <input type="checkbox" {...form.register('isActive')} />
            <span>{copy.createDialog.activeLabel}</span>
          </label>

          {submitError && (
            <div className="rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-xs text-rose-700">
              {submitError}
            </div>
          )}

          <DialogFooter className="gap-2 pt-2">
            <Button
              type="button"
              variant="outline"
              onClick={handleClose}
              disabled={isSubmitting}
              className="border-[#D8D3C8] text-slate-700"
            >
              {copy.createDialog.cancelButton}
            </Button>
            <Button
              type="submit"
              disabled={isSubmitting}
              className="bg-[#1C3B2B] text-white hover:bg-[#12251B]"
            >
              {isSubmitting && <Loader2 className="me-1.5 h-3.5 w-3.5 animate-spin" />}
              {isSubmitting ? copy.createDialog.submitting : copy.createDialog.submitButton}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
