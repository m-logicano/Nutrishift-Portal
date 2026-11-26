/* eslint-disable react-hooks/set-state-in-effect */
'use client';

import React, { useState, useEffect, useTransition } from 'react';
import * as Dialog from '@radix-ui/react-dialog';
import {
  X,
  Sliders,
  AlertCircle,
  Save,
  Trash2,
  Loader2,
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Switch } from '@/components/ui/switch';
import { assessmentsCopyAr } from '@/copy/assessments.ar';
import {
  upsertAssignmentRuleAction,
  deleteAssignmentRuleAction,
} from '@/actions/assessment-settings';
import type {
  AssessmentAssignmentRule,
  AssessmentFormDefinition,
  AssignmentMode,
  RuleMatchScope,
  DispatchChannel,
} from '@/modules/assessments/domain/assessment.types';

interface Props {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  rule: AssessmentAssignmentRule | null;
  availableForms: AssessmentFormDefinition[];
  onSaved: () => void;
}

export function AssignmentRuleDialog({
  open,
  onOpenChange,
  rule,
  availableForms,
  onSaved,
}: Props) {
  const isEditing = Boolean(rule);
  const copy = assessmentsCopyAr.settings.rules.dialog;

  const [id, setId] = useState('');
  const [ruleName, setRuleName] = useState('');
  const [formId, setFormId] = useState('');
  const [priority, setPriority] = useState<number>(100);
  const [matchScope, setMatchScope] = useState<RuleMatchScope>('service_type');
  const [matchValue, setMatchValue] = useState('');
  const [assignmentMode, setAssignmentMode] = useState<AssignmentMode>('auto_on_booking');
  const [dispatchChannel, setDispatchChannel] = useState<DispatchChannel>('whatsapp');
  const [isActive, setIsActive] = useState(true);

  const [isPending, startTransition] = useTransition();
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  useEffect(() => {
    if (rule) {
      setId(rule.id);
      setRuleName(rule.ruleName);
      setFormId(rule.formId);
      setPriority(rule.priority);
      setMatchScope(rule.matchScope);
      setMatchValue(rule.matchValue || '');
      setAssignmentMode(rule.assignmentMode);
      setDispatchChannel(rule.dispatchChannels[0] || 'whatsapp');
      setIsActive(rule.isActive);
    } else {
      setId('');
      setRuleName('');
      setFormId(availableForms[0]?.formId || '');
      setPriority(100);
      setMatchScope('service_type');
      setMatchValue('');
      setAssignmentMode('auto_on_booking');
      setDispatchChannel('whatsapp');
      setIsActive(true);
    }
    setErrorMessage(null);
  }, [rule, open, availableForms]);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMessage(null);

    const cleanId = id.trim();
    const cleanName = ruleName.trim();

    if (!cleanId) {
      setErrorMessage('يرجى تحديد معرف فريد للقاعدة (Rule ID).');
      return;
    }
    if (!/^[a-zA-Z0-9_-]+$/.test(cleanId)) {
      setErrorMessage('معرف القاعدة يجب أن يحتوي على أحرف إنجليزية وأرقام وشرطات فقط.');
      return;
    }
    if (!cleanName) {
      setErrorMessage('يرجى كتابة اسم توضيحي للقاعدة.');
      return;
    }
    if (!formId) {
      setErrorMessage('يرجى اختيار النموذج المستهدف.');
      return;
    }

    startTransition(async () => {
      try {
        const res = await upsertAssignmentRuleAction({
          id: cleanId,
          ruleName: cleanName,
          formId,
          priority: Number(priority) || 100,
          matchScope,
          matchValue: matchScope === 'all_appointments' ? undefined : matchValue.trim() || undefined,
          assignmentMode,
          dispatchChannels: [dispatchChannel],
          triggerTiming: assignmentMode === 'auto_on_booking' ? 'on_booking' : 'manual',
          isActive,
        });

        if (res.success) {
          onOpenChange(false);
          onSaved();
        } else {
          setErrorMessage(res.error || 'حدث خطأ أثناء حفظ القاعدة.');
        }
      } catch (err) {
        setErrorMessage(err instanceof Error ? err.message : String(err));
      }
    });
  };

  const handleDelete = () => {
    if (!rule || !window.confirm(copy.deleteConfirm)) return;
    startTransition(async () => {
      try {
        const res = await deleteAssignmentRuleAction(rule.id);
        if (res.success) {
          onOpenChange(false);
          onSaved();
        } else {
          setErrorMessage(res.error || 'فشل حذف القاعدة');
        }
      } catch (err) {
        setErrorMessage(err instanceof Error ? err.message : String(err));
      }
    });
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
                <Sliders className="w-5 h-5" />
              </div>
              <div>
                <Dialog.Title className="text-base font-bold text-slate-900">
                  {isEditing ? copy.editTitle : copy.createTitle}
                </Dialog.Title>
                <Dialog.Description className="text-xs text-slate-500">
                  {assessmentsCopyAr.settings.rules.subtitle}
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

            {/* Rule ID */}
            <div className="space-y-1.5">
              <label className="text-xs font-semibold text-slate-700">
                {copy.ruleIdLabel} <span className="text-rose-500">*</span>
              </label>
              <Input
                value={id}
                onChange={(e) => setId(e.target.value)}
                placeholder="rule_initial_consultation_diet"
                disabled={isEditing || isPending}
                className="font-mono text-xs text-left"
                dir="ltr"
              />
              <p className="text-[11px] text-slate-400">{copy.ruleIdHint}</p>
            </div>

            {/* Rule Name */}
            <div className="space-y-1.5">
              <label className="text-xs font-semibold text-slate-700">
                {copy.nameLabel} <span className="text-rose-500">*</span>
              </label>
              <Input
                value={ruleName}
                onChange={(e) => setRuleName(e.target.value)}
                placeholder="كشف التغذية الأولي — إسناد الاستمارة وإرسالها"
                disabled={isPending}
                className="text-xs"
              />
            </div>

            {/* Target Form */}
            <div className="space-y-1.5">
              <label className="text-xs font-semibold text-slate-700">
                {copy.targetFormLabel} <span className="text-rose-500">*</span>
              </label>
              <select
                value={formId}
                onChange={(e) => setFormId(e.target.value)}
                disabled={isPending}
                className="w-full text-xs h-9 rounded-lg border border-slate-300 bg-white px-2.5 text-slate-700 focus:outline-none focus:ring-2 focus:ring-purple-500"
              >
                {availableForms.map((f) => {
                  const platformBadge = f.formKind === 'internal' ? 'داخلي' : f.platform;
                  const idNote = f.formKind === 'external' ? `خارجي: ${f.formId}` : f.formId;
                  return (
                    <option key={f.formId} value={f.formId}>
                      {f.titleAr} [{platformBadge}] — ({idNote})
                    </option>
                  );
                })}
              </select>
            </div>

            {/* Priority */}
            <div className="space-y-1.5">
              <label className="text-xs font-semibold text-slate-700">
                {copy.priorityLabel}
              </label>
              <Input
                type="number"
                value={priority}
                onChange={(e) => setPriority(parseInt(e.target.value, 10) || 100)}
                disabled={isPending}
                min={1}
                max={1000}
                className="font-mono text-xs"
              />
              <p className="text-[11px] text-slate-400">{copy.priorityHint}</p>
            </div>

            {/* Match Scope & Match Value */}
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <label className="text-xs font-semibold text-slate-700">
                  {copy.matchScopeLabel}
                </label>
                <select
                  value={matchScope}
                  onChange={(e) => setMatchScope(e.target.value as RuleMatchScope)}
                  disabled={isPending}
                  className="w-full text-xs h-9 rounded-lg border border-slate-300 bg-white px-2.5 text-slate-700 focus:outline-none focus:ring-2 focus:ring-purple-500"
                >
                  <option value="service_type">{assessmentsCopyAr.settings.rules.scopes.service_type}</option>
                  <option value="all_appointments">{assessmentsCopyAr.settings.rules.scopes.all_appointments}</option>
                  <option value="service_id">{assessmentsCopyAr.settings.rules.scopes.service_id}</option>
                  <option value="appointment_modality">{assessmentsCopyAr.settings.rules.scopes.appointment_modality}</option>
                  <option value="appointment_type">{assessmentsCopyAr.settings.rules.scopes.appointment_type}</option>
                </select>
              </div>

              <div className="space-y-1.5">
                <label className="text-xs font-semibold text-slate-700">
                  {copy.matchValueLabel}
                </label>
                <Input
                  value={matchValue}
                  onChange={(e) => setMatchValue(e.target.value)}
                  placeholder={matchScope === 'all_appointments' ? 'الكل' : 'initial'}
                  disabled={isPending || matchScope === 'all_appointments'}
                  className="font-mono text-xs text-left"
                  dir="ltr"
                />
              </div>
            </div>

            {/* Assignment Mode & Delivery Channel */}
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <label className="text-xs font-semibold text-slate-700">
                  {copy.assignmentModeLabel}
                </label>
                <select
                  value={assignmentMode}
                  onChange={(e) => setAssignmentMode(e.target.value as AssignmentMode)}
                  disabled={isPending}
                  className="w-full text-xs h-9 rounded-lg border border-slate-300 bg-white px-2.5 text-slate-700 focus:outline-none focus:ring-2 focus:ring-purple-500"
                >
                  <option value="auto_on_booking">{assessmentsCopyAr.settings.rules.modes.auto_on_booking}</option>
                  <option value="auto_attach_manual_send">{assessmentsCopyAr.settings.rules.modes.auto_attach_manual_send}</option>
                  <option value="manual_only">{assessmentsCopyAr.settings.rules.modes.manual_only}</option>
                </select>
              </div>

              <div className="space-y-1.5">
                <label className="text-xs font-semibold text-slate-700">
                  {copy.deliveryChannelLabel}
                </label>
                <select
                  value={dispatchChannel}
                  onChange={(e) => setDispatchChannel(e.target.value as DispatchChannel)}
                  disabled={isPending}
                  className="w-full text-xs h-9 rounded-lg border border-slate-300 bg-white px-2.5 text-slate-700 focus:outline-none focus:ring-2 focus:ring-purple-500"
                >
                  <option value="whatsapp">{assessmentsCopyAr.settings.rules.channels.whatsapp}</option>
                  <option value="sms">{assessmentsCopyAr.settings.rules.channels.sms}</option>
                  <option value="email">{assessmentsCopyAr.settings.rules.channels.email}</option>
                </select>
              </div>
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
            <div className="flex items-center justify-between pt-2 border-t border-slate-100">
              {isEditing ? (
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  onClick={handleDelete}
                  disabled={isPending}
                  className="text-xs text-rose-600 hover:text-rose-700 hover:bg-rose-50 gap-1.5"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                  <span>{copy.deleteBtn}</span>
                </Button>
              ) : (
                <div />
              )}

              <div className="flex items-center gap-2">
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
            </div>
          </form>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
