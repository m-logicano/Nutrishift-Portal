'use client';

import React, { useState, useTransition, useMemo } from 'react';
import * as Dialog from '@radix-ui/react-dialog';
import {
  X,
  CheckCircle2,
  AlertCircle,
  Loader2,
  Layers,
  Plus,
  Trash2,
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Badge } from '@/components/ui/badge';
import type {
  CatalogService,
  CompositePackage,
  CompositePackageItem,
} from '@/modules/catalog/domain/catalog.types';
import { saveCompositePackageAction } from '@/actions/catalog';
import { calculateCompositePackagePrice } from '@/modules/catalog/domain/package-pricing-engine';

interface Props {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  availableServices: CatalogService[];
  packageToEdit?: CompositePackage | null;
  onSaved?: (pkg: CompositePackage) => void;
}

interface FormProps {
  availableServices: CatalogService[];
  packageToEdit?: CompositePackage | null;
  onClose: () => void;
  onSaved?: (pkg: CompositePackage) => void;
}

function PackageBuilderForm({
  availableServices,
  packageToEdit,
  onClose,
  onSaved,
}: FormProps) {
  const isEditing = Boolean(packageToEdit);
  const [isPending, startTransition] = useTransition();
  const [feedback, setFeedback] = useState<{ type: 'success' | 'error'; message: string } | null>(null);

  const [packageId, setPackageId] = useState(packageToEdit?.id || '');
  const [packageName, setPackageName] = useState(packageToEdit?.package_name || '');
  const [description, setDescription] = useState(packageToEdit?.description || '');
  const [validityDays, setValidityDays] = useState(packageToEdit?.validity_days ?? 90);
  const [pricingMode, setPricingMode] = useState<'fixed' | 'discount_percentage'>(
    packageToEdit?.pricing_mode || 'discount_percentage'
  );
  const [discountPercentage, setDiscountPercentage] = useState(
    packageToEdit?.discount_percentage ?? 15
  );
  const [fixedRateEgp, setFixedRateEgp] = useState(packageToEdit?.package_rate_egp ?? 1500);
  const [items, setItems] = useState<CompositePackageItem[]>(packageToEdit?.items || []);
  const [selectedServiceToAdd, setSelectedServiceToAdd] = useState<string>('');

  // Real-time calculation of base value and final price
  const { baseValueEgp, calculatedFinalPrice } = useMemo(() => {
    if (items.length === 0) return { baseValueEgp: 0, calculatedFinalPrice: 0 };
    try {
      const dummyPkg: CompositePackage = {
        id: packageId || 'temp',
        package_name: packageName || 'temp',
        validity_days: validityDays,
        pricing_mode: pricingMode,
        discount_percentage: discountPercentage,
        package_rate_egp: fixedRateEgp,
        package_rate_usd: 0,
        is_active: true,
        items,
      };
      const res = calculateCompositePackagePrice(dummyPkg, availableServices);
      return {
        baseValueEgp: res.baseValueEgp,
        calculatedFinalPrice: res.finalPriceEgp,
      };
    } catch {
      return { baseValueEgp: 0, calculatedFinalPrice: fixedRateEgp };
    }
  }, [items, availableServices, pricingMode, discountPercentage, fixedRateEgp, packageId, packageName, validityDays]);

  const handleAddItem = () => {
    if (!selectedServiceToAdd) return;
    const service = availableServices.find((s) => s.id === selectedServiceToAdd);
    if (!service) return;

    setItems((prev) => {
      const existing = prev.find((it) => it.service_id === service.id);
      if (existing) {
        return prev.map((it) =>
          it.service_id === service.id ? { ...it, quantity: it.quantity + 1 } : it
        );
      }
      return [
        ...prev,
        {
          service_id: service.id,
          service_name: service.item_name,
          quantity: 1,
          unit_duration_minutes: service.duration_minutes,
        },
      ];
    });

    setSelectedServiceToAdd('');
  };

  const handleRemoveItem = (serviceId: string) => {
    setItems((prev) => prev.filter((it) => it.service_id !== serviceId));
  };

  const handleQuantityChange = (serviceId: string, qty: number) => {
    if (qty < 1) return;
    setItems((prev) =>
      prev.map((it) => (it.service_id === serviceId ? { ...it, quantity: qty } : it))
    );
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setFeedback(null);

    if (items.length === 0) {
      setFeedback({ type: 'error', message: 'يرجى إضافة خدمة واحدة على الأقل في الباقة.' });
      return;
    }

    const finalRate = pricingMode === 'discount_percentage' ? calculatedFinalPrice : fixedRateEgp;

    const payload: CompositePackage = {
      id: packageId.trim(),
      package_name: packageName.trim(),
      description: description.trim() || undefined,
      validity_days: Number(validityDays) || 90,
      pricing_mode: pricingMode,
      discount_percentage: pricingMode === 'discount_percentage' ? Number(discountPercentage) : undefined,
      package_rate_egp: finalRate,
      package_rate_usd: 0,
      items,
      is_active: true,
    };

    startTransition(async () => {
      const res = await saveCompositePackageAction(payload);
      if (res.success && res.package) {
        setFeedback({ type: 'success', message: res.message });
        onSaved?.(res.package);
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
            كود الباقة (Package Code)
          </label>
          <Input
            value={packageId}
            onChange={(e) => setPackageId(e.target.value)}
            disabled={isEditing}
            placeholder="مثال: PKG-INTENSIVE-3M"
            required
            dir="ltr"
            className="font-mono text-xs"
          />
        </div>

        <div>
          <label className="text-xs font-semibold text-slate-700 mb-1 block">
            اسم الباقة
          </label>
          <Input
            value={packageName}
            onChange={(e) => setPackageName(e.target.value)}
            placeholder="مثال: باقة الرعاية المكثفة - 3 شهور"
            required
          />
        </div>
      </div>

      <div>
        <label className="text-xs font-semibold text-slate-700 mb-1 block">
          وصف الباقة (اختياري)
        </label>
        <Input
          value={description}
          onChange={(e) => setDescription(e.target.value)}
          placeholder="وصف مختصر لمكونات ومميزات الباقة..."
        />
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        <div>
          <label className="text-xs font-semibold text-slate-700 mb-1 block">
            مدة الصلاحية بالأيام (Validity)
          </label>
          <Input
            type="number"
            min="1"
            value={validityDays}
            onChange={(e) => setValidityDays(Number(e.target.value))}
            required
          />
        </div>

        <div>
          <label className="text-xs font-semibold text-slate-700 mb-1 block">
            نظام التسعير
          </label>
          <div className="flex items-center gap-4 mt-2 text-xs">
            <label className="flex items-center gap-1.5 cursor-pointer">
              <input
                type="radio"
                checked={pricingMode === 'discount_percentage'}
                onChange={() => setPricingMode('discount_percentage')}
              />
              <span>خصم بالنسبة مئوية %</span>
            </label>
            <label className="flex items-center gap-1.5 cursor-pointer">
              <input
                type="radio"
                checked={pricingMode === 'fixed'}
                onChange={() => setPricingMode('fixed')}
              />
              <span>سعر إجمالي ثابت</span>
            </label>
          </div>
        </div>
      </div>

      {/* Pricing Details */}
      <div className="p-3 bg-purple-50/70 rounded-xl border border-purple-100 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs">
        {pricingMode === 'discount_percentage' ? (
          <div className="flex items-center gap-2">
            <label className="font-semibold text-purple-900">نسبة خصم الباقة (%):</label>
            <Input
              type="number"
              min="0"
              max="100"
              value={discountPercentage}
              onChange={(e) => setDiscountPercentage(Number(e.target.value))}
              className="w-20 bg-white h-8 text-center font-bold"
            />
          </div>
        ) : (
          <div className="flex items-center gap-2">
            <label className="font-semibold text-purple-900">السعر الثابت للباقة (EGP):</label>
            <Input
              type="number"
              min="0"
              step="50"
              value={fixedRateEgp}
              onChange={(e) => setFixedRateEgp(Number(e.target.value))}
              className="w-28 bg-white h-8 text-center font-bold"
            />
          </div>
        )}

        <div className="text-right">
          <div className="text-slate-500 text-[11px]">
            القيمة الإجمالية قبل الخصم: <span className="font-bold text-slate-700">{baseValueEgp.toLocaleString()} EGP</span>
          </div>
          <div className="text-purple-900 font-bold text-sm">
            السعر النهائي للباقة: {calculatedFinalPrice.toLocaleString()} EGP
          </div>
        </div>
      </div>

      {/* Included Services Selector */}
      <div className="pt-2 border-t border-slate-100">
        <label className="text-xs font-bold text-slate-800 mb-2 block">
          الخدمات والجلسات المشمولة في الباقة:
        </label>

        <div className="flex items-center gap-2 mb-3">
          <select
            value={selectedServiceToAdd}
            onChange={(e) => setSelectedServiceToAdd(e.target.value)}
            className="flex-1 text-xs h-9 rounded-xl border border-slate-200 bg-white px-3"
          >
            <option value="">-- اختر خدمة لإضافتها إلى الباقة --</option>
            {availableServices.map((srv) => (
              <option key={srv.id} value={srv.id}>
                {srv.item_name} ({srv.standard_rate_egp} EGP - {srv.duration_minutes}m)
              </option>
            ))}
          </select>

          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={handleAddItem}
            disabled={!selectedServiceToAdd}
            className="gap-1 h-9"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>إضافة</span>
          </Button>
        </div>

        {/* Items List */}
        <div className="space-y-2 max-h-48 overflow-y-auto">
          {items.length === 0 ? (
            <div className="text-center py-5 text-slate-400 text-xs border border-dashed rounded-xl">
              لم تقم بإضافة أي جلسات في هذه الباقة بعد.
            </div>
          ) : (
            items.map((item) => (
              <div
                key={item.service_id}
                className="flex items-center justify-between p-2.5 bg-slate-50 rounded-xl border border-slate-200 text-xs"
              >
                <div className="flex items-center gap-2">
                  <Badge variant="outline" className="font-mono text-[10px]">
                    {item.service_id}
                  </Badge>
                  <span className="font-semibold text-slate-800">{item.service_name}</span>
                </div>

                <div className="flex items-center gap-2">
                  <label className="text-[11px] text-slate-500">عدد الجلسات:</label>
                  <Input
                    type="number"
                    min="1"
                    max="50"
                    value={item.quantity}
                    onChange={(e) =>
                      handleQuantityChange(item.service_id, Number(e.target.value))
                    }
                    className="w-16 h-7 text-center font-bold bg-white"
                  />
                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    onClick={() => handleRemoveItem(item.service_id)}
                    className="h-7 w-7 p-0 text-rose-500 hover:text-rose-700 hover:bg-rose-50"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </Button>
                </div>
              </div>
            ))
          )}
        </div>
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
          disabled={isPending || items.length === 0}
          className="bg-purple-600 hover:bg-purple-700 text-white gap-1.5"
        >
          {isPending && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
          <span>{isEditing ? 'تحديث الباقة' : 'حفظ الباقة'}</span>
        </Button>
      </div>
    </form>
  );
}

export function PackageBuilderModal({
  open,
  onOpenChange,
  availableServices,
  packageToEdit,
  onSaved,
}: Props) {
  const isEditing = Boolean(packageToEdit);

  return (
    <Dialog.Root open={open} onOpenChange={onOpenChange}>
      <Dialog.Portal>
        <Dialog.Overlay className="fixed inset-0 bg-slate-900/60 backdrop-blur-xs z-50 animate-in fade-in" />
        <Dialog.Content className="fixed top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 z-50 w-full max-w-xl bg-white rounded-2xl shadow-2xl border border-slate-200 p-6 max-h-[90vh] overflow-y-auto">
          {/* Header */}
          <div className="flex items-center justify-between pb-4 border-b border-slate-100">
            <div className="flex items-center gap-2.5">
              <div className="w-9 h-9 rounded-xl bg-purple-100 flex items-center justify-center text-purple-700">
                <Layers className="w-5 h-5" />
              </div>
              <div>
                <Dialog.Title className="text-base font-bold text-slate-900">
                  {isEditing ? 'تعديل الباقة العلاجية' : 'تصميم باقة علاجية مجمعة جديدة'}
                </Dialog.Title>
                <Dialog.Description className="text-xs text-slate-500">
                  تحديد جلسات الخدمات وحصص الزيارات مع الخصم أو السعر الإجمالي للباقة.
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
            <PackageBuilderForm
              key={packageToEdit?.id || 'new-package'}
              availableServices={availableServices}
              packageToEdit={packageToEdit}
              onClose={() => onOpenChange(false)}
              onSaved={onSaved}
            />
          )}
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
