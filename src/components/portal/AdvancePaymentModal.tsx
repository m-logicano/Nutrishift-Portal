'use client';

import React, { useState } from 'react';
import Image from 'next/image';
import * as Dialog from '@radix-ui/react-dialog';
import { X, CreditCard, Check, AlertCircle, Loader2, Copy, CheckCheck, Smartphone, Landmark, Wallet, ExternalLink } from 'lucide-react';
import type { ManualPaymentChannel } from '@/modules/appointments/domain/payment-proof.types';
import {
  submitAppointmentPaymentProofAction,
  confirmPatientProfileContactUpdateAction,
} from '@/actions/public-booking';
import { getAppointmentsCopy } from '@/copy/appointments';

interface AdvancePaymentModalProps {
  isOpen: boolean;
  onClose: () => void;
  appointmentId: string;
  patientPhone?: string;
  fee: number;
  channels: ManualPaymentChannel[];
  locale?: 'ar' | 'en';
  onSuccess?: (proofId: string) => void;
}

export function AdvancePaymentModal({
  isOpen,
  onClose,
  appointmentId,
  patientPhone,
  fee,
  channels,
  locale = 'ar',
  onSuccess,
}: AdvancePaymentModalProps) {
  const copy = getAppointmentsCopy(locale).publicBooking;
  const modalCopy = copy.advancePaymentModal;

  const activeChannels = (channels || []).filter((c) => c.active);
  const [selectedChannelId, setSelectedChannelId] = useState<string>(
    activeChannels[0]?.id || ''
  );
  const [transactionRef, setTransactionRef] = useState('');
  const [senderPhone, setSenderPhone] = useState('');
  const [notes, setNotes] = useState('');
  const [copiedKey, setCopiedKey] = useState<string | null>(null);

  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [isSuccess, setIsSuccess] = useState(false);
  const [profilePrompt, setProfilePrompt] = useState<{
    patientId: string;
    currentPhone?: string;
    newPhone: string;
  } | null>(null);
  const [isUpdatingProfile, setIsUpdatingProfile] = useState(false);
  const [profileUpdateSuccess, setProfileUpdateSuccess] = useState<string | null>(null);
  const [profileUpdateDeclined, setProfileUpdateDeclined] = useState(false);

  const selectedChannel =
    activeChannels.find((c) => c.id === selectedChannelId) || activeChannels[0];

  const handleCopy = (text: string, key: string) => {
    navigator.clipboard.writeText(text);
    setCopiedKey(key);
    setTimeout(() => setCopiedKey(null), 2000);
  };

  const handleConfirmProfileUpdate = async () => {
    if (!profilePrompt) return;
    setIsUpdatingProfile(true);
    try {
      const res = await confirmPatientProfileContactUpdateAction({
        patientId: profilePrompt.patientId,
        mobile: profilePrompt.newPhone,
      });
      if (res.success) {
        setProfileUpdateSuccess(
          locale === 'ar'
            ? 'تم تحديث رقم هاتفك في ملفك الطبي بنجاح! ✓'
            : 'Your profile phone has been updated successfully! ✓'
        );
      }
    } catch {
      // Non-blocking
    } finally {
      setIsUpdatingProfile(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedChannel) {
      setError(modalCopy.noChannelsAvailable);
      return;
    }

    if (!transactionRef.trim()) {
      setError(locale === 'ar' ? 'يرجى إدخال رقم العملية أو كود التحويل المرجعي.' : 'Please enter the transaction reference.');
      return;
    }

    setLoading(true);
    setError(null);

    try {
      const res = await submitAppointmentPaymentProofAction({
        appointmentId,
        channelId: selectedChannel.id,
        transactionRef: transactionRef.trim(),
        senderPhone: senderPhone.trim() || undefined,
        patientPhone: patientPhone?.trim() || undefined,
        amount: fee,
        notes: notes.trim() || undefined,
      });

      if (!res.success) {
        setError(res.error || (locale === 'ar' ? 'فشل تسجيل إثبات التحويل.' : 'Failed to submit payment proof.'));
      } else {
        setIsSuccess(true);
        if (res.profileUpdatePrompt) {
          setProfilePrompt(res.profileUpdatePrompt);
        }
        if (res.proofId && onSuccess) {
          onSuccess(res.proofId);
        }
      }
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : (locale === 'ar' ? 'حدث خطأ غير متوقع أثناء الإرسال.' : 'Unexpected submission error.'));
    } finally {
      setLoading(false);
    }
  };

  const getChannelIcon = (type: string) => {
    switch (type) {
      case 'instapay':
        return <Smartphone className="w-5 h-5 text-indigo-500" />;
      case 'vodafone_cash':
        return <Wallet className="w-5 h-5 text-red-500" />;
      case 'bank_transfer':
        return <Landmark className="w-5 h-5 text-emerald-500" />;
      default:
        return <CreditCard className="w-5 h-5 text-teal-500" />;
    }
  };

  return (
    <Dialog.Root open={isOpen} onOpenChange={(open) => !open && onClose()}>
      <Dialog.Portal>
        <Dialog.Overlay className="fixed inset-0 bg-slate-900/60 backdrop-blur-sm z-50 animate-in fade-in" />
        <Dialog.Content
          dir={locale === 'ar' ? 'rtl' : 'ltr'}
          className="fixed left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 w-[calc(100%-1.5rem)] sm:w-full max-w-lg bg-white rounded-3xl shadow-2xl p-6 sm:p-8 z-50 max-h-[90dvh] overflow-y-auto focus:outline-none border border-slate-100 animate-in zoom-in-95"
        >
          {/* Header */}
          <div className="flex items-start justify-between border-b border-slate-100 pb-4 mb-6">
            <div>
              <Dialog.Title className="text-xl font-bold text-slate-800 flex items-center gap-2">
                <CreditCard className="w-6 h-6 text-teal-600" />
                {modalCopy.title}
              </Dialog.Title>
              <Dialog.Description className="text-sm text-slate-500 mt-1">
                {modalCopy.subtitle}
              </Dialog.Description>
            </div>
            <Dialog.Close asChild>
              <button
                type="button"
                className="text-slate-400 hover:text-slate-600 rounded-full p-1 transition-colors"
                aria-label="Close"
              >
                <X className="w-5 h-5" />
              </button>
            </Dialog.Close>
          </div>

          {isSuccess ? (
            <div className="text-center py-6 space-y-4">
              <div className="w-16 h-16 bg-emerald-50 text-emerald-600 rounded-full flex items-center justify-center mx-auto mb-2 border border-emerald-100">
                <Check className="w-8 h-8 stroke-[2.5]" />
              </div>
              <h3 className="text-lg font-bold text-slate-800">
                {modalCopy.successMessage}
              </h3>
              <p className="text-sm text-slate-600 leading-relaxed max-w-md mx-auto">
                {copy.paymentUnderReviewDesc}
              </p>

              {/* Profile Contact Divergence Confirmation Prompt */}
              {profilePrompt && !profileUpdateDeclined && (
                <div className="p-4 bg-sky-50 border border-sky-200 rounded-2xl text-right space-y-3 mt-4 text-sm animate-in fade-in">
                  <div className="flex items-start gap-2.5">
                    <Smartphone className="w-5 h-5 text-sky-600 shrink-0 mt-0.5" />
                    <div>
                      <p className="font-bold text-sky-950 text-sm">
                        {locale === 'ar'
                          ? 'تحديث رقم الهاتف في ملفك الطبي؟'
                          : 'Update phone number in your profile?'}
                      </p>
                      <p className="text-xs text-sky-800 mt-1 leading-relaxed">
                        {locale === 'ar'
                          ? `لاحظنا استخدام رقم هاتف جديد (${profilePrompt.newPhone}) يختلف عن المسجل في ملفك (${profilePrompt.currentPhone || 'غير محدد'}). هل ترغب في تحديث رقم هاتفك المعتمد بالعيادة؟`
                          : `We noticed you used a different phone number (${profilePrompt.newPhone}) than the one registered in your profile (${profilePrompt.currentPhone || 'None'}). Would you like to update your primary profile phone?`}
                      </p>
                    </div>
                  </div>

                  {profileUpdateSuccess ? (
                    <div className="p-2.5 bg-emerald-100/80 text-emerald-800 rounded-xl text-xs font-bold text-center border border-emerald-200">
                      {profileUpdateSuccess}
                    </div>
                  ) : (
                    <div className="flex gap-2 justify-end pt-1">
                      <button
                        type="button"
                        onClick={handleConfirmProfileUpdate}
                        disabled={isUpdatingProfile}
                        className="px-3.5 py-2 bg-sky-700 text-white text-xs font-bold rounded-xl hover:bg-sky-800 transition-colors shadow-sm disabled:opacity-50 inline-flex items-center gap-1.5"
                      >
                        {isUpdatingProfile && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                        <span>{locale === 'ar' ? 'تحديث رقم الهاتف ✓' : 'Update Phone ✓'}</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => setProfileUpdateDeclined(true)}
                        className="px-3.5 py-2 bg-slate-100 text-slate-600 text-xs font-semibold rounded-xl hover:bg-slate-200 transition-colors"
                      >
                        {locale === 'ar' ? 'الإبقاء على الرقم الحالي' : 'Keep Current'}
                      </button>
                    </div>
                  )}
                </div>
              )}

              <div className="pt-4">
                <button
                  type="button"
                  onClick={onClose}
                  className="w-full py-3 bg-slate-900 text-white rounded-xl font-bold hover:bg-slate-800 transition-colors shadow-md"
                >
                  {modalCopy.cancelBtn === 'إلغاء' ? 'حسناً، فهمت ذلك' : 'Got it, thanks'}
                </button>
              </div>
            </div>
          ) : (
            <form onSubmit={handleSubmit} className="space-y-6">
              {error && (
                <div className="p-4 bg-rose-50 border border-rose-200 rounded-2xl flex items-start gap-3 text-rose-700 text-sm animate-in fade-in">
                  <AlertCircle className="w-5 h-5 shrink-0 mt-0.5" />
                  <span>{error}</span>
                </div>
              )}

              {/* Fee Due Display */}
              <div className="p-4 bg-teal-50 border border-teal-100 rounded-2xl flex items-center justify-between">
                <span className="text-sm font-medium text-teal-900">
                  {modalCopy.feeDue}
                </span>
                <span className="text-xl font-extrabold text-teal-700">
                  {copy.feeCurrency(fee)}
                </span>
              </div>

              {activeChannels.length === 0 ? (
                <div className="p-4 bg-amber-50 border border-amber-200 rounded-2xl text-amber-800 text-sm">
                  {modalCopy.noChannelsAvailable}
                </div>
              ) : (
                <>
                  {/* Channel Selector */}
                  <div>
                    <label className="block text-xs font-bold text-slate-600 uppercase tracking-wider mb-2">
                      {modalCopy.selectChannel}
                    </label>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                      {activeChannels.map((channel) => (
                        <button
                          key={channel.id}
                          type="button"
                          onClick={() => setSelectedChannelId(channel.id)}
                          className={`flex items-center gap-3 p-3 rounded-xl border text-right transition-all ${
                            (selectedChannel?.id === channel.id)
                              ? 'border-teal-500 bg-teal-50/50 shadow-sm ring-1 ring-teal-500'
                              : 'border-slate-200 hover:border-slate-300 bg-white'
                          }`}
                        >
                          <div className="p-2 rounded-lg bg-slate-50 shrink-0">
                            {getChannelIcon(channel.type)}
                          </div>
                          <div className="flex-1 min-w-0">
                            <p className="text-sm font-bold text-slate-800 truncate">
                              {locale === 'ar' ? channel.nameAr : channel.nameEn}
                            </p>
                            <p className="text-xs text-slate-500 truncate" dir="ltr">
                              {channel.accountIdentifier}
                            </p>
                          </div>
                        </button>
                      ))}
                    </div>
                  </div>

                  {/* Active Channel Details Box */}
                  {selectedChannel && (
                    <div className="p-4 bg-slate-50 rounded-2xl border border-slate-200 space-y-3">
                      <div>
                        <span className="text-xs text-slate-500 block">
                          {modalCopy.accountHolder}
                        </span>
                        <p className="text-sm font-bold text-slate-800">
                          {selectedChannel.accountHolderName}
                        </p>
                      </div>

                      <div className="flex items-center justify-between bg-white p-3 rounded-xl border border-slate-200">
                        <div className="min-w-0 pr-2">
                          <span className="text-xs text-slate-500 block">
                            {modalCopy.accountNumber}
                          </span>
                          <span className="font-mono text-base font-bold text-slate-900 select-all" dir="ltr">
                            {selectedChannel.accountIdentifier}
                          </span>
                        </div>
                        <button
                          type="button"
                          onClick={() => handleCopy(selectedChannel.accountIdentifier, 'account_id')}
                          className="flex items-center gap-1.5 px-3 py-1.5 bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-semibold rounded-lg transition-colors shrink-0"
                        >
                          {copiedKey === 'account_id' ? (
                            <>
                              <CheckCheck className="w-3.5 h-3.5 text-emerald-600" />
                              <span className="text-emerald-700">{modalCopy.copySuccess}</span>
                            </>
                          ) : (
                            <>
                              <Copy className="w-3.5 h-3.5" />
                              <span>{modalCopy.copyBtn}</span>
                            </>
                          )}
                        </button>
                      </div>

                      {selectedChannel.paymentUrl && (
                        <a
                          href={selectedChannel.paymentUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-bold rounded-xl transition-colors shadow-xs"
                        >
                          <ExternalLink className="w-4 h-4" />
                          <span>
                            {locale === 'ar'
                              ? `الدفع مباشرة عبر ${selectedChannel.nameAr}`
                              : `Pay directly via ${selectedChannel.nameEn}`}
                          </span>
                        </a>
                      )}

                      {selectedChannel.qrCodeUrl && (
                        <div className="flex flex-col items-center gap-2 bg-white p-3 rounded-xl border border-slate-200">
                          <Image
                            src={selectedChannel.qrCodeUrl}
                            alt={locale === 'ar' ? selectedChannel.nameAr : selectedChannel.nameEn}
                            width={192}
                            height={192}
                            unoptimized
                            className="w-48 h-48 object-contain rounded-lg"
                          />
                        </div>
                      )}

                      <div className="text-xs text-slate-600 leading-relaxed bg-white/60 p-2.5 rounded-lg border border-slate-100">
                        <span className="font-bold block mb-0.5">{modalCopy.instructions}</span>
                        {locale === 'ar' ? selectedChannel.instructionsAr : selectedChannel.instructionsEn}
                      </div>
                    </div>
                  )}

                  {/* Transaction Ref Input */}
                  <div>
                    <label className="block text-xs font-bold text-slate-700 mb-1.5">
                      {modalCopy.transactionRefLabel}
                    </label>
                    <input
                      type="text"
                      required
                      value={transactionRef}
                      onChange={(e) => setTransactionRef(e.target.value)}
                      placeholder={modalCopy.transactionRefPlaceholder}
                      className="w-full px-4 py-3 rounded-xl border border-slate-200 focus:border-teal-500 focus:ring-2 focus:ring-teal-500/20 text-slate-900 placeholder:text-slate-400 text-sm font-mono"
                    />
                  </div>

                  {/* Sender Phone Input */}
                  <div>
                    <label className="block text-xs font-bold text-slate-700 mb-1.5">
                      {modalCopy.senderPhoneLabel}
                    </label>
                    <input
                      type="tel"
                      value={senderPhone}
                      onChange={(e) => setSenderPhone(e.target.value)}
                      placeholder={modalCopy.senderPhonePlaceholder}
                      className="w-full px-4 py-3 rounded-xl border border-slate-200 focus:border-teal-500 focus:ring-2 focus:ring-teal-500/20 text-slate-900 placeholder:text-slate-400 text-sm"
                      dir="ltr"
                    />
                  </div>

                  {/* Notes Input */}
                  <div>
                    <label className="block text-xs font-bold text-slate-700 mb-1.5">
                      {modalCopy.notesLabel}
                    </label>
                    <input
                      type="text"
                      value={notes}
                      onChange={(e) => setNotes(e.target.value)}
                      placeholder={modalCopy.notesPlaceholder}
                      className="w-full px-4 py-3 rounded-xl border border-slate-200 focus:border-teal-500 focus:ring-2 focus:ring-teal-500/20 text-slate-900 placeholder:text-slate-400 text-sm"
                    />
                  </div>

                  {/* Action Buttons */}
                  <div className="flex gap-3 pt-2">
                    <button
                      type="button"
                      onClick={onClose}
                      className="flex-1 py-3 px-4 border border-slate-200 text-slate-600 rounded-xl font-bold hover:bg-slate-50 transition-colors text-sm"
                    >
                      {modalCopy.cancelBtn}
                    </button>
                    <button
                      type="submit"
                      disabled={loading || !transactionRef.trim()}
                      className="flex-1 py-3 px-4 bg-teal-600 hover:bg-teal-700 text-white rounded-xl font-bold transition-all shadow-md shadow-teal-600/20 disabled:opacity-50 disabled:cursor-not-allowed flex items-center justify-center gap-2 text-sm"
                    >
                      {loading && <Loader2 className="w-4 h-4 animate-spin" />}
                      {loading ? modalCopy.submittingBtn : modalCopy.submitBtn}
                    </button>
                  </div>
                </>
              )}
            </form>
          )}
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
