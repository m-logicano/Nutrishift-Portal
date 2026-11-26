'use client';

import React, { useState } from 'react';
import { AlertTriangle, Loader2 } from 'lucide-react';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogFooter,
} from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { resolveAssessmentConflictAction } from '@/modules/assessments/application/resolve-conflict.action';
import type { AdminUiLocale } from '@/config/locale';
import { assessmentsCopyAr } from '@/copy/assessments.ar';
import { assessmentsCopyEn } from '@/copy/assessments.en';

export interface ConflictResolutionDialogProps {
  readonly isOpen: boolean;
  readonly onClose: () => void;
  readonly assessmentId: string;
  readonly patientName?: string;
  readonly phone?: string;
  readonly conflictReason?: string;
  readonly onResolved?: () => void;
  readonly locale?: AdminUiLocale;
}

export function ConflictResolutionDialog({
  isOpen,
  onClose,
  assessmentId,
  patientName = '',
  phone = '',
  conflictReason = '',
  onResolved,
  locale = 'ar',
}: ConflictResolutionDialogProps): React.ReactElement | null {
  const isEn = locale === 'en';
  const copy = (isEn ? assessmentsCopyEn : assessmentsCopyAr).conflict;
  const f = copy.fields;

  const [action, setAction] = useState<
    'link_existing_patient' | 'create_family_member' | 'create_new_patient' | 'correct_phone_and_retry'
  >('link_existing_patient');
  const [selectedPatientId, setSelectedPatientId] = useState('');
  const [customerName, setCustomerName] = useState('');
  const [newPatientName, setNewPatientName] = useState(patientName);
  const [familyRole, setFamilyRole] = useState('Spouse');
  const [staffNotes, setStaffNotes] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleResolve(e: React.FormEvent) {
    e.preventDefault();
    setIsLoading(true);
    setError(null);

    try {
      const res = await resolveAssessmentConflictAction({
        assessmentId,
        resolutionAction: action,
        selectedPatientId: action === 'link_existing_patient' ? selectedPatientId.trim() : undefined,
        targetCustomerName: customerName.trim(),
        newPatientName: newPatientName.trim(),
        familyRole,
        staffNotes: staffNotes.trim(),
      });

      if (!res.success) {
        setError(res.message);
      } else {
        if (onResolved) onResolved();
        onClose();
      }
    } catch {
      setError(f.savingError);
    } finally {
      setIsLoading(false);
    }
  }

  const actionOptions = [
    { key: 'link_existing_patient' as const, label: copy.actions.linkExisting },
    { key: 'create_family_member' as const, label: copy.actions.createFamilyMember },
    { key: 'create_new_patient' as const, label: copy.actions.createNewPatient },
    { key: 'correct_phone_and_retry' as const, label: copy.actions.correctPhone },
  ];

  return (
    <Dialog open={isOpen} onOpenChange={(open) => !isLoading && !open && onClose()}>
      <DialogContent className="max-w-lg p-6 overflow-hidden bg-white text-slate-900 border-slate-200" dir={isEn ? 'ltr' : 'rtl'}>
        <DialogHeader className="space-y-1.5 pb-2 border-b border-slate-100">
          <DialogTitle className="text-base font-extrabold flex items-center gap-2 text-slate-900">
            <AlertTriangle className="w-5 h-5 text-[#C59B48] shrink-0" />
            <span>{copy.title}</span>
          </DialogTitle>
          <DialogDescription className="text-xs text-slate-500">
            {copy.description}
          </DialogDescription>
        </DialogHeader>

        <div className="p-3 rounded-xl bg-amber-50/80 border border-amber-200/80 text-amber-900 text-xs space-y-1">
          <p className="font-bold flex items-center gap-1.5">
            <span>{f.conflictReasonPrefix}</span>
            <span className="font-semibold">{conflictReason || f.unconfirmedData}</span>
          </p>
          <p className="text-slate-600">
            {f.incomingName} <span className="font-semibold text-slate-900">{patientName || '-'}</span> | {f.incomingPhone}{' '}
            <span className="font-mono font-semibold text-slate-900">{phone || '-'}</span>
          </p>
        </div>

        <form onSubmit={handleResolve} className="space-y-4">
          {error && (
            <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-xs">
              {error}
            </div>
          )}

          <div>
            <label className="block text-xs font-bold text-slate-700 mb-2">{f.actionChoiceLabel}</label>
            <div className="grid grid-cols-2 gap-2 text-xs">
              {actionOptions.map((opt) => (
                <button
                  key={opt.key}
                  type="button"
                  onClick={() => setAction(opt.key)}
                  className={`p-2.5 rounded-xl border text-start transition font-medium ${
                    action === opt.key
                      ? 'border-[#1C3B2B] bg-[#1C3B2B]/5 text-[#1C3B2B] font-bold shadow-2xs'
                      : 'border-slate-200 bg-white text-slate-600 hover:bg-slate-50'
                  }`}
                >
                  {opt.label}
                </button>
              ))}
            </div>
          </div>

          {action === 'link_existing_patient' && (
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">{f.patientIdLabel}</label>
              <input
                type="text"
                required
                value={selectedPatientId}
                onChange={(e) => setSelectedPatientId(e.target.value)}
                placeholder={f.patientIdPlaceholder}
                className="w-full px-3 py-2 rounded-xl bg-[#F9F8F6] border border-slate-200 text-slate-900 text-xs outline-none focus:bg-white focus:border-[#1C3B2B] focus:ring-1 focus:ring-[#1C3B2B] transition font-mono"
              />
            </div>
          )}

          {(action === 'create_family_member' || action === 'create_new_patient') && (
            <>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">{f.customerNameLabel}</label>
                <input
                  type="text"
                  required
                  value={customerName}
                  onChange={(e) => setCustomerName(e.target.value)}
                  placeholder={f.customerPlaceholder}
                  className="w-full px-3 py-2 rounded-xl bg-[#F9F8F6] border border-slate-200 text-slate-900 text-xs outline-none focus:bg-white focus:border-[#1C3B2B] focus:ring-1 focus:ring-[#1C3B2B] transition"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">{f.patientNameLabel}</label>
                <input
                  type="text"
                  required
                  value={newPatientName}
                  onChange={(e) => setNewPatientName(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl bg-[#F9F8F6] border border-slate-200 text-slate-900 text-xs outline-none focus:bg-white focus:border-[#1C3B2B] focus:ring-1 focus:ring-[#1C3B2B] transition"
                />
              </div>
              {action === 'create_family_member' && (
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">{f.relationshipLabel}</label>
                  <select
                    value={familyRole}
                    onChange={(e) => setFamilyRole(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl bg-[#F9F8F6] border border-slate-200 text-slate-900 text-xs outline-none focus:bg-white focus:border-[#1C3B2B] focus:ring-1 focus:ring-[#1C3B2B] transition"
                  >
                    <option value="Spouse">{f.relationships.spouse}</option>
                    <option value="Child">{f.relationships.child}</option>
                    <option value="Parent">{f.relationships.parent}</option>
                    <option value="Other">{f.relationships.other}</option>
                  </select>
                </div>
              )}
            </>
          )}

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">{f.staffNotesLabel}</label>
            <textarea
              rows={2}
              value={staffNotes}
              onChange={(e) => setStaffNotes(e.target.value)}
              placeholder={f.staffNotesPlaceholder}
              className="w-full px-3 py-2 rounded-xl bg-[#F9F8F6] border border-slate-200 text-slate-900 text-xs outline-none focus:bg-white focus:border-[#1C3B2B] focus:ring-1 focus:ring-[#1C3B2B] transition resize-none"
            />
          </div>

          <DialogFooter className="pt-3 border-t border-slate-100 flex items-center justify-end gap-2">
            <Button
              type="button"
              variant="outline"
              disabled={isLoading}
              onClick={onClose}
              className="rounded-xl border-slate-200 text-slate-700 hover:bg-slate-50 text-xs font-semibold"
            >
              {copy.cancel}
            </Button>
            <Button
              type="submit"
              disabled={isLoading}
              className="rounded-xl bg-[#1C3B2B] hover:bg-[#152e22] text-white text-xs font-bold transition flex items-center gap-1.5 shadow-xs"
            >
              {isLoading && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
              <span>{copy.submit}</span>
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
