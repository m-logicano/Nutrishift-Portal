/* eslint-disable react-hooks/set-state-in-effect */
'use client';

import React, { useState, useEffect, useTransition } from 'react';
import Link from 'next/link';
import * as Dialog from '@radix-ui/react-dialog';
import {
  X,
  FileText,
  AlertCircle,
  Save,
  CheckCircle,
  Download,
  ExternalLink,
  Loader2,
  MessageSquareText,
  ShieldCheck,
} from 'lucide-react';
import { MESSAGE_TEMPLATES_CONFIG } from '@/config/message-templates';
import type { MessageTemplateDTO } from '@/modules/communications/domain/templates/message-template.types';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { Switch } from '@/components/ui/switch';
import { PREFILL_SOURCE_KEYS, type PrefillSourceKey } from '@/config/assessments';
import { assessmentsCopyAr } from '@/copy/assessments.ar';
import {
  upsertAssessmentFormAction,
  fetchErpNextTemplateSchemaAction,
} from '@/actions/assessment-settings';
import type {
  AssessmentFormDefinition,
  ConcreteCareModality,
  FormDispatchRequirements,
  FormKind,
  FormPlatform,
  InternalFormSchemaDefinition,
} from '@/modules/assessments/domain/assessment.types';

const CONFIGURABLE_PREREQUISITE_KEYS: readonly PrefillSourceKey[] = PREFILL_SOURCE_KEYS.filter(
  (k) => !['patientCode', 'appointmentId', 'patientPhone', 'patientName'].includes(k)
);

interface Props {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  form: AssessmentFormDefinition | null;
  assessmentTemplates?: readonly MessageTemplateDTO[];
  locale?: 'ar' | 'en';
  onSaved: () => void;
}

export function FormDefinitionDialog({
  open,
  onOpenChange,
  form,
  assessmentTemplates = [],
  locale = 'ar',
  onSaved,
}: Props) {
  const isEditing = Boolean(form);
  const isEn = locale === 'en';
  const copy = assessmentsCopyAr.settings.catalog.dialog;

  const [formId, setFormId] = useState('');
  const [titleAr, setTitleAr] = useState('');
  const [titleEn, setTitleEn] = useState('');
  const [descriptionAr, setDescriptionAr] = useState('');
  const [defaultTemplateId, setDefaultTemplateId] = useState<string>('');
  const [formKind, setFormKind] = useState<FormKind>('external');
  const [platform, setPlatform] = useState<FormPlatform>('fillout');
  const [baseUrl, setBaseUrl] = useState('');
  const [erpnextTemplateName, setErpnextTemplateName] = useState('');
  const [isActive, setIsActive] = useState(true);
  const [importedSchema, setImportedSchema] = useState<InternalFormSchemaDefinition | null>(null);
  const [reqClinic, setReqClinic] = useState(false);
  const [reqOnline, setReqOnline] = useState(false);
  const [reqKeys, setReqKeys] = useState<PrefillSourceKey[]>([]);
  const [omitFromUrl, setOmitFromUrl] = useState(true);
  const [holdAiIfMissing, setHoldAiIfMissing] = useState(true);

  const [isPending, startTransition] = useTransition();
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [isImporting, setIsImporting] = useState(false);
  const [importMessage, setImportMessage] = useState<string | null>(null);

  useEffect(() => {
    if (form) {
      setFormId(form.formId);
      setTitleAr(form.titleAr);
      setTitleEn(form.titleEn);
      setDescriptionAr(form.descriptionAr || '');
      setDefaultTemplateId(form.defaultTemplateId || '');
      setFormKind(form.formKind);
      setPlatform(form.platform);
      setBaseUrl(form.baseUrl || '');
      setErpnextTemplateName(form.erpnextTemplateName || '');
      setIsActive(form.isActive);
      setImportedSchema(form.formSchema || null);
      const firstRule = form.formSchema?.dispatchRequirements?.rules?.[0];
      setReqClinic(Boolean(firstRule?.modalities.includes('physical-clinic')));
      setReqOnline(Boolean(firstRule?.modalities.includes('online-care')));
      setReqKeys(firstRule?.requiredKeys ?? []);
      setOmitFromUrl(Boolean(firstRule?.omitUrlKeys && firstRule.omitUrlKeys.length > 0));
      setHoldAiIfMissing(firstRule?.holdAiAnalysisIfMissing ?? true);
    } else {
      setFormId('');
      setTitleAr('');
      setTitleEn('');
      setDescriptionAr('');
      setDefaultTemplateId('');
      setFormKind('external');
      setPlatform('fillout');
      setBaseUrl('');
      setErpnextTemplateName('');
      setIsActive(true);
      setImportedSchema(null);
      setReqClinic(false);
      setReqOnline(false);
      setReqKeys([]);
      setOmitFromUrl(true);
      setHoldAiIfMissing(true);
    }
    setErrorMessage(null);
    setImportMessage(null);
  }, [form, open]);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMessage(null);

    const cleanId = formId.trim();
    const cleanTitleAr = titleAr.trim();
    const cleanTitleEn = titleEn.trim() || cleanTitleAr;

    if (!cleanId) {
      setErrorMessage('يرجى تحديد المعرف الفريد للنموذج (Form ID).');
      return;
    }
    if (!/^[a-zA-Z0-9_-]+$/.test(cleanId)) {
      setErrorMessage('معرف النموذج يجب أن يحتوي فقط على أحرف إنجليزية وأرقام وشرطات.');
      return;
    }
    if (!cleanTitleAr) {
      setErrorMessage('يرجى كتابة اسم النموذج بالعربية.');
      return;
    }
    if (formKind === 'external' && !baseUrl.trim()) {
      setErrorMessage('يرجى إدخال الرابط الخارجي للنموذج.');
      return;
    }

    startTransition(async () => {
      try {
        const finalBaseUrl =
          formKind === 'internal'
            ? `/portal/assessments/${cleanId}`
            : baseUrl.trim();

        const baseSchema: InternalFormSchemaDefinition =
          (formKind === 'internal' ? importedSchema : form?.formSchema) ?? { sections: [] };
        const selectedModalities: ConcreteCareModality[] = [
          ...(reqClinic ? (['physical-clinic'] as const) : []),
          ...(reqOnline ? (['online-care'] as const) : []),
        ];
        const dispatchRequirements: FormDispatchRequirements | undefined =
          selectedModalities.length > 0 && reqKeys.length > 0
            ? {
                rules: [
                  {
                    modalities: selectedModalities,
                    requiredKeys: reqKeys,
                    omitUrlKeys: omitFromUrl ? reqKeys : undefined,
                    blockDispatch: true,
                    holdAiAnalysisIfMissing: holdAiIfMissing,
                  },
                ],
              }
            : undefined;
        const mergedSchema: InternalFormSchemaDefinition = {
          ...baseSchema,
          dispatchRequirements,
        };

        const res = await upsertAssessmentFormAction({
          formId: cleanId,
          formKind,
          titleAr: cleanTitleAr,
          titleEn: cleanTitleEn,
          descriptionAr: descriptionAr.trim() || undefined,
          descriptionEn: undefined,
          defaultTemplateId: defaultTemplateId.trim() || null,
          platform: formKind === 'internal' ? 'internal' : platform,
          baseUrl: finalBaseUrl,
          urlParams: form?.urlParams ?? {
            codeKey: 'code',
            appointmentKey: 'appointment',
            phoneKey: 'phone',
            nameKey: 'name',
          },
          erpnextTemplateName: erpnextTemplateName.trim() || undefined,
          formSchema: mergedSchema,
          schemaAdapterKey:
            platform === 'google_forms'
              ? 'google_forms_v1'
              : formKind === 'internal'
              ? 'internal_form_v1'
              : form?.schemaAdapterKey || 'generic_qa_v1',
          isActive,
          sortOrder: form?.sortOrder ?? 100,
        });

        if (res.success) {
          onOpenChange(false);
          onSaved();
        } else {
          setErrorMessage(res.error || 'حدث خطأ أثناء حفظ النموذج.');
        }
      } catch (err) {
        setErrorMessage(err instanceof Error ? err.message : String(err));
      }
    });
  };

  const handleImportFromErpNext = async () => {
    if (!erpnextTemplateName.trim()) {
      setErrorMessage('يرجى كتابة اسم قالب ERPNext أولاً للاستيراد.');
      return;
    }
    setIsImporting(true);
    setErrorMessage(null);
    setImportMessage(null);
    try {
      const res = await fetchErpNextTemplateSchemaAction(erpnextTemplateName.trim());
      if (res.success && res.schema) {
        setImportedSchema(res.schema);
        const fieldCount = res.schema.sections.reduce((acc, s) => acc + s.fields.length, 0);
        setImportMessage(
          `${copy.importSuccess} (${res.schema.sections.length} أقسام، ${fieldCount} حقول)`
        );
      } else {
        setErrorMessage(res.error || 'فشل استيراد القالب من ERPNext');
      }
    } catch (err) {
      setErrorMessage(err instanceof Error ? err.message : 'فشل الاستيراد من ERPNext');
    } finally {
      setIsImporting(false);
    }
  };

  return (
    <Dialog.Root open={open} onOpenChange={onOpenChange}>
      <Dialog.Portal>
        <Dialog.Overlay className="fixed inset-0 bg-slate-900/40 backdrop-blur-sm z-50 animate-in fade-in duration-200" />
        <Dialog.Content
          dir="rtl"
          className="fixed left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 w-full max-w-lg bg-white rounded-2xl shadow-2xl border border-slate-200 z-50 p-6 space-y-5 animate-in zoom-in-95 duration-200 max-h-[90vh] overflow-y-auto"
        >
          {/* Header */}
          <div className="flex items-center justify-between border-b border-slate-100 pb-3">
            <div className="flex items-center gap-2.5">
              <div className="w-9 h-9 rounded-xl bg-purple-50 text-purple-700 flex items-center justify-center border border-purple-200">
                <FileText className="w-5 h-5" />
              </div>
              <div>
                <Dialog.Title className="text-base font-bold text-slate-900">
                  {isEditing ? copy.editTitle : copy.createTitle}
                </Dialog.Title>
                <Dialog.Description className="text-xs text-slate-500">
                  {assessmentsCopyAr.settings.catalog.subtitle}
                </Dialog.Description>
              </div>
            </div>
            <Dialog.Close asChild>
              <Button variant="ghost" size="icon" className="h-8 w-8 rounded-lg text-slate-400 hover:text-slate-600">
                <X className="w-4 h-4" />
              </Button>
            </Dialog.Close>
          </div>

          {/* Form */}
          <form onSubmit={handleSubmit} className="space-y-4">
            {errorMessage && (
              <div className="flex items-center gap-2 p-3 text-xs rounded-xl bg-rose-50 border border-rose-200 text-rose-800">
                <AlertCircle className="w-4 h-4 shrink-0 text-rose-600" />
                <span>{errorMessage}</span>
              </div>
            )}

            {importMessage && (
              <div className="flex items-center gap-2 p-3 text-xs rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-800">
                <CheckCircle className="w-4 h-4 shrink-0 text-emerald-600" />
                <span>{importMessage}</span>
              </div>
            )}

            {/* 1. Clinical Titles & Identity */}
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <label className="text-xs font-semibold text-slate-700">
                  {copy.titleLabel} <span className="text-rose-500">*</span>
                </label>
                <Input
                  value={titleAr}
                  onChange={(e) => setTitleAr(e.target.value)}
                  placeholder="تقييم حالة التغذية الأساسي"
                  disabled={isPending}
                  className="text-xs"
                />
              </div>

              <div className="space-y-1.5">
                <label className="text-xs font-semibold text-slate-700">
                  {copy.titleEnLabel || 'الاسم بالإنجليزية (Title EN)'}
                </label>
                <Input
                  value={titleEn}
                  onChange={(e) => setTitleEn(e.target.value)}
                  placeholder="Primary Nutritional Assessment"
                  disabled={isPending}
                  className="text-xs text-left font-mono"
                  dir="ltr"
                />
              </div>
            </div>

            {/* Description / Clinical Notes */}
            <div className="space-y-1.5">
              <label className="text-xs font-semibold text-slate-700">
                {copy.descriptionLabel}
              </label>
              <Textarea
                value={descriptionAr}
                onChange={(e: React.ChangeEvent<HTMLTextAreaElement>) => setDescriptionAr(e.target.value)}
                rows={2}
                placeholder="استمارة تقييم شاملة للعادات الغذائية، التاريخ المرضي، والقياسات الحيوية..."
                disabled={isPending}
                className="text-xs resize-none"
              />
            </div>

            {/* Linked Unified Message Template Selector */}
            <div className="p-3.5 rounded-xl bg-emerald-50/40 border border-emerald-200/80 space-y-2.5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <label className="text-xs font-extrabold text-[#1C3B2B] flex items-center gap-1.5">
                  <MessageSquareText className="w-3.5 h-3.5 text-[#C59B48]" />
                  <span>{isEn ? 'Linked Invitation Message Template' : 'قالب رسالة دعوة التقييم الموحّد'}</span>
                </label>
                <Link
                  href={
                    defaultTemplateId
                      ? MESSAGE_TEMPLATES_CONFIG.routes.detail(defaultTemplateId)
                      : MESSAGE_TEMPLATES_CONFIG.routes.catalog
                  }
                  target="_blank"
                  className="inline-flex items-center gap-1 text-[11px] font-bold text-[#9A7428] hover:text-[#1C3B2B]"
                >
                  <span>{isEn ? 'Edit in Template Studio' : 'تحرير في استوديو القوالب'}</span>
                  <ExternalLink className="w-3 h-3" />
                </Link>
              </div>

              <select
                value={defaultTemplateId}
                onChange={(e) => setDefaultTemplateId(e.target.value)}
                disabled={isPending}
                className="w-full text-xs h-9 rounded-lg border border-slate-300 bg-white px-2.5 text-slate-800 font-semibold focus:outline-none focus:ring-2 focus:ring-[#1C3B2B]"
              >
                <option value="">
                  {isEn
                    ? '— Default System Invitation (assessments.invitation) —'
                    : '— القالب الافتراضي للنظام (assessments.invitation) —'}
                </option>
                {assessmentTemplates.map((tpl) => (
                  <option key={tpl.id} value={tpl.id}>
                    {isEn ? tpl.titleEn : tpl.titleAr} ({tpl.templateKey || tpl.slug}) • v{tpl.version}
                  </option>
                ))}
              </select>

              {(() => {
                const selected =
                  assessmentTemplates.find((t) => t.id === defaultTemplateId) ??
                  assessmentTemplates.find((t) => t.templateKey === 'assessments.invitation') ??
                  null;
                if (!selected) return null;
                return (
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 pt-1">
                    <pre className="whitespace-pre-wrap rounded-lg bg-white border border-slate-200/80 p-2 text-[11px] text-slate-700 font-sans max-h-24 overflow-y-auto" dir="rtl">
                      {selected.bodyAr}
                    </pre>
                    <pre className="whitespace-pre-wrap rounded-lg bg-white border border-slate-200/80 p-2 text-[11px] text-slate-700 font-sans max-h-24 overflow-y-auto" dir="ltr">
                      {selected.bodyEn}
                    </pre>
                  </div>
                );
              })()}
            </div>

            {/* 2. Kind & Platform */}
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <label className="text-xs font-semibold text-slate-700">
                  {copy.kindLabel}
                </label>
                <select
                  value={formKind}
                  onChange={(e) => {
                    const newKind = e.target.value as FormKind;
                    setFormKind(newKind);
                    if (newKind === 'internal') {
                      setPlatform('internal');
                    } else if (platform === 'internal') {
                      setPlatform('fillout');
                    }
                  }}
                  disabled={isPending}
                  className="w-full text-xs h-9 rounded-lg border border-slate-300 bg-white px-2.5 text-slate-700 focus:outline-none focus:ring-2 focus:ring-purple-500"
                >
                  <option value="external">{assessmentsCopyAr.settings.catalog.kinds.external}</option>
                  <option value="internal">{assessmentsCopyAr.settings.catalog.kinds.internal}</option>
                </select>
              </div>

              <div className="space-y-1.5">
                <label className="text-xs font-semibold text-slate-700">
                  {copy.platformLabel}
                </label>
                <select
                  value={platform}
                  onChange={(e) => setPlatform(e.target.value as FormPlatform)}
                  disabled={isPending || formKind === 'internal'}
                  className="w-full text-xs h-9 rounded-lg border border-slate-300 bg-white px-2.5 text-slate-700 focus:outline-none focus:ring-2 focus:ring-purple-500 disabled:bg-slate-50 disabled:text-slate-400"
                >
                  {formKind === 'internal' ? (
                    <option value="internal">{copy.platforms.internal}</option>
                  ) : (
                    <>
                      <option value="fillout">{copy.platforms.fillout}</option>
                      <option value="tally">{copy.platforms.tally}</option>
                      <option value="google_forms">{copy.platforms.google_forms}</option>
                    </>
                  )}
                </select>
              </div>
            </div>

            {/* External URL (if external) */}
            {formKind === 'external' && (
              <div className="space-y-1.5">
                <label className="text-xs font-semibold text-slate-700">
                  {copy.externalUrlLabel} <span className="text-rose-500">*</span>
                </label>
                <Input
                  value={baseUrl}
                  onChange={(e) => setBaseUrl(e.target.value)}
                  placeholder="https://forms.fillout.com/t/..."
                  disabled={isPending}
                  className="font-mono text-xs text-left"
                  dir="ltr"
                />
                <p className="text-[11px] text-slate-400">{copy.externalUrlHint}</p>
              </div>
            )}

            {/* ERPNext Template Name & Import */}
            <div className="space-y-1.5">
              <div className="flex items-center justify-between">
                <label className="text-xs font-semibold text-slate-700">
                  {copy.erpnextTemplateLabel}
                </label>
                {formKind === 'internal' && (
                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    onClick={handleImportFromErpNext}
                    disabled={isImporting || isPending}
                    className="h-6 text-[11px] text-purple-700 hover:text-purple-800 hover:bg-purple-50 gap-1 px-1.5"
                  >
                    {isImporting ? (
                      <Loader2 className="w-3 h-3 animate-spin" />
                    ) : (
                      <Download className="w-3 h-3" />
                    )}
                    <span>{isImporting ? copy.importingFromErpnext : copy.importFromErpnextBtn}</span>
                  </Button>
                )}
              </div>
              <Input
                value={erpnextTemplateName}
                onChange={(e) => setErpnextTemplateName(e.target.value)}
                placeholder="Nutrition Assessment Template"
                disabled={isPending}
                className="text-xs"
              />
              <p className="text-[11px] text-slate-400">{copy.erpnextTemplateHint}</p>
            </div>

            {/* 3. Technical Identifier & Integration Section */}
            <div className="p-3.5 rounded-xl bg-slate-50/80 border border-slate-200/80 space-y-2">
              <div className="flex items-center justify-between">
                <label className="text-xs font-semibold text-slate-800">
                  {formKind === 'external' ? copy.formIdLabelExternal : copy.formIdLabelInternal}
                  <span className="text-rose-500"> *</span>
                </label>
                <span className="text-[10px] text-slate-400 font-mono">
                  {isEditing ? 'معرف غير قابل للتعديل' : 'معرف فريد'}
                </span>
              </div>
              <Input
                value={formId}
                onChange={(e) => setFormId(e.target.value)}
                placeholder={formKind === 'external' ? 'evu5SnvQzaus' : 'primary_diet_intake_v1'}
                disabled={isEditing || isPending}
                className="font-mono text-xs text-left bg-white"
                dir="ltr"
              />
              <p className="text-[11px] text-slate-500 leading-relaxed">
                {formKind === 'external' ? copy.formIdHintExternal : copy.formIdHintInternal}
              </p>
            </div>

            {/* 4. Dispatch Prerequisites Gate */}
            <div className="p-3.5 rounded-xl bg-amber-50/40 border border-amber-200/80 space-y-3">
              <div className="flex items-start gap-2">
                <ShieldCheck className="w-4 h-4 text-amber-700 shrink-0 mt-0.5" />
                <div>
                  <div className="text-xs font-bold text-slate-800">{copy.prerequisites.title}</div>
                  <p className="text-[11px] text-slate-500">{copy.prerequisites.subtitle}</p>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                <label className="flex items-center gap-2 text-xs text-slate-700 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={reqClinic}
                    onChange={(e) => setReqClinic(e.target.checked)}
                    disabled={isPending}
                    className="rounded border-slate-300 text-[#1C3B2B] focus:ring-[#1C3B2B]"
                  />
                  <span>{copy.prerequisites.requireInClinicLabel}</span>
                </label>
                <label className="flex items-center gap-2 text-xs text-slate-700 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={reqOnline}
                    onChange={(e) => setReqOnline(e.target.checked)}
                    disabled={isPending}
                    className="rounded border-slate-300 text-[#1C3B2B] focus:ring-[#1C3B2B]"
                  />
                  <span>{copy.prerequisites.requireOnlineLabel}</span>
                </label>
              </div>

              {(reqClinic || reqOnline) && (
                <>
                  <div className="space-y-1.5">
                    <div className="text-[11px] font-semibold text-slate-700">
                      {copy.prerequisites.requiredFieldsLabel}
                    </div>
                    <div className="flex flex-wrap gap-1.5">
                      {CONFIGURABLE_PREREQUISITE_KEYS.map((key) => {
                        const selected = reqKeys.includes(key);
                        const label =
                          (
                            assessmentsCopyAr.modal.prerequisites.fieldLabels as Record<
                              PrefillSourceKey,
                              string
                            >
                          )[key] || key;
                        return (
                          <button
                            key={key}
                            type="button"
                            disabled={isPending}
                            onClick={() =>
                              setReqKeys((prev) =>
                                prev.includes(key)
                                  ? prev.filter((k) => k !== key)
                                  : [...prev, key]
                              )
                            }
                            className={`px-2.5 py-1 rounded-lg border text-[11px] font-semibold transition-colors cursor-pointer ${
                              selected
                                ? 'bg-[#1C3B2B] text-white border-[#1C3B2B]'
                                : 'bg-white text-slate-700 border-slate-200 hover:border-amber-300'
                            }`}
                          >
                            {label}
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  <div className="space-y-1.5 pt-1">
                    <label className="flex items-center gap-2 text-[11px] text-slate-700 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={omitFromUrl}
                        onChange={(e) => setOmitFromUrl(e.target.checked)}
                        disabled={isPending}
                        className="rounded border-slate-300 text-[#1C3B2B]"
                      />
                      <span>{copy.prerequisites.omitFromUrlLabel}</span>
                    </label>
                    <label className="flex items-center gap-2 text-[11px] text-slate-700 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={holdAiIfMissing}
                        onChange={(e) => setHoldAiIfMissing(e.target.checked)}
                        disabled={isPending}
                        className="rounded border-slate-300 text-[#1C3B2B]"
                      />
                      <span>{copy.prerequisites.holdAiLabel}</span>
                    </label>
                  </div>
                </>
              )}
            </div>

            {/* Active Toggle */}
            <div className="flex items-center justify-between p-3 rounded-xl bg-slate-50 border border-slate-200">
              <span className="text-xs font-semibold text-slate-700">
                {copy.activeLabel}
              </span>
              <Switch
                checked={isActive}
                onCheckedChange={setIsActive}
                disabled={isPending}
              />
            </div>

            {/* Actions */}
            <div className="flex items-center justify-end gap-2 pt-2 border-t border-slate-100">
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => onOpenChange(false)}
                disabled={isPending}
                className="text-xs"
              >
                {copy.cancelBtn}
              </Button>
              <Button
                type="submit"
                size="sm"
                disabled={isPending}
                className="text-xs gap-1.5 bg-purple-600 hover:bg-purple-700 text-white"
              >
                {isPending ? (
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                ) : (
                  <Save className="w-3.5 h-3.5" />
                )}
                <span>{isPending ? copy.savingBtn : copy.saveBtn}</span>
              </Button>
            </div>
          </form>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
