'use client';

import React, { useState } from 'react';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogFooter,
} from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { Switch } from '@/components/ui/switch';
import { Loader2 } from 'lucide-react';
import type { AdminUiLocale } from '@/config/locale';
import { assessmentsCopyAr } from '@/copy/assessments.ar';
import { assessmentsCopyEn } from '@/copy/assessments.en';
import {
  CLINICAL_ACTION_CATEGORIES,
  CLINICAL_ACTION_TYPES,
  CONDITION_OPERATORS,
  type ConditionOperator,
} from '@/config/clinical-actions';
import type {
  ClinicalActionRule,
  UpsertClinicalActionRuleInput,
} from '@/modules/clinical-actions/domain/clinical-action.types';

interface ClinicalActionRuleDialogProps {
  isOpen: boolean;
  onClose: () => void;
  rule: ClinicalActionRule | null;
  onSave: (input: UpsertClinicalActionRuleInput) => Promise<void>;
  locale?: AdminUiLocale;
}

function ClinicalActionRuleDialogForm({
  isOpen,
  onClose,
  rule,
  onSave,
  locale = 'ar',
}: ClinicalActionRuleDialogProps) {
  const copy = locale === 'en' ? assessmentsCopyEn.clinicalActions : assessmentsCopyAr.clinicalActions;
  const dialogCopy = copy.dialog;

  const firstCondition = rule?.conditionLogic[0] ?? {
    field: 'eatingBehavior.earlyHunger',
    operator: 'eq',
    value: 'yes',
  };

  const [ruleName, setRuleName] = useState(rule?.ruleName ?? '');
  const [category, setCategory] = useState<ClinicalActionRule['category']>(rule?.category ?? 'eating_behavior');
  const [targetConditionCode, setTargetConditionCode] = useState(rule?.targetConditionCode ?? '');
  const [conditionField, setConditionField] = useState(firstCondition.field);
  const [conditionOperator, setConditionOperator] = useState<ConditionOperator>(firstCondition.operator);
  const [conditionValue, setConditionValue] = useState(
    firstCondition.value !== undefined ? String(firstCondition.value) : ''
  );
  const [actionType, setActionType] = useState<ClinicalActionRule['actionType']>(rule?.actionType ?? 'dietary_protocol');
  const [actionTitleAr, setActionTitleAr] = useState(rule?.actionTitleAr ?? '');
  const [actionTitleEn, setActionTitleEn] = useState(rule?.actionTitleEn ?? '');
  const [actionDescriptionAr, setActionDescriptionAr] = useState(rule?.actionDescriptionAr ?? '');
  const [actionDescriptionEn, setActionDescriptionEn] = useState(rule?.actionDescriptionEn ?? '');
  const [dietaryTagsString, setDietaryTagsString] = useState(rule ? rule.dietaryTags.join(', ') : '');
  const [severity, setSeverity] = useState<ClinicalActionRule['severity']>(rule?.severity ?? 'advisory');
  const [priority, setPriority] = useState<number>(rule?.priority ?? 100);
  const [isActive, setIsActive] = useState<boolean>(rule?.isActive ?? true);
  const [isSaving, setIsSaving] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    setIsSaving(true);

    try {
      const parsedTags = dietaryTagsString
        .split(',')
        .map((t) => t.trim())
        .filter(Boolean);

      let parsedValue: string | number | boolean = conditionValue;
      if (conditionOperator === 'gt' || conditionOperator === 'gte' || conditionOperator === 'lt' || conditionOperator === 'lte') {
        const num = Number(conditionValue);
        if (!isNaN(num)) parsedValue = num;
      } else if (conditionValue.toLowerCase() === 'true') {
        parsedValue = true;
      } else if (conditionValue.toLowerCase() === 'false') {
        parsedValue = false;
      }

      await onSave({
        id: rule ? rule.id : undefined,
        ruleName,
        category,
        targetConditionCode: targetConditionCode.trim().toUpperCase(),
        conditionLogic: [
          {
            field: conditionField.trim(),
            operator: conditionOperator,
            value: parsedValue,
          },
        ],
        actionType,
        actionTitleAr,
        actionTitleEn,
        actionDescriptionAr,
        actionDescriptionEn,
        dietaryTags: parsedTags,
        severity,
        priority: Number(priority) || 100,
        isActive,
      });

      onClose();
    } catch (err: unknown) {
      setErrorMsg(err instanceof Error ? err.message : 'Error saving rule');
    } finally {
      setIsSaving(false);
    }
  };

  const selectClassName =
    'w-full h-9 rounded-md border border-input bg-transparent px-3 py-1 text-xs shadow-xs focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring disabled:cursor-not-allowed disabled:opacity-50';

  return (
    <Dialog open={isOpen} onOpenChange={(open) => !isSaving && !open && onClose()}>
      <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto p-6">
        <form onSubmit={handleSubmit} className="space-y-4">
          <DialogHeader>
            <DialogTitle className="text-lg font-bold text-[#1C3B2B] dark:text-emerald-400">
              {rule ? dialogCopy.editTitle : dialogCopy.createTitle}
            </DialogTitle>
            <DialogDescription className="text-xs text-muted-foreground">
              {copy.pageSubtitle}
            </DialogDescription>
          </DialogHeader>

          {errorMsg && (
            <div className="p-3 rounded-lg bg-destructive/10 text-destructive text-xs">
              {errorMsg}
            </div>
          )}

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="space-y-1.5 md:col-span-2">
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300">
                {dialogCopy.ruleNameLabel}
              </label>
              <Input
                required
                value={ruleName}
                onChange={(e) => setRuleName(e.target.value)}
                placeholder="e.g. Early Hunger Volumetric Protocol"
                className="text-xs"
              />
            </div>

            <div className="space-y-1.5">
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300">
                {dialogCopy.categoryLabel}
              </label>
              <select
                className={selectClassName}
                value={category}
                onChange={(e) => setCategory(e.target.value as ClinicalActionRule['category'])}
              >
                {CLINICAL_ACTION_CATEGORIES.map((cat) => (
                  <option key={cat} value={cat}>
                    {copy.categories[cat]}
                  </option>
                ))}
              </select>
            </div>

            <div className="space-y-1.5">
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300">
                {dialogCopy.targetConditionCodeLabel}
              </label>
              <Input
                required
                value={targetConditionCode}
                onChange={(e) => setTargetConditionCode(e.target.value)}
                placeholder="e.g. EARLY_HUNGER, IBS, UNDERWEIGHT"
                className="text-xs font-mono uppercase"
              />
            </div>

            <div className="space-y-1.5">
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300">
                {dialogCopy.conditionFieldLabel}
              </label>
              <Input
                required
                value={conditionField}
                onChange={(e) => setConditionField(e.target.value)}
                placeholder="e.g. eatingBehavior.earlyHunger"
                className="text-xs font-mono"
              />
            </div>

            <div className="grid grid-cols-2 gap-2">
              <div className="space-y-1.5">
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300">
                  {dialogCopy.conditionOperatorLabel}
                </label>
                <select
                  className={selectClassName}
                  value={conditionOperator}
                  onChange={(e) => setConditionOperator(e.target.value as ConditionOperator)}
                >
                  {CONDITION_OPERATORS.map((op) => (
                    <option key={op} value={op}>
                      {op}
                    </option>
                  ))}
                </select>
              </div>

              <div className="space-y-1.5">
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300">
                  {dialogCopy.conditionValueLabel}
                </label>
                <Input
                  value={conditionValue}
                  onChange={(e) => setConditionValue(e.target.value)}
                  placeholder="e.g. yes or 18.5"
                  className="text-xs font-mono"
                />
              </div>
            </div>

            <div className="space-y-1.5">
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300">
                {dialogCopy.actionTypeLabel}
              </label>
              <select
                className={selectClassName}
                value={actionType}
                onChange={(e) => setActionType(e.target.value as ClinicalActionRule['actionType'])}
              >
                {CLINICAL_ACTION_TYPES.map((type) => (
                  <option key={type} value={type}>
                    {copy.actionTypes[type]}
                  </option>
                ))}
              </select>
            </div>

            <div className="space-y-1.5">
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300">
                {dialogCopy.severityLabel}
              </label>
              <select
                className={selectClassName}
                value={severity}
                onChange={(e) => setSeverity(e.target.value as ClinicalActionRule['severity'])}
              >
                <option value="advisory">{copy.severities.advisory}</option>
                <option value="important">{copy.severities.important}</option>
                <option value="critical">{copy.severities.critical}</option>
              </select>
            </div>

            <div className="space-y-1.5 md:col-span-2">
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300">
                {dialogCopy.titleArLabel}
              </label>
              <Input
                required
                value={actionTitleAr}
                onChange={(e) => setActionTitleAr(e.target.value)}
                placeholder="عنوان البروتوكول بالعربية"
                className="text-xs"
                dir="rtl"
              />
            </div>

            <div className="space-y-1.5 md:col-span-2">
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300">
                {dialogCopy.titleEnLabel}
              </label>
              <Input
                required
                value={actionTitleEn}
                onChange={(e) => setActionTitleEn(e.target.value)}
                placeholder="Protocol Title in English"
                className="text-xs"
              />
            </div>

            <div className="space-y-1.5 md:col-span-2">
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300">
                {dialogCopy.descArLabel}
              </label>
              <Textarea
                required
                rows={3}
                value={actionDescriptionAr}
                onChange={(e) => setActionDescriptionAr(e.target.value)}
                placeholder="تفاصيل التوجيه الإكلينيكي بالعربية"
                className="text-xs"
                dir="rtl"
              />
            </div>

            <div className="space-y-1.5 md:col-span-2">
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300">
                {dialogCopy.descEnLabel}
              </label>
              <Textarea
                required
                rows={3}
                value={actionDescriptionEn}
                onChange={(e) => setActionDescriptionEn(e.target.value)}
                placeholder="Clinical protocol description in English"
                className="text-xs"
              />
            </div>

            <div className="space-y-1.5">
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300">
                {dialogCopy.tagsLabel}
              </label>
              <Input
                value={dietaryTagsString}
                onChange={(e) => setDietaryTagsString(e.target.value)}
                placeholder="volumetric, high-fiber, low-calorie"
                className="text-xs"
              />
            </div>

            <div className="space-y-1.5">
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300">
                {dialogCopy.priorityLabel}
              </label>
              <Input
                type="number"
                min={1}
                max={1000}
                value={priority}
                onChange={(e) => setPriority(parseInt(e.target.value, 10) || 100)}
                className="text-xs"
              />
            </div>

            <div className="flex items-center justify-between p-3 rounded-lg border bg-muted/30 md:col-span-2">
              <label htmlFor="rule-active" className="text-xs font-semibold text-slate-700 dark:text-slate-300 cursor-pointer">
                {dialogCopy.activeLabel}
              </label>
              <Switch
                id="rule-active"
                checked={isActive}
                onCheckedChange={setIsActive}
              />
            </div>
          </div>

          <DialogFooter className="flex items-center justify-end gap-2 pt-2 border-t">
            <Button type="button" variant="outline" onClick={onClose} disabled={isSaving}>
              {dialogCopy.cancelBtn}
            </Button>
            <Button
              type="submit"
              disabled={isSaving}
              className="bg-[#1C3B2B] hover:bg-[#152e22] text-white flex items-center gap-2"
            >
              {isSaving && <Loader2 className="w-4 h-4 animate-spin" />}
              {dialogCopy.saveBtn}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

export function ClinicalActionRuleDialog(props: ClinicalActionRuleDialogProps) {
  if (!props.isOpen) return null;
  return (
    <ClinicalActionRuleDialogForm
      key={props.rule?.id ?? 'new-rule'}
      {...props}
    />
  );
}
