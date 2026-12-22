'use client';

import React, { useState } from 'react';
import * as Dialog from '@radix-ui/react-dialog';
import {
  X,
  Clock,
  Building2,
  Trash2,
  Plus,
  Loader2,
  AlertCircle,
  Stethoscope,
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { SETTINGS_COPY } from '@/copy/settings';
import type { ClinicBranch, ExaminationRoom } from '@/modules/admin/clinic-settings.types';
import { saveClinicBranchAction } from '@/actions/branches';

interface Props {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  branchToEdit?: ClinicBranch | null;
  onSaved: (branch: ClinicBranch) => void;
}

export function BranchFormDialog({
  open,
  onOpenChange,
  branchToEdit,
  onSaved,
}: Props) {
  const copy = SETTINGS_COPY.branches.dialog;

  const [nameAr, setNameAr] = useState(branchToEdit?.nameAr || '');
  const [nameEn, setNameEn] = useState(branchToEdit?.nameEn || '');
  const [code, setCode] = useState(branchToEdit?.code || '');
  const [isPrimary, setIsPrimary] = useState(Boolean(branchToEdit?.isPrimary));
  const [isActive, setIsActive] = useState(branchToEdit?.isActive ?? true);
  const [phone, setPhone] = useState(branchToEdit?.phone || '');
  const [whatsapp, setWhatsapp] = useState(branchToEdit?.whatsapp || '');
  const [addressStreet, setAddressStreet] = useState(branchToEdit?.addressStreet || '');
  const [city, setCity] = useState(branchToEdit?.city || 'القاهرة');
  const [googleMapsUrl, setGoogleMapsUrl] = useState(branchToEdit?.googleMapsUrl || '');
  const [workingHoursStart, setWorkingHoursStart] = useState(branchToEdit?.workingHoursStart || '09:00');
  const [workingHoursEnd, setWorkingHoursEnd] = useState(branchToEdit?.workingHoursEnd || '21:00');
  const [costCenter, setCostCenter] = useState(branchToEdit?.costCenter || '');
  const createDefaultRooms = (): ExaminationRoom[] => [
    {
      id: 'room_default_1',
      nameAr: 'عيادة الكشف 1',
      nameEn: 'Consultation Room 1',
      roomType: 'consultation',
      isActive: true,
    },
  ];

  const [rooms, setRooms] = useState<ExaminationRoom[]>(
    () => branchToEdit?.examinationRooms || createDefaultRooms()
  );

  const [error, setError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  const resetKey = `${open ? '1' : '0'}:${branchToEdit?.id ?? 'new'}`;
  const [prevResetKey, setPrevResetKey] = useState(resetKey);

  if (prevResetKey !== resetKey) {
    setPrevResetKey(resetKey);
    if (branchToEdit) {
      setNameAr(branchToEdit.nameAr || '');
      setNameEn(branchToEdit.nameEn || '');
      setCode(branchToEdit.code || '');
      setIsPrimary(Boolean(branchToEdit.isPrimary));
      setIsActive(branchToEdit.isActive ?? true);
      setPhone(branchToEdit.phone || '');
      setWhatsapp(branchToEdit.whatsapp || '');
      setAddressStreet(branchToEdit.addressStreet || '');
      setCity(branchToEdit.city || 'القاهرة');
      setGoogleMapsUrl(branchToEdit.googleMapsUrl || '');
      setWorkingHoursStart(branchToEdit.workingHoursStart || '09:00');
      setWorkingHoursEnd(branchToEdit.workingHoursEnd || '21:00');
      setCostCenter(branchToEdit.costCenter || '');
      setRooms(branchToEdit.examinationRooms || []);
    } else {
      setNameAr('');
      setNameEn('');
      setCode('');
      setIsPrimary(false);
      setIsActive(true);
      setPhone('');
      setWhatsapp('');
      setAddressStreet('');
      setCity('القاهرة');
      setGoogleMapsUrl('');
      setWorkingHoursStart('09:00');
      setWorkingHoursEnd('21:00');
      setCostCenter('');
      setRooms(createDefaultRooms());
    }
    setError(null);
  }

  const handleAddRoom = () => {
    setRooms((prev) => [
      ...prev,
      {
        id: `room_${Date.now()}_${prev.length + 1}`,
        nameAr: `عيادة كشف ${prev.length + 1}`,
        roomType: 'consultation',
        isActive: true,
      },
    ]);
  };

  const handleUpdateRoom = (
    index: number,
    field: keyof ExaminationRoom,
    value: string | boolean
  ) => {
    setRooms((prev) => {
      const updated = [...prev];
      updated[index] = { ...updated[index], [field]: value };
      return updated;
    });
  };

  const handleRemoveRoom = (index: number) => {
    setRooms((prev) => prev.filter((_, i) => i !== index));
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!nameAr.trim()) {
      setError('يرجى إدخال اسم الفرع بالعربية');
      return;
    }
    if (!nameEn.trim()) {
      setError('يرجى إدخال اسم الفرع بالإنجليزية');
      return;
    }
    if (!code.trim() || code.trim().length < 2) {
      setError('رمز الفرع يجب أن يتكون من حرفين على الأقل (مثل MDI)');
      return;
    }

    setIsSubmitting(true);
    setError(null);

    const payload = {
      id: branchToEdit?.id,
      code: code.trim().toUpperCase(),
      nameAr: nameAr.trim(),
      nameEn: nameEn.trim(),
      isPrimary,
      isActive,
      phone: phone.trim(),
      whatsapp: whatsapp.trim(),
      addressStreet: addressStreet.trim(),
      city: city.trim(),
      state: branchToEdit?.state || city.trim() || 'القاهرة',
      googleMapsUrl: googleMapsUrl.trim() || undefined,
      workingHoursStart,
      workingHoursEnd,
      workingDays: branchToEdit?.workingDays || [0, 1, 2, 3, 4],
      costCenter: costCenter.trim() || undefined,
      examinationRooms: rooms.filter((r) => r.nameAr.trim().length > 0),
    };

    const res = await saveClinicBranchAction(payload);
    setIsSubmitting(false);

    if (res.success && res.branch) {
      onSaved(res.branch);
      onOpenChange(false);
    } else {
      setError(res.error || 'فشل حفظ بيانات الفرع');
    }
  };

  return (
    <Dialog.Root open={open} onOpenChange={onOpenChange}>
      <Dialog.Portal>
        <Dialog.Overlay className="fixed inset-0 bg-slate-900/40 backdrop-blur-xs z-50 animate-in fade-in duration-200" />
        <Dialog.Content
          className="fixed left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 w-full max-w-2xl max-h-[90vh] overflow-y-auto bg-white rounded-3xl p-6 sm:p-8 shadow-2xl z-50 border border-slate-200 focus:outline-hidden animate-in zoom-in-95 duration-200"
          dir="rtl"
        >
          <div className="flex items-center justify-between border-b border-slate-100 pb-4 mb-6">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-xl bg-purple-50 text-purple-700 flex items-center justify-center shrink-0">
                <Building2 className="w-5 h-5" />
              </div>
              <div>
                <Dialog.Title className="text-base font-bold text-slate-900">
                  {branchToEdit ? copy.editTitle : copy.createTitle}
                </Dialog.Title>
                <Dialog.Description className="text-xs text-slate-500 mt-0.5">
                  إعدادات المقر الفيزيائي، أوقات العمل، وغرف الكشف السريرية التابعة له.
                </Dialog.Description>
              </div>
            </div>
            <Dialog.Close asChild>
              <button
                type="button"
                className="w-8 h-8 rounded-lg text-slate-400 hover:text-slate-600 hover:bg-slate-100 flex items-center justify-center transition-colors"
              >
                <X className="w-4 h-4" />
              </button>
            </Dialog.Close>
          </div>

          {error && (
            <div className="mb-6 p-4 rounded-xl bg-rose-50 border border-rose-200 text-rose-800 text-xs font-semibold flex items-center gap-2.5">
              <AlertCircle className="w-4 h-4 shrink-0 text-rose-600" />
              <span>{error}</span>
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-6">
            {/* Basic Info */}
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <div className="space-y-1.5 sm:col-span-2">
                <label className="text-xs font-semibold text-slate-700">{copy.nameAr}</label>
                <Input
                  type="text"
                  required
                  placeholder="مثال: عيادات نوتري شيفت - فرع المعادي"
                  value={nameAr}
                  onChange={(e) => setNameAr(e.target.value)}
                />
              </div>
              <div className="space-y-1.5">
                <label className="text-xs font-semibold text-slate-700">{copy.code}</label>
                <Input
                  type="text"
                  required
                  dir="ltr"
                  placeholder="MDI"
                  value={code}
                  onChange={(e) => setCode(e.target.value.toUpperCase())}
                />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="space-y-1.5">
                <label className="text-xs font-semibold text-slate-700">{copy.nameEn}</label>
                <Input
                  type="text"
                  required
                  dir="ltr"
                  placeholder="e.g. NutriShift Maadi Branch"
                  value={nameEn}
                  onChange={(e) => setNameEn(e.target.value)}
                />
              </div>
              <div className="space-y-1.5">
                <label className="text-xs font-semibold text-slate-700">{copy.phone}</label>
                <Input
                  type="tel"
                  dir="ltr"
                  placeholder="+20 100 000 0000"
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                />
              </div>
              <div className="space-y-1.5">
                <label className="text-xs font-semibold text-slate-700">{copy.whatsapp}</label>
                <Input
                  type="tel"
                  dir="ltr"
                  placeholder="+20 100 000 0000"
                  value={whatsapp}
                  onChange={(e) => setWhatsapp(e.target.value)}
                />
                <p className="text-[11px] text-slate-500">{copy.whatsappHint}</p>
              </div>
            </div>

            {/* Address */}
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <div className="sm:col-span-2 space-y-1.5">
                <label className="text-xs font-semibold text-slate-700">{copy.addressStreet}</label>
                <Input
                  type="text"
                  placeholder="شارع النصر، المعادي الجديدة"
                  value={addressStreet}
                  onChange={(e) => setAddressStreet(e.target.value)}
                />
              </div>
              <div className="space-y-1.5">
                <label className="text-xs font-semibold text-slate-700">{copy.city}</label>
                <Input
                  type="text"
                  value={city}
                  onChange={(e) => setCity(e.target.value)}
                />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="space-y-1.5">
                <label className="text-xs font-semibold text-slate-700">{copy.googleMapsUrl}</label>
                <Input
                  type="url"
                  dir="ltr"
                  placeholder="https://maps.google.com/?q=..."
                  value={googleMapsUrl}
                  onChange={(e) => setGoogleMapsUrl(e.target.value)}
                />
              </div>
              <div className="space-y-1.5">
                <label className="text-xs font-semibold text-slate-700">{copy.costCenter}</label>
                <Input
                  type="text"
                  dir="ltr"
                  placeholder="Physical Clinic Operations - Maadi - NS"
                  value={costCenter}
                  onChange={(e) => setCostCenter(e.target.value)}
                />
              </div>
            </div>

            {/* Operating Schedule */}
            <div className="p-4 rounded-2xl bg-slate-50 border border-slate-200/80 space-y-3">
              <div className="flex items-center gap-2 text-xs font-bold text-slate-900">
                <Clock className="w-4 h-4 text-teal-600" />
                <span>مواعيد فتح وإغلاق أبواب هذا المقر</span>
              </div>
              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-1.5">
                  <label className="text-[11px] font-semibold text-slate-600">{copy.doorsOpen}</label>
                  <Input
                    type="time"
                    required
                    value={workingHoursStart}
                    onChange={(e) => setWorkingHoursStart(e.target.value)}
                  />
                </div>
                <div className="space-y-1.5">
                  <label className="text-[11px] font-semibold text-slate-600">{copy.doorsClose}</label>
                  <Input
                    type="time"
                    required
                    value={workingHoursEnd}
                    onChange={(e) => setWorkingHoursEnd(e.target.value)}
                  />
                </div>
              </div>
            </div>

            {/* Examination Rooms List */}
            <div className="p-4 rounded-2xl bg-slate-50 border border-slate-200/80 space-y-3">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2 text-xs font-bold text-slate-900">
                  <Stethoscope className="w-4 h-4 text-purple-600" />
                  <span>{copy.roomsSectionTitle}</span>
                </div>
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={handleAddRoom}
                  className="h-7 text-xs gap-1.5 bg-white text-purple-700 border-purple-200 hover:bg-purple-50"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>{copy.addRoomButton}</span>
                </Button>
              </div>

              <div className="space-y-2.5">
                {rooms.map((room, idx) => (
                  <div
                    key={room.id}
                    className="flex flex-col sm:flex-row sm:items-center gap-2.5 bg-white p-3 rounded-xl border border-slate-200/90 shadow-2xs"
                  >
                    <div className="flex-1 space-y-1">
                      <Input
                        type="text"
                        placeholder={copy.roomNameAr}
                        value={room.nameAr}
                        onChange={(e) => handleUpdateRoom(idx, 'nameAr', e.target.value)}
                        className="h-8 text-xs font-medium"
                      />
                    </div>
                    <div className="w-full sm:w-44">
                      <select
                        value={room.roomType}
                        onChange={(e) =>
                          handleUpdateRoom(idx, 'roomType', e.target.value)
                        }
                        className="w-full h-8 px-2 text-xs rounded-lg border border-slate-200 bg-white font-medium text-slate-700 focus:outline-hidden focus:ring-1 focus:ring-purple-500"
                      >
                        <option value="consultation">{copy.roomTypes.consultation}</option>
                        <option value="inbody">{copy.roomTypes.inbody}</option>
                        <option value="procedure">{copy.roomTypes.procedure}</option>
                        <option value="triage">{copy.roomTypes.triage}</option>
                      </select>
                    </div>
                    {rooms.length > 1 && (
                      <button
                        type="button"
                        onClick={() => handleRemoveRoom(idx)}
                        className="w-8 h-8 rounded-lg text-slate-400 hover:text-rose-600 hover:bg-rose-50 flex items-center justify-center shrink-0 transition-colors"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    )}
                  </div>
                ))}
              </div>
            </div>

            {/* Checkbox Toggles: isPrimary & isActive */}
            <div className="flex flex-col sm:flex-row sm:items-center gap-6 pt-2">
              <label className="flex items-center gap-2 cursor-pointer text-xs font-semibold text-slate-800">
                <input
                  type="checkbox"
                  checked={isPrimary}
                  onChange={(e) => setIsPrimary(e.target.checked)}
                  className="rounded-md border-slate-300 text-purple-600 focus:ring-purple-500 h-4 w-4"
                />
                <span>{copy.isPrimary}</span>
              </label>

              <label className="flex items-center gap-2 cursor-pointer text-xs font-semibold text-slate-800">
                <input
                  type="checkbox"
                  checked={isActive}
                  onChange={(e) => setIsActive(e.target.checked)}
                  className="rounded-md border-slate-300 text-emerald-600 focus:ring-emerald-500 h-4 w-4"
                />
                <span>{copy.isActive}</span>
              </label>
            </div>

            {/* Form Actions */}
            <div className="flex items-center justify-end gap-3 pt-4 border-t border-slate-100">
              <Button
                type="button"
                variant="outline"
                disabled={isSubmitting}
                onClick={() => onOpenChange(false)}
                className="text-xs h-10 px-5"
              >
                {copy.cancelButton}
              </Button>
              <Button
                type="submit"
                disabled={isSubmitting}
                className="text-xs h-10 px-6 font-bold gap-2 bg-purple-600 hover:bg-purple-700 text-white shadow-xs"
              >
                {isSubmitting ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin" />
                    <span>جارٍ الحفظ...</span>
                  </>
                ) : (
                  <span>{copy.saveButton}</span>
                )}
              </Button>
            </div>
          </form>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
