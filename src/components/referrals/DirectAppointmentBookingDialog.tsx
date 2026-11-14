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
import { Calendar, Clock, CheckCircle } from 'lucide-react';
import type { ClinicalReferral } from '@/modules/referrals/domain/referral.types';
import { acceptInboundReferralAction } from '@/modules/referrals/application/accept-referral.action';

interface DirectAppointmentBookingDialogProps {
  referral: ClinicalReferral | null;
  isOpen: boolean;
  onClose: () => void;
  onSuccess: () => void;
}

export function DirectAppointmentBookingDialog({
  referral,
  isOpen,
  onClose,
  onSuccess,
}: DirectAppointmentBookingDialogProps) {
  const [selectedDoctor, setSelectedDoctor] = useState('Mahmoud Mostafa');
  const [appointmentDate, setAppointmentDate] = useState(() => {
    const tomorrow = new Date();
    tomorrow.setDate(tomorrow.getDate() + 1);
    return tomorrow.toISOString().slice(0, 10);
  });
  const [appointmentTime, setAppointmentTime] = useState('11:00');
  const [coordinatorNotes, setCoordinatorNotes] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  if (!referral) return null;

  const handleConfirm = async () => {
    try {
      setErrorMsg(null);
      setIsSubmitting(true);

      const scheduledDateTime = `${appointmentDate} ${appointmentTime}:00`;
      const res = await acceptInboundReferralAction({
        referralId: referral.id,
        notes: coordinatorNotes.trim() || `تم تحديد موعد مع د. ${selectedDoctor} بتاريخ ${scheduledDateTime}`,
        scheduledDateTime,
        scheduledAppointmentId: `APP-${Date.now()}`,
      });

      if (!res.success) {
        setErrorMsg(res.error || 'فشل قبول وتحديد موعد الإحالة');
        setIsSubmitting(false);
        return;
      }

      setIsSubmitting(false);
      onSuccess();
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'حدث خطأ غير متوقع');
      setIsSubmitting(false);
    }
  };

  return (
    <Dialog open={isOpen} onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="max-w-lg rounded-3xl p-6">
        <DialogHeader>
          <DialogTitle className="text-xl font-bold text-slate-900 flex items-center gap-2">
            <CheckCircle className="h-5 w-5 text-emerald-600" />
            قبول الإحالة وحجز موعد سريري
          </DialogTitle>
        </DialogHeader>

        {errorMsg && (
          <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-800 text-sm">
            {errorMsg}
          </div>
        )}

        <div className="space-y-4 py-2">
          {/* Patient Card Summary */}
          <div className="p-3.5 bg-slate-50 border border-slate-200 rounded-2xl text-xs space-y-1">
            <div className="flex justify-between font-bold text-slate-800 text-sm">
              <span>{referral.patientName}</span>
              <span className="font-mono text-slate-500">{referral.patientPhone}</span>
            </div>
            <div className="text-slate-600">
              رقم الإحالة: <span className="font-mono font-semibold">{referral.referralNumber}</span>
            </div>
            <div className="text-slate-600">
              المطلوب: <span className="text-slate-800 font-medium">{referral.referralGoal}</span>
            </div>
          </div>

          {/* Doctor Selection */}
          <div className="space-y-1.5">
            <label className="block text-xs font-semibold text-slate-700">الطبيب المعالج</label>
            <select
              value={selectedDoctor}
              onChange={(e: React.ChangeEvent<HTMLSelectElement>) => setSelectedDoctor(e.target.value)}
              className="w-full h-10 px-3 rounded-xl border border-slate-200 text-sm bg-white focus:outline-none focus:ring-2 focus:ring-emerald-500"
            >
              <option value="Mahmoud Mostafa">د. محمود مصطفى (تغذية علاجية وسمنة)</option>
              <option value="Dr. Nada Ahmed">د. ندى أحمد (تغذية أطفال وسكري)</option>
            </select>
          </div>

          {/* Date & Time */}
          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1.5">
              <label className="block text-xs font-semibold text-slate-700 flex items-center gap-1">
                <Calendar className="h-3.5 w-3.5 text-slate-400" />
                تاريخ الموعد
              </label>
              <Input
                type="date"
                value={appointmentDate}
                onChange={(e) => setAppointmentDate(e.target.value)}
                className="rounded-xl border-slate-200"
              />
            </div>
            <div className="space-y-1.5">
              <label className="block text-xs font-semibold text-slate-700 flex items-center gap-1">
                <Clock className="h-3.5 w-3.5 text-slate-400" />
                توقيت الكشف
              </label>
              <Input
                type="time"
                value={appointmentTime}
                onChange={(e) => setAppointmentTime(e.target.value)}
                className="rounded-xl border-slate-200"
              />
            </div>
          </div>

          {/* Coordinator Notes */}
          <div className="space-y-1.5">
            <label className="block text-xs font-semibold text-slate-700">ملاحظات التنسيق الداخلي</label>
            <textarea
              value={coordinatorNotes}
              onChange={(e: React.ChangeEvent<HTMLTextAreaElement>) => setCoordinatorNotes(e.target.value)}
              placeholder="مثال: تم إبلاغ المريض هاتفياً بالحضور قبل الموعد بـ 15 دقيقة مصطحباً التحاليل السابقة..."
              rows={3}
              className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm focus:outline-none focus:ring-2 focus:ring-emerald-500"
            />
          </div>
        </div>

        <DialogFooter className="gap-2 sm:gap-0">
          <Button variant="ghost" onClick={onClose} disabled={isSubmitting} className="rounded-xl">
            إلغاء
          </Button>
          <Button
            onClick={handleConfirm}
            disabled={isSubmitting}
            className="bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl"
          >
            {isSubmitting ? 'جارٍ التأكيد...' : 'تأكيد القبول وتثبيت الموعد'}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
