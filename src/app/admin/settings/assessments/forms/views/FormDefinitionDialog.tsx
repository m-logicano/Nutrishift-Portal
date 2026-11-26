/* eslint-disable react-hooks/set-state-in-effect */
'use client';

import React, { useState, useEffect, useTransition } from 'react';
import * as Dialog from '@radix-ui/react-dialog';
import {
  X,
  FileText,
  AlertCircle,
  Save,
  CheckCircle,
  Download,
  Loader2,
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { Switch } from '@/components/ui/switch';
import { assessmentsCopyAr } from '@/copy/assessments.ar';
import {
  upsertAssessmentFormAction,
  fetchErpNextTemplateSchemaAction,
} from '@/actions/assessment-settings';
import type {
  AssessmentFormDefinition,
  FormKind,
  FormPlatform,
  InternalFormSchemaDefinition,
} from '@/modules/assessments/domain/assessment.types';

interface Props {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  form: AssessmentFormDefinition | null;
  onSaved: () => void;
}

export function FormDefinitionDialog({
  open,
  onOpenChange,
  form,
  onSaved,
}: Props) {
  const isEditing = Boolean(form);
  const copy = assessmentsCopyAr.settings.catalog.dialog;

  const [formId, setFormId] = useState('');
  const [titleAr, setTitleAr] = useState('');
  const [titleEn, setTitleEn] = useState('');
  const [descriptionAr, setDescriptionAr] = useState('');
  const [formKind, setFormKind] = useState<FormKind>('external');
  const [platform, setPlatform] = useState<FormPlatform>('fillout');
  const [baseUrl, setBaseUrl] = useState('');
  const [erpnextTemplateName, setErpnextTemplateName] = useState('');
  const [isActive, setIsActive] = useState(true);
  const [importedSchema, setImportedSchema] = useState<InternalFormSchemaDefinition | null>(null);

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
      setFormKind(form.formKind);
      setPlatform(form.platform);
      setBaseUrl(form.baseUrl || '');
      setErpnextTemplateName(form.erpnextTemplateName || '');
      setIsActive(form.isActive);
      setImportedSchema(form.formSchema || null);
    } else {
      setFormId('');
      setTitleAr('');
      setTitleEn('');
      setDescriptionAr('');
      setFormKind('external');
      setPlatform('fillout');
      setBaseUrl('');
      setErpnextTemplateName('');
      setIsActive(true);
      setImportedSchema(null);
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

        const res = await upsertAssessmentFormAction({
          formId: cleanId,
          formKind,
          titleAr: cleanTitleAr,
          titleEn: cleanTitleEn,
          descriptionAr: descriptionAr.trim() || undefined,
          descriptionEn: undefined,
          platform: formKind === 'internal' ? 'internal' : platform,
          baseUrl: finalBaseUrl,
          urlParams: form?.urlParams ?? {
            codeKey: 'code',
            appointmentKey: 'appointment',
            phoneKey: 'phone',
            nameKey: 'name',
          },
          erpnextTemplateName: erpnextTemplateName.trim() || undefined,
          formSchema: formKind === 'internal' ? importedSchema : form?.formSchema ?? undefined,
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
