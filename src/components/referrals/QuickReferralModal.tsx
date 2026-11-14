'use client';

import React, { useState } from 'react';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { REFERRALS_COPY_AR } from '@/copy/referrals.ar';
import { FACILITY_AUTO_SPECIALTY_EXCLUSIONS } from '@/config/referrals';
import { ReferralScope, FacilityType, UrgencyLevel } from '@/modules/referrals/domain/referral-enums';
import { dispatchOutboundReferralAction } from '@/modules/referrals/application/dispatch-referral.action';

interface QuickReferralModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSuccess: () => void;
  defaultPatient?: { id: string; name: string; phone: string };
}

export function QuickReferralModal({
  isOpen,
  onClose,
  onSuccess,
  defaultPatient,
}: QuickReferralModalProps) {
  const [patientId] = useState(defaultPatient?.id || 'pat-demo-01');
  const [patientName, setPatientName] = useState(defaultPatient?.name || '');
  const [patientPhone, setPatientPhone] = useState(defaultPatient?.phone || '');
  const [scope, setScope] = useState<ReferralScope>(ReferralScope.CONTRACTED);
  const [facilityType, setFacilityType] = useState<FacilityType>(FacilityType.HOSPITAL);
  const [urgency, setUrgency] = useState<UrgencyLevel>(UrgencyLevel.ROUTINE);
  const [facilityName, setFacilityName] = useState('');
  const [facilityContact, setFacilityContact] = useState('');
  const [selectedReasons, setSelectedReasons] = useState<string[]>(['SPECIALIST_CONSULTATION']);
  const [goal, setGoal] = useState('');
  const [notes, setNotes] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const isAutoExclusion = (FACILITY_AUTO_SPECIALTY_EXCLUSIONS as readonly string[]).includes(facilityType);

  const toggleReason = (key: string) => {
    setSelectedReasons((prev) =>
      prev.includes(key) ? prev.filter((r) => r !== key) : [...prev, key]
    );
  };

  const handleSubmit = async () => {
    try {
      setErrorMsg(null);
      if (!patientName.trim() || !patientPhone.trim()) {
        setErrorMsg('يرجى ملء اسم المريض ورقم الهاتف');
        return;
      }
      if (!goal.trim()) {
        setErrorMsg('يرجى توضيح الهدف من الإحالة السريرية');
        return;
      }
      if (selectedReasons.length === 0) {
        setErrorMsg('يرجى تحديد سبب واحد على الأقل للإحالة');
        return;
      }

      setIsSubmitting(true);

      const res = await dispatchOutboundReferralAction({
        patientId,
        patientName,
        patientPhone,
        scope,
        targetFacilityType: facilityType,
        externalFacilityName: facilityName.trim() || undefined,
        externalContact: facilityContact.trim() || undefined,
        reasons: selectedReasons,
        referralGoal: goal,
        clinicalNotes: notes,
        urgency,
        specialtiesRequired: isAutoExclusion ? [] : ['عام'],
      });

      if (!res.success) {
        setErrorMsg(res.error || REFERRALS_COPY_AR.alerts.errorGeneric);
        setIsSubmitting(false);
        return;
      }

      setIsSubmitting(false);
      onSuccess();
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : REFERRALS_COPY_AR.alerts.errorGeneric);
      setIsSubmitting(false);
    }
  };

  return (
    <Dialog open={isOpen} onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto rounded-3xl p-6">
        <DialogHeader>
          <DialogTitle className="text-xl font-bold text-slate-900">
            {REFERRALS_COPY_AR.actions.newReferral}
          </DialogTitle>
        </DialogHeader>

        {errorMsg && (
          <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-800 text-sm">
            {errorMsg}
          </div>
        )}

        <div className="space-y-4 py-2">
          {/* Patient Details */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="space-y-1.5">
              <label className="block text-xs font-semibold text-slate-700">اسم المريض</label>
              <Input
                value={patientName}
                onChange={(e) => setPatientName(e.target.value)}
                placeholder="مثال: أحمد محمود إبراهيم"
                className="rounded-xl border-slate-200"
              />
            </div>
            <div className="space-y-1.5">
              <label className="block text-xs font-semibold text-slate-700">رقم الهاتف</label>
              <Input
                value={patientPhone}
                onChange={(e) => setPatientPhone(e.target.value)}
                placeholder="+2010xxxxxxxx"
                className="rounded-xl border-slate-200"
                dir="ltr"
              />
            </div>
          </div>

          {/* Scope Selector */}
          <div className="space-y-1.5">
            <label className="block text-xs font-semibold text-slate-700">{REFERRALS_COPY_AR.fields.scope}</label>
            <select
              value={scope}
              onChange={(e: React.ChangeEvent<HTMLSelectElement>) => setScope(e.target.value as ReferralScope)}
              className="w-full h-10 px-3 rounded-xl border border-slate-200 text-sm bg-white focus:outline-none focus:ring-2 focus:ring-indigo-500"
            >
              {Object.entries(REFERRALS_COPY_AR.scopes).map(([key, label]) => (
                <option key={key} value={key}>
                  {label} — {REFERRALS_COPY_AR.scopesSub[key as ReferralScope]}
                </option>
              ))}
            </select>
          </div>

          {/* Facility Type & Urgency */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="space-y-1.5">
              <label className="block text-xs font-semibold text-slate-700">{REFERRALS_COPY_AR.fields.facilityType}</label>
              <select
                value={facilityType}
                onChange={(e: React.ChangeEvent<HTMLSelectElement>) => setFacilityType(e.target.value as FacilityType)}
                className="w-full h-10 px-3 rounded-xl border border-slate-200 text-sm bg-white focus:outline-none focus:ring-2 focus:ring-indigo-500"
              >
                {Object.entries(REFERRALS_COPY_AR.facilityTypes).map(([key, label]) => (
                  <option key={key} value={key}>
                    {label}
                  </option>
                ))}
              </select>
            </div>
            <div className="space-y-1.5">
              <label className="block text-xs font-semibold text-slate-700">{REFERRALS_COPY_AR.fields.urgency}</label>
              <div className="flex gap-2">
                {Object.entries(REFERRALS_COPY_AR.urgencies).map(([key, label]) => {
                  const active = urgency === key;
                  return (
                    <button
                      key={key}
                      type="button"
                      onClick={() => setUrgency(key as UrgencyLevel)}
                      className={`text-xs px-2.5 py-1.5 rounded-xl border transition-all ${
                        active
                          ? 'border-indigo-600 bg-indigo-50 text-indigo-700 font-bold'
                          : 'border-slate-200 text-slate-600 hover:bg-slate-50'
                      }`}
                    >
                      {label}
                    </button>
                  );
                })}
              </div>
            </div>
          </div>

          {/* Destination Details if External / Contracted */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="space-y-1.5">
              <label className="block text-xs font-semibold text-slate-700">{REFERRALS_COPY_AR.fields.facilityName}</label>
              <Input
                value={facilityName}
                onChange={(e) => setFacilityName(e.target.value)}
                placeholder="مثال: مستشفى دار الفؤاد"
                className="rounded-xl border-slate-200"
              />
            </div>
            <div className="space-y-1.5">
              <label className="block text-xs font-semibold text-slate-700">{REFERRALS_COPY_AR.fields.contact}</label>
              <Input
                value={facilityContact}
                onChange={(e) => setFacilityContact(e.target.value)}
                placeholder="رقم الهاتف أو التحويلة"
                className="rounded-xl border-slate-200"
              />
            </div>
          </div>

          {/* Reasons Multi-select Chips */}
          <div className="space-y-1.5">
            <label className="block text-xs font-semibold text-slate-700">أسباب التحويل (اختر ما ينطبق)</label>
            <div className="flex flex-wrap gap-1.5">
              {Object.entries(REFERRALS_COPY_AR.reasons).map(([key, label]) => {
                const selected = selectedReasons.includes(key);
                return (
                  <button
                    key={key}
                    type="button"
                    onClick={() => toggleReason(key)}
                    className={`text-xs px-2.5 py-1 rounded-lg border transition-all ${
                      selected
                        ? 'border-indigo-600 bg-indigo-50 text-indigo-800 font-medium'
                        : 'border-slate-200 text-slate-600 bg-white hover:bg-slate-50'
                    }`}
                  >
                    {label}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Goal & Notes */}
          <div className="space-y-1.5">
            <label className="block text-xs font-semibold text-slate-700">{REFERRALS_COPY_AR.fields.goal}</label>
            <textarea
              value={goal}
              onChange={(e: React.ChangeEvent<HTMLTextAreaElement>) => setGoal(e.target.value)}
              placeholder="مثال: إجراء فحص إيكو للقلب وتحديد مدى خطورة التضخم قبل البدء في برنامج التغذية المكثف..."
              rows={3}
              className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"
            />
          </div>

          <div className="space-y-1.5">
            <label className="block text-xs font-semibold text-slate-700">{REFERRALS_COPY_AR.fields.notes}</label>
            <textarea
              value={notes}
              onChange={(e: React.ChangeEvent<HTMLTextAreaElement>) => setNotes(e.target.value)}
              placeholder="أي ملاحظات سريرية، أدوية حالية، أو حساسيات للمريض..."
              rows={2}
              className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"
            />
          </div>
        </div>

        <DialogFooter className="gap-2 sm:gap-0">
          <Button variant="ghost" onClick={onClose} disabled={isSubmitting} className="rounded-xl">
            إلغاء
          </Button>
          <Button
            onClick={handleSubmit}
            disabled={isSubmitting}
            className="bg-indigo-600 hover:bg-indigo-700 text-white rounded-xl"
          >
            {isSubmitting ? 'جارٍ الإصدار...' : 'حفظ وإرسال الإحالة'}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
