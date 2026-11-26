'use client';

import React, { useState, useTransition } from 'react';
import { useRouter } from 'next/navigation';
import {
  Sliders,
  Plus,
  Edit2,
  Send,
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Switch } from '@/components/ui/switch';
import { Card, CardContent } from '@/components/ui/card';
import { assessmentsCopyAr } from '@/copy/assessments.ar';
import { toggleAssignmentRuleActiveAction } from '@/actions/assessment-settings';
import { AssignmentRuleDialog } from './AssignmentRuleDialog';
import type {
  AssessmentAssignmentRule,
  AssessmentFormDefinition,
} from '@/modules/assessments/domain/assessment.types';

interface Props {
  initialRules: AssessmentAssignmentRule[];
  availableForms: AssessmentFormDefinition[];
}

export function AssignmentRulesView({
  initialRules,
  availableForms,
}: Props) {
  const router = useRouter();
  const copy = assessmentsCopyAr.settings.rules;

  const [rules, setRules] = useState<AssessmentAssignmentRule[]>(initialRules);
  const [selectedRule, setSelectedRule] = useState<AssessmentAssignmentRule | null>(null);
  const [isDialogOpen, setIsDialogOpen] = useState(false);
  const [, startTransition] = useTransition();
  const [togglingId, setTogglingId] = useState<string | null>(null);

  const handleOpenCreate = () => {
    setSelectedRule(null);
    setIsDialogOpen(true);
  };

  const handleOpenEdit = (rule: AssessmentAssignmentRule) => {
    setSelectedRule(rule);
    setIsDialogOpen(true);
  };

  const handleToggleActive = (ruleId: string, currentActive: boolean) => {
    setTogglingId(ruleId);
    startTransition(async () => {
      try {
        const res = await toggleAssignmentRuleActiveAction(ruleId, !currentActive);
        if (res.success) {
          setRules((prev) =>
            prev.map((r) => (r.id === ruleId ? { ...r, isActive: !currentActive } : r))
          );
          router.refresh();
        } else {
          alert(res.error || 'فشل تحديث حالة القاعدة');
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
            <Sliders className="w-4 h-4 text-purple-600" />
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
          <span>{copy.addRuleBtn}</span>
        </Button>
      </div>

      {/* Rules Table Card */}
      <Card className="border-slate-200 shadow-sm overflow-hidden">
        <CardContent className="p-0">
          {rules.length === 0 ? (
            <div className="p-12 text-center text-slate-400">
              <Sliders className="w-8 h-8 mx-auto mb-2 text-slate-300" />
              <p className="text-sm font-medium">{copy.emptyRules}</p>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-right text-xs">
                <thead>
                  <tr className="bg-slate-50/80 border-b border-slate-200 text-slate-600 font-semibold">
                    <th className="py-3 px-4 text-center">{copy.table.priority}</th>
                    <th className="py-3 px-4">{copy.table.name}</th>
                    <th className="py-3 px-4">{copy.table.targetForm}</th>
                    <th className="py-3 px-4">{copy.table.matchScope}</th>
                    <th className="py-3 px-4">{copy.table.assignmentMode}</th>
                    <th className="py-3 px-4">{copy.table.deliveryChannel}</th>
                    <th className="py-3 px-4 text-center">{copy.table.status}</th>
                    <th className="py-3 px-4 text-center">{copy.table.actions}</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {rules.map((rule) => (
                    <tr
                      key={rule.id}
                      className={`hover:bg-slate-50/70 transition-colors ${
                        !rule.isActive ? 'opacity-60 bg-slate-50/30' : ''
                      }`}
                    >
                      {/* Priority */}
                      <td className="py-3.5 px-4 text-center font-mono font-bold text-slate-600">
                        <span className="inline-flex items-center justify-center w-6 h-6 rounded-full bg-slate-100 text-slate-700 text-[11px]">
                          {rule.priority}
                        </span>
                      </td>

                      {/* Name & ID */}
                      <td className="py-3.5 px-4">
                        <div className="font-semibold text-slate-900">{rule.ruleName}</div>
                        <div className="font-mono text-[10px] text-slate-400 mt-0.5">
                          {rule.id}
                        </div>
                      </td>

                      {/* Target Form */}
                      <td className="py-3.5 px-4">
                        {(() => {
                          const targetForm = availableForms.find((item) => item.formId === rule.formId);
                          if (!targetForm) {
                            return (
                              <div className="font-mono text-xs text-purple-700">
                                {rule.formId}
                              </div>
                            );
                          }
                          return (
                            <div>
                              <div className="font-semibold text-slate-900 text-xs">
                                {targetForm.titleAr}
                              </div>
                              {targetForm.titleEn && (
                                <div className="text-[10px] text-slate-400 font-medium">
                                  {targetForm.titleEn}
                                </div>
                              )}
                              <div className="mt-1 flex items-center gap-1.5 text-[10px]">
                                {targetForm.formKind === 'external' ? (
                                  <span className="inline-flex items-center gap-1 font-mono text-slate-600 bg-slate-100 px-1.5 py-0.5 rounded border border-slate-200">
                                    <span className="text-slate-400 font-sans">
                                      {copy.table.externalIdLabel || 'المعرف الخارجي'}:
                                    </span>
                                    <span className="font-semibold text-slate-800">
                                      {rule.formId}
                                    </span>
                                    <span className="text-slate-400 font-sans">
                                      ({targetForm.platform})
                                    </span>
                                  </span>
                                ) : (
                                  <span className="inline-flex items-center gap-1 font-mono text-emerald-800 bg-emerald-50 px-1.5 py-0.5 rounded border border-emerald-200">
                                    <span className="text-emerald-600 font-sans">
                                      {copy.table.internalIdLabel || 'المعرف الداخلي'}:
                                    </span>
                                    <span className="font-semibold">
                                      {rule.formId}
                                    </span>
                                  </span>
                                )}
                              </div>
                            </div>
                          );
                        })()}
                      </td>

                      {/* Match Scope & Value */}
                      <td className="py-3.5 px-4">
                        <span className="font-medium text-slate-700">
                          {copy.scopes[rule.matchScope] || rule.matchScope}
                        </span>
                        {rule.matchValue && (
                          <div className="font-mono text-[11px] text-slate-500 bg-slate-100 px-1.5 py-0.5 rounded inline-block mt-0.5 mr-1 border border-slate-200">
                            {rule.matchValue}
                          </div>
                        )}
                      </td>

                      {/* Assignment Mode */}
                      <td className="py-3.5 px-4">
                        {rule.assignmentMode === 'auto_on_booking' ? (
                          <Badge variant="outline" className="text-[10px] bg-emerald-50 text-emerald-700 border-emerald-200">
                            {copy.modes.auto_on_booking}
                          </Badge>
                        ) : rule.assignmentMode === 'auto_attach_manual_send' ? (
                          <Badge variant="outline" className="text-[10px] bg-blue-50 text-blue-700 border-blue-200">
                            {copy.modes.auto_attach_manual_send}
                          </Badge>
                        ) : (
                          <Badge variant="outline" className="text-[10px] bg-amber-50 text-amber-700 border-amber-200">
                            {copy.modes.manual_only}
                          </Badge>
                        )}
                      </td>

                      {/* Delivery Channel */}
                      <td className="py-3.5 px-4">
                        <div className="flex items-center gap-1 text-slate-600">
                          <Send className="w-3 h-3 text-slate-400" />
                          <span>{copy.channels[rule.dispatchChannels[0] || 'whatsapp'] || rule.dispatchChannels[0]}</span>
                        </div>
                      </td>

                      {/* Active Toggle */}
                      <td className="py-3.5 px-4 text-center">
                        <div className="flex items-center justify-center">
                          <Switch
                            checked={rule.isActive}
                            onCheckedChange={() => handleToggleActive(rule.id, rule.isActive)}
                            disabled={togglingId === rule.id}
                          />
                        </div>
                      </td>

                      {/* Actions */}
                      <td className="py-3.5 px-4 text-center">
                        <Button
                          variant="ghost"
                          size="sm"
                          onClick={() => handleOpenEdit(rule)}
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

      {/* Rule Dialog */}
      <AssignmentRuleDialog
        open={isDialogOpen}
        onOpenChange={setIsDialogOpen}
        rule={selectedRule}
        availableForms={availableForms}
        onSaved={handleSaved}
      />
    </div>
  );
}
