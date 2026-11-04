'use client';

import React, { useState, useTransition } from 'react';
import * as Dialog from '@radix-ui/react-dialog';
import { X, CheckCircle2, AlertCircle, Loader2, Stethoscope } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Badge } from '@/components/ui/badge';
import type { CatalogService, ServiceType } from '@/modules/catalog/domain/catalog.types';
import { saveCatalogServiceAction } from '@/actions/catalog';

interface Props {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  service?: CatalogService | null;
  onSaved?: (service: CatalogService) => void;
}

interface FormProps {
  service?: CatalogService | null;
  onClose: () => void;
  onSaved?: (service: CatalogService) => void;
}

function ServiceForm({ service, onClose, onSaved }: FormProps) {
  const isEditing = Boolean(service);
  const [isPending, startTransition] = useTransition();
  const [feedback, setFeedback] = useState<{ type: 'success' | 'error'; message: string } | null>(null);

  const [itemCode, setItemCode] = useState(service?.item_code || '');
  const [itemName, setItemName] = useState(service?.item_name || '');
  const [itemGroup, setItemGroup] = useState(service?.item_group || 'Services');
  const [serviceType, setServiceType] = useState<ServiceType>(service?.service_type || 'consultation');
  const [rateEgp, setRateEgp] = useState(service?.standard_rate_egp ?? 500);
  const [durationMinutes, setDurationMinutes] = useState(service?.duration_minutes ?? 30);
  const [isActive, setIsActive] = useState(service?.is_active ?? true);
  const [requiresPractitioner, setRequiresPractitioner] = useState(service?.requires_practitioner ?? true);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setFeedback(null);

    const payload: CatalogService = {
      id: itemCode.trim(),
      item_code: itemCode.trim(),
      item_name: itemName.trim(),
      item_group: itemGroup.trim() || 'Services',
      service_type: serviceType,
      standard_rate_egp: Number(rateEgp) || 0,
      standard_rate_usd: 0,
      duration_minutes: Number(durationMinutes) || 0,
      is_active: isActive,
      requires_practitioner: requiresPractitioner,
      is_billable: true,
    };

    startTransition(async () => {
      const res = await saveCatalogServiceAction(payload);
      if (res.success && res.service) {
        setFeedback({ type: 'success', message: res.message });
        onSaved?.(res.service);
        setTimeout(onClose, 800);
      } else {
        setFeedback({ type: 'error', message: res.message });
      }
    });
  };

  return (
    <form onSubmit={handleSubmit} className="space-y-4 pt-4">
      {feedback && (
        <div
          className={`p-3 rounded-xl text-xs flex items-center gap-2 ${
            feedback.type === 'success'
              ? 'bg-emerald-50 text-emerald-800 border border-emerald-200'
              : 'bg-rose-50 text-rose-800 border border-rose-200'
          }`}
        >
          {feedback.type === 'success' ? (
            <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
          ) : (
            <AlertCircle className="w-4 h-4 text-rose-600 shrink-0" />
          )}
          <span>{feedback.message}</span>
        </div>
      )}

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        <div>
          <label className="text-xs font-semibold text-slate-700 mb-1 block">
            كود الخدمة (Item Code)
          </label>
          <Input
            value={itemCode}
            onChange={(e) => setItemCode(e.target.value)}
            disabled={isEditing}
            placeholder="مثال: srv-consult"
            required
            dir="ltr"
            className="font-mono text-xs"
          />
        </div>

        <div>
          <label className="text-xs font-semibold text-slate-700 mb-1 block">
            اسم الخدمة
          </label>
          <Input
            value={itemName}
            onChange={(e) => setItemName(e.target.value)}
            placeholder="مثال: كشف عيادة تغذية جديد"
            required
          />
        </div>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        <div>
          <label className="text-xs font-semibold text-slate-700 mb-1 block">
            نوع الخدمة
          </label>
          <select
            value={serviceType}
            onChange={(e) => {
              const val = e.target.value as ServiceType;
              setServiceType(val);
              if (val === 'auxiliary') {
                setDurationMinutes(0);
                setRequiresPractitioner(false);
              }
            }}
            className="w-full text-xs h-9 rounded-xl border border-slate-200 bg-white px-3 font-medium text-slate-800 focus:outline-hidden focus:ring-2 focus:ring-purple-500"
          >
            <option value="consultation">كشف رئيسي (Consultation)</option>
            <option value="follow_up">إعادة كشف / متابعة (Follow-up)</option>
            <option value="inbody_scan">فحص إنبودي (InBody Scan)</option>
            <option value="auxiliary">خدمة مساعدة / مطبوعة (Auxiliary 0m)</option>
            <option value="package_session">جلسة باقة (Package Session)</option>
          </select>
        </div>

        <div>
          <label className="text-xs font-semibold text-slate-700 mb-1 block">
            مجموعة الصنف (Item Group)
          </label>
          <Input
            value={itemGroup}
            onChange={(e) => setItemGroup(e.target.value)}
            placeholder="Services"
          />
        </div>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        <div>
          <label className="text-xs font-semibold text-slate-700 mb-1 block">
            السعر الافتراضي (EGP)
          </label>
          <Input
            type="number"
            min="0"
            step="10"
            value={rateEgp}
            onChange={(e) => setRateEgp(Number(e.target.value))}
            required
          />
        </div>

        <div>
          <div className="flex items-center justify-between mb-1">
            <label className="text-xs font-semibold text-slate-700">
              المدة بالدقائق (Duration)
            </label>
            {durationMinutes === 0 && (
              <Badge variant="outline" className="text-[10px] text-purple-700 border-purple-200 bg-purple-50">
                مساعدة (0 دقيقة)
              </Badge>
            )}
          </div>
          <Input
            type="number"
            min="0"
            step="5"
            value={durationMinutes}
            onChange={(e) => setDurationMinutes(Number(e.target.value))}
            required
          />
          <p className="text-[11px] text-slate-400 mt-1">
            الصفر يعني خدمة لا تحجز وقتاً إضافياً على تقويم الطبيب.
          </p>
        </div>
      </div>

      <div className="pt-2 border-t border-slate-100 flex items-center justify-between">
        <label className="flex items-center gap-2 cursor-pointer text-xs font-medium text-slate-700">
          <input
            type="checkbox"
            checked={requiresPractitioner}
            onChange={(e) => setRequiresPractitioner(e.target.checked)}
            className="rounded-sm border-slate-300 text-purple-600 focus:ring-purple-500"
          />
          <span>تتطلب طبيب معالج</span>
        </label>

        <label className="flex items-center gap-2 cursor-pointer text-xs font-medium text-slate-700">
          <input
            type="checkbox"
            checked={isActive}
            onChange={(e) => setIsActive(e.target.checked)}
            className="rounded-sm border-slate-300 text-purple-600 focus:ring-purple-500"
          />
          <span>خدمة نشطة ومتاحة</span>
        </label>
      </div>

      {/* Actions */}
      <div className="pt-4 border-t border-slate-100 flex items-center justify-end gap-2">
        <Button
          type="button"
          variant="outline"
          size="sm"
          onClick={onClose}
          disabled={isPending}
        >
          إلغاء
        </Button>
        <Button
          type="submit"
          size="sm"
          disabled={isPending}
          className="bg-purple-600 hover:bg-purple-700 text-white gap-1.5"
        >
          {isPending && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
          <span>{isEditing ? 'تحديث الخدمة' : 'حفظ الخدمة'}</span>
        </Button>
      </div>
    </form>
  );
}

export function ServiceModal({ open, onOpenChange, service, onSaved }: Props) {
  const isEditing = Boolean(service);

  return (
    <Dialog.Root open={open} onOpenChange={onOpenChange}>
      <Dialog.Portal>
        <Dialog.Overlay className="fixed inset-0 bg-slate-900/60 backdrop-blur-xs z-50 animate-in fade-in" />
        <Dialog.Content className="fixed top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 z-50 w-full max-w-lg bg-white rounded-2xl shadow-2xl border border-slate-200 p-6 max-h-[90vh] overflow-y-auto">
          {/* Header */}
          <div className="flex items-center justify-between pb-4 border-b border-slate-100">
            <div className="flex items-center gap-2.5">
              <div className="w-9 h-9 rounded-xl bg-purple-100 flex items-center justify-center text-purple-700">
                <Stethoscope className="w-5 h-5" />
              </div>
              <div>
                <Dialog.Title className="text-base font-bold text-slate-900">
                  {isEditing ? 'تعديل بيانات الخدمة' : 'إضافة خدمة إكلينيكية جديدة'}
                </Dialog.Title>
                <Dialog.Description className="text-xs text-slate-500">
                  {isEditing
                    ? `تعديل السعر والمدة ونوع الخدمة '${service?.item_name}'`
                    : 'تسجيل خدمة إكلينيكية أو مساعدة مع تحديد السعر والمدة الزمنية'}
                </Dialog.Description>
              </div>
            </div>
            <Dialog.Close asChild>
              <Button variant="ghost" size="sm" className="h-8 w-8 p-0 rounded-full">
                <X className="w-4 h-4 text-slate-500" />
              </Button>
            </Dialog.Close>
          </div>

          {open && (
            <ServiceForm
              key={service?.id || 'new-service'}
              service={service}
              onClose={() => onOpenChange(false)}
              onSaved={onSaved}
            />
          )}
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
