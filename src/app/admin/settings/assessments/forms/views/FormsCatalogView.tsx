'use client';

import React, { useState, useTransition } from 'react';
import { useRouter } from 'next/navigation';
import {
  FileText,
  Plus,
  Edit2,
  ExternalLink,
  Globe,
  Database,
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Switch } from '@/components/ui/switch';
import { Card, CardContent } from '@/components/ui/card';
import { assessmentsCopyAr } from '@/copy/assessments.ar';
import { toggleAssessmentFormActiveAction } from '@/actions/assessment-settings';
import { FormDefinitionDialog } from './FormDefinitionDialog';
import type { AssessmentFormDefinition } from '@/modules/assessments/domain/assessment.types';
import type { MessageTemplateDTO } from '@/modules/communications/domain/templates/message-template.types';

interface Props {
  initialForms: AssessmentFormDefinition[];
  assessmentTemplates?: readonly MessageTemplateDTO[];
  locale?: 'ar' | 'en';
}

export function FormsCatalogView({
  initialForms,
  assessmentTemplates = [],
  locale = 'ar',
}: Props) {
  const router = useRouter();
  const copy = assessmentsCopyAr.settings.catalog;

  const [forms, setForms] = useState<AssessmentFormDefinition[]>(initialForms);
  const [selectedForm, setSelectedForm] = useState<AssessmentFormDefinition | null>(null);
  const [isDialogOpen, setIsDialogOpen] = useState(false);
  const [, startTransition] = useTransition();
  const [togglingId, setTogglingId] = useState<string | null>(null);

  const handleOpenCreate = () => {
    setSelectedForm(null);
    setIsDialogOpen(true);
  };

  const handleOpenEdit = (form: AssessmentFormDefinition) => {
    setSelectedForm(form);
    setIsDialogOpen(true);
  };

  const handleToggleActive = (formId: string, currentActive: boolean) => {
    setTogglingId(formId);
    startTransition(async () => {
      try {
        const res = await toggleAssessmentFormActiveAction(formId, !currentActive);
        if (res.success) {
          setForms((prev) =>
            prev.map((f) => (f.formId === formId ? { ...f, isActive: !currentActive } : f))
          );
          router.refresh();
        } else {
          alert(res.error || 'فشل تحديث حالة النموذج');
        }
      } catch (err) {
        alert(err instanceof Error ? err.message : String(err));
      } finally {
        setTogglingId(null);
      }
    });
  };

  const handleSaved = () => {
    router.refresh();
  };

  return (
    <div className="space-y-4">
      {/* View Sub-Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h2 className="text-base font-bold text-slate-800 flex items-center gap-2">
            <FileText className="w-4 h-4 text-purple-600" />
            <span>{copy.title}</span>
          </h2>
          <p className="text-xs text-slate-500 mt-0.5">{copy.subtitle}</p>
        </div>

        <Button
          type="button"
          size="sm"
          onClick={handleOpenCreate}
          className="text-xs gap-1.5 bg-purple-600 hover:bg-purple-700 text-white self-start sm:self-auto h-8 px-3"
        >
          <Plus className="w-3.5 h-3.5" />
          <span>{copy.addFormBtn}</span>
        </Button>
      </div>

      {/* Forms Table Card */}
      <Card className="border-slate-200 shadow-sm overflow-hidden">
        <CardContent className="p-0">
          {forms.length === 0 ? (
            <div className="p-12 text-center text-slate-400">
              <FileText className="w-8 h-8 mx-auto mb-2 text-slate-300" />
              <p className="text-sm font-medium">{copy.emptyForms}</p>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-right text-xs">
                <thead>
                  <tr className="bg-slate-50/80 border-b border-slate-200 text-slate-600 font-semibold">
                    <th className="py-3 px-4">{copy.table.formAndPurpose}</th>
                    <th className="py-3 px-4">{copy.table.kind}</th>
                    <th className="py-3 px-4">{copy.table.platform}</th>
                    <th className="py-3 px-4">{copy.table.template}</th>
                    <th className="py-3 px-4 text-center">{copy.table.status}</th>
                    <th className="py-3 px-4 text-center">{copy.table.actions}</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {forms.map((item) => (
                    <tr
                      key={item.formId}
                      className={`hover:bg-slate-50/70 transition-colors ${
                        !item.isActive ? 'opacity-60 bg-slate-50/30' : ''
                      }`}
                    >
                      {/* Title, Clinical Purpose & External/Internal ID */}
                      <td className="py-3.5 px-4">
                        <div className="font-semibold text-slate-900 text-sm">{item.titleAr}</div>
                        {item.titleEn && (
                          <div className="text-[11px] text-slate-400 font-medium">
                            {item.titleEn}
                          </div>
                        )}
                        {item.descriptionAr && (
                          <div className="text-[11px] text-slate-500 line-clamp-1 mt-0.5">
                            {item.descriptionAr}
                          </div>
                        )}
                        <div className="mt-1.5 flex items-center gap-1.5">
                          {item.formKind === 'external' ? (
                            <span className="inline-flex items-center gap-1 font-mono text-[10px] text-slate-600 bg-slate-100 px-2 py-0.5 rounded border border-slate-200">
                              <span className="text-slate-400 font-sans">{copy.table.externalIdBadge}:</span>
                              <span className="font-semibold text-slate-800">{item.formId}</span>
                            </span>
                          ) : (
                            <span className="inline-flex items-center gap-1 font-mono text-[10px] text-emerald-800 bg-emerald-50 px-2 py-0.5 rounded border border-emerald-200">
                              <span className="text-emerald-600 font-sans">{copy.table.internalIdBadge}:</span>
                              <span className="font-semibold">{item.formId}</span>
                            </span>
                          )}
                        </div>
                      </td>

                      {/* Kind Badge */}
                      <td className="py-3.5 px-4">
                        {item.formKind === 'internal' ? (
                          <Badge variant="outline" className="text-[10px] bg-emerald-50 text-emerald-700 border-emerald-200">
                            {copy.kinds.internal}
                          </Badge>
                        ) : (
                          <Badge variant="outline" className="text-[10px] bg-sky-50 text-sky-700 border-sky-200">
                            {copy.kinds.external}
                          </Badge>
                        )}
                      </td>

                      {/* Platform */}
                      <td className="py-3.5 px-4">
                        <div className="flex items-center gap-1.5">
                          {item.platform === 'internal' ? (
                            <Database className="w-3.5 h-3.5 text-emerald-600" />
                          ) : (
                            <Globe className="w-3.5 h-3.5 text-sky-600" />
                          )}
                          <span className="capitalize font-medium text-slate-700">
                            {item.platform === 'google_forms' ? 'Google Forms' : item.platform}
                          </span>
                          {item.baseUrl && item.formKind === 'external' && (
                            <a
                              href={item.baseUrl}
                              target="_blank"
                              rel="noreferrer"
                              className="text-slate-400 hover:text-slate-600"
                              title={item.baseUrl}
                            >
                              <ExternalLink className="w-3 h-3" />
                            </a>
                          )}
                        </div>
                      </td>

                      {/* ERPNext Template & Linked Message Template */}
                      <td className="py-3.5 px-4 text-slate-600 space-y-1">
                        {item.erpnextTemplateName ? (
                          <div className="font-mono text-[11px] text-purple-700 bg-purple-50 px-1.5 py-0.5 rounded border border-purple-200 w-fit">
                            {item.erpnextTemplateName}
                          </div>
                        ) : (
                          <span className="text-slate-400 text-[11px]">—</span>
                        )}
                        {item.defaultTemplateId && (() => {
                          const linked = assessmentTemplates.find((t) => t.id === item.defaultTemplateId);
                          return (
                            <div className="text-[10px] font-semibold text-[#1C3B2B] bg-emerald-50 border border-emerald-200 px-1.5 py-0.5 rounded w-fit">
                              {linked
                                ? `${locale === 'en' ? linked.titleEn : linked.titleAr} (v${linked.version})`
                                : item.defaultTemplateId}
                            </div>
                          );
                        })()}
                      </td>

                      {/* Active Toggle */}
                      <td className="py-3.5 px-4 text-center">
                        <div className="flex items-center justify-center">
                          <Switch
                            checked={item.isActive}
                            onCheckedChange={() => handleToggleActive(item.formId, item.isActive)}
                            disabled={togglingId === item.formId}
                          />
                        </div>
                      </td>

                      {/* Actions */}
                      <td className="py-3.5 px-4 text-center">
                        <Button
                          variant="ghost"
                          size="sm"
                          onClick={() => handleOpenEdit(item)}
                          className="h-7 w-7 p-0 text-slate-500 hover:text-purple-600 hover:bg-purple-50 rounded-lg"
                        >
                          <Edit2 className="w-3.5 h-3.5" />
                        </Button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </CardContent>
      </Card>

      {/* Form Definition Dialog */}
      <FormDefinitionDialog
        open={isDialogOpen}
        onOpenChange={setIsDialogOpen}
        form={selectedForm}
        assessmentTemplates={assessmentTemplates}
        locale={locale}
        onSaved={handleSaved}
      />
    </div>
  );
}
