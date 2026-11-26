'use client';

import React, { useState, useTransition } from 'react';
import {
  Save,
  CheckCircle2,
  AlertCircle,
  Loader2,
  Stethoscope,
  DollarSign,
  Layers,
  Clock,
} from 'lucide-react';
import { Card, CardHeader, CardTitle, CardDescription, CardContent } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Badge } from '@/components/ui/badge';
import type { PractitionerConfig } from '@/modules/admin/clinic-settings.types';
import type {
  CatalogService,
  CompositePackage,
  DoctorCustomization,
} from '@/modules/catalog/domain/catalog.types';
import { saveDoctorCustomizationAction } from '@/actions/catalog';

interface Props {
  practitioners: PractitionerConfig[];
  initialCustomizations: Record<string, DoctorCustomization>;
  services: CatalogService[];
  packages: Record<string, CompositePackage>;
}

export function PractitionerPreferencesView({
  practitioners,
  initialCustomizations,
  services,
  packages,
}: Props) {
  const [selectedPractitionerId, setSelectedPractitionerId] = useState<string>(
    practitioners[0]?.id || ''
  );
  const [customizations, setCustomizations] =
    useState<Record<string, DoctorCustomization>>(initialCustomizations);

  const [isPending, startTransition] = useTransition();
  const [feedback, setFeedback] = useState<{ type: 'success' | 'error'; message: string } | null>(null);

  const currentCustomization: DoctorCustomization = customizations[selectedPractitionerId] || {
    practitioner_id: selectedPractitionerId,
    allowed_service_ids: [],
    allowed_package_ids: [],
    service_overrides: {},
    package_overrides: {},
    buffer_minutes: 0,
  };

  const handleBufferMinutesChange = (val: number) => {
    const safeVal = isNaN(val) ? 0 : Math.max(0, Math.min(120, val));
    setCustomizations((prev) => ({
      ...prev,
      [selectedPractitionerId]: {
        ...currentCustomization,
        buffer_minutes: safeVal,
      },
    }));
  };

  const handleToggleService = (serviceId: string) => {
    const currentList = currentCustomization.allowed_service_ids;
    let updatedList: string[];
    if (currentList.includes(serviceId)) {
      updatedList = currentList.filter((id) => id !== serviceId);
    } else {
      updatedList = [...currentList, serviceId];
    }

    setCustomizations((prev) => ({
      ...prev,
      [selectedPractitionerId]: {
        ...currentCustomization,
        allowed_service_ids: updatedList,
      },
    }));
  };

  const handleTogglePackage = (packageId: string) => {
    const currentList = currentCustomization.allowed_package_ids || [];
    let updatedList: string[];
    if (currentList.includes(packageId)) {
      updatedList = currentList.filter((id) => id !== packageId);
    } else {
      updatedList = [...currentList, packageId];
    }

    setCustomizations((prev) => ({
      ...prev,
      [selectedPractitionerId]: {
        ...currentCustomization,
        allowed_package_ids: updatedList,
      },
    }));
  };

  const handleServiceOverrideChange = (
    serviceId: string,
    field: 'custom_rate_egp' | 'custom_duration_minutes',
    value: string
  ) => {
    const currentOverrides = { ...(currentCustomization.service_overrides || {}) };
    const currentOverride = { ...(currentOverrides[serviceId] || { is_available: true }) };

    if (value === '') {
      delete currentOverride[field];
    } else {
      currentOverride[field] = Number(value);
    }

    if (
      currentOverride.custom_rate_egp === undefined &&
      currentOverride.custom_duration_minutes === undefined
    ) {
      delete currentOverrides[serviceId];
    } else {
      currentOverrides[serviceId] = currentOverride;
    }

    setCustomizations((prev) => ({
      ...prev,
      [selectedPractitionerId]: {
        ...currentCustomization,
        service_overrides: currentOverrides,
      },
    }));
  };

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    setFeedback(null);

    const payload = currentCustomization;

    startTransition(async () => {
      const res = await saveDoctorCustomizationAction(payload);
      if (res.success) {
        setFeedback({ type: 'success', message: res.message });
      } else {
        setFeedback({ type: 'error', message: res.message });
      }
    });
  };

  const activeDoctor = practitioners.find((p) => p.id === selectedPractitionerId);

  return (
    <div className="space-y-6">
      {/* Doctor Switcher Bar */}
      <div className="bg-white p-4 rounded-2xl border border-slate-200 shadow-xs flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <label className="text-xs font-bold text-slate-700 block mb-1">
            اختر الطبيب / أخصائي التغذية لتعديل تفضيلاته:
          </label>
          <div className="flex flex-wrap items-center gap-2">
            {practitioners.map((doc) => {
              const isSelected = doc.id === selectedPractitionerId;
              return (
                <button
                  key={doc.id}
                  type="button"
                  onClick={() => {
                    setSelectedPractitionerId(doc.id);
                    setFeedback(null);
                  }}
                  className={`px-3.5 py-1.5 rounded-xl text-xs font-bold transition-all border ${
                    isSelected
                      ? 'bg-purple-600 text-white border-purple-600 shadow-sm'
                      : 'bg-slate-50 text-slate-700 border-slate-200 hover:bg-slate-100'
                  }`}
                >
                  {doc.name}
                </button>
              );
            })}
          </div>
        </div>

        <Button
          onClick={handleSave}
          disabled={isPending}
          className="bg-purple-600 hover:bg-purple-700 text-white gap-1.5 self-end sm:self-auto shrink-0 shadow-sm"
        >
          {isPending ? (
            <Loader2 className="w-4 h-4 animate-spin" />
          ) : (
            <Save className="w-4 h-4" />
          )}
          <span>حفظ تفضيلات الطبيب</span>
        </Button>
      </div>

      {feedback && (
        <div
          className={`p-3.5 rounded-xl text-xs flex items-center gap-2.5 ${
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

      {/* Doctor Schedule Buffer Setting */}
      <Card className="border-slate-200 shadow-xs">
        <CardHeader className="border-b border-slate-100 pb-3">
          <CardTitle className="text-sm font-bold text-slate-900 flex items-center gap-2">
            <Clock className="w-4 h-4 text-purple-600" />
            <span>وقت الفاصل / الاستراحة بين الكشوفات ({activeDoctor?.name})</span>
          </CardTitle>
          <CardDescription className="text-xs text-slate-500">
            الوقت الاحتياطي المخصص بين كل موعد والآخر في جدول هذا الطبيب لمنع تداخل الكشوفات أو إعطاء وقت لتدوين الملاحظات.
          </CardDescription>
        </CardHeader>
        <CardContent className="pt-4">
          <div className="flex flex-col sm:flex-row sm:items-center gap-4 max-w-md">
            <div className="space-y-1.5 flex-1">
              <label className="text-xs font-semibold text-slate-700">الفاصل الزمني (Buffer بالدقائق)</label>
              <Input
                type="number"
                min={0}
                max={120}
                value={currentCustomization.buffer_minutes ?? 0}
                onChange={(e) => handleBufferMinutesChange(Number(e.target.value))}
                className="w-full text-sm font-medium"
              />
            </div>
            <div className="text-xs text-slate-500 sm:pt-6">
              <span>{currentCustomization.buffer_minutes ? `${currentCustomization.buffer_minutes} دقيقة راحة بين كل كشف` : 'بدون فاصل (كشوفات متتالية مباشرة)'}</span>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Allowed Services Tag Selector */}
      <Card className="border-slate-200 shadow-xs">
        <CardHeader className="border-b border-slate-100 pb-3">
          <div className="flex items-center justify-between">
            <div className="space-y-1">
              <CardTitle className="text-sm font-bold text-slate-900 flex items-center gap-2">
                <Stethoscope className="w-4 h-4 text-purple-600" />
                <span>الخدمات المتاحة للحجز للطبيب ({activeDoctor?.name})</span>
              </CardTitle>
              <CardDescription className="text-xs text-slate-500">
                حدد الخدمات التي يقدمها هذا الطبيب. عند عدم تحديد أي خدمة، تكون جميع خدمات العيادة متاحة تلقائياً.
              </CardDescription>
            </div>

            {currentCustomization.allowed_service_ids.length === 0 ? (
              <Badge className="bg-emerald-50 text-emerald-800 border-emerald-200 text-[11px]">
                جميع خدمات العيادة متاحة (افتراضي)
              </Badge>
            ) : (
              <Badge variant="outline" className="text-purple-700 border-purple-200 bg-purple-50 text-[11px]">
                محدد: {currentCustomization.allowed_service_ids.length} خدمة
              </Badge>
            )}
          </div>
        </CardHeader>

        <CardContent className="pt-4">
          <div className="flex flex-wrap gap-2">
            {services.map((srv) => {
              const isAllowed =
                currentCustomization.allowed_service_ids.length === 0 ||
                currentCustomization.allowed_service_ids.includes(srv.id);
              const isExplicitlySelected =
                currentCustomization.allowed_service_ids.includes(srv.id);

              return (
                <button
                  key={srv.id}
                  type="button"
                  onClick={() => handleToggleService(srv.id)}
                  className={`px-3 py-1.5 rounded-xl text-xs font-semibold transition-all border flex items-center gap-1.5 ${
                    isExplicitlySelected
                      ? 'bg-purple-100 text-purple-900 border-purple-300 font-bold'
                      : isAllowed && currentCustomization.allowed_service_ids.length === 0
                      ? 'bg-slate-100 text-slate-800 border-slate-200 hover:border-purple-300'
                      : 'bg-slate-50 text-slate-400 border-slate-100 opacity-60 hover:opacity-100'
                  }`}
                >
                  <span>{srv.item_name}</span>
                  <span className="text-[10px] text-slate-500 font-normal">
                    ({srv.standard_rate_egp} EGP)
                  </span>
                </button>
              );
            })}
          </div>
        </CardContent>
      </Card>

      {/* Allowed Packages Tag Selector */}
      <Card className="border-slate-200 shadow-xs">
        <CardHeader className="border-b border-slate-100 pb-3">
          <div className="flex items-center justify-between">
            <div className="space-y-1">
              <CardTitle className="text-sm font-bold text-slate-900 flex items-center gap-2">
                <Layers className="w-4 h-4 text-purple-600" />
                <span>الباقات العلاجية المتاحة للطبيب ({activeDoctor?.name})</span>
              </CardTitle>
              <CardDescription className="text-xs text-slate-500">
                حدد الباقات التي يمكن حجز جلساتها مع هذا الطبيب. عند عدم تحديد أي باقة، تكون جميع الباقات متاحة.
              </CardDescription>
            </div>

            {(currentCustomization.allowed_package_ids?.length || 0) === 0 ? (
              <Badge className="bg-emerald-50 text-emerald-800 border-emerald-200 text-[11px]">
                جميع الباقات متاحة (افتراضي)
              </Badge>
            ) : (
              <Badge variant="outline" className="text-purple-700 border-purple-200 bg-purple-50 text-[11px]">
                محدد: {currentCustomization.allowed_package_ids?.length} باقة
              </Badge>
            )}
          </div>
        </CardHeader>

        <CardContent className="pt-4">
          {Object.keys(packages).length === 0 ? (
            <p className="text-xs text-slate-400">لا توجد باقات معرفة في كتالوج العيادة حالياً.</p>
          ) : (
            <div className="flex flex-wrap gap-2">
              {Object.values(packages).map((pkg) => {
                const isAllowed =
                  (currentCustomization.allowed_package_ids?.length || 0) === 0 ||
                  currentCustomization.allowed_package_ids?.includes(pkg.id);
                const isExplicitlySelected =
                  currentCustomization.allowed_package_ids?.includes(pkg.id);

                return (
                  <button
                    key={pkg.id}
                    type="button"
                    onClick={() => handleTogglePackage(pkg.id)}
                    className={`px-3 py-1.5 rounded-xl text-xs font-semibold transition-all border flex items-center gap-1.5 ${
                      isExplicitlySelected
                        ? 'bg-purple-100 text-purple-900 border-purple-300 font-bold'
                        : isAllowed && (currentCustomization.allowed_package_ids?.length || 0) === 0
                        ? 'bg-slate-100 text-slate-800 border-slate-200 hover:border-purple-300'
                        : 'bg-slate-50 text-slate-400 border-slate-100 opacity-60 hover:opacity-100'
                    }`}
                  >
                    <span>{pkg.package_name}</span>
                    <span className="text-[10px] text-slate-500 font-normal">
                      ({pkg.package_rate_egp} EGP)
                    </span>
                  </button>
                );
              })}
            </div>
          )}
        </CardContent>
      </Card>

      {/* Overrides Table Card */}
      <Card className="border-slate-200 shadow-xs">
        <CardHeader className="border-b border-slate-100 pb-3">
          <CardTitle className="text-sm font-bold text-slate-900 flex items-center gap-2">
            <DollarSign className="w-4 h-4 text-purple-600" />
            <span>تخصيص أسعار ومدة الكشف الاستثنائية ({activeDoctor?.name})</span>
          </CardTitle>
          <CardDescription className="text-xs text-slate-500">
            أدخل السعر أو المدة الاستثنائية لهذا الطبيب. ترك الحقل فارغاً يعني استخدام القيمة الافتراضية للعيادة.
          </CardDescription>
        </CardHeader>

        <CardContent className="pt-0">
          <div className="overflow-x-auto">
            <table className="w-full text-right text-xs">
              <thead className="bg-slate-50 border-b border-slate-200 text-slate-600 font-bold">
                <tr>
                  <th className="py-3 px-4">كود الصنف</th>
                  <th className="py-3 px-4">اسم الخدمة</th>
                  <th className="py-3 px-4">السعر الافتراضي للعيادة</th>
                  <th className="py-3 px-4">سعر الطبيب المخصص (EGP)</th>
                  <th className="py-3 px-4">المدة الافتراضية</th>
                  <th className="py-3 px-4">مدة الطبيب المخصصة (دقيقة)</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {services.map((srv) => {
                  const override = currentCustomization.service_overrides?.[srv.id] || {};
                  const hasCustomRate = override.custom_rate_egp !== undefined;
                  const hasCustomDuration = override.custom_duration_minutes !== undefined;

                  return (
                    <tr
                      key={srv.id}
                      className={`hover:bg-slate-50/70 transition-colors ${
                        hasCustomRate || hasCustomDuration ? 'bg-purple-50/30' : ''
                      }`}
                    >
                      <td className="py-3 px-4 font-mono font-bold text-slate-600" dir="ltr">
                        {srv.item_code}
                      </td>
                      <td className="py-3 px-4 font-semibold text-slate-900">{srv.item_name}</td>
                      <td className="py-3 px-4 text-slate-500 font-medium">
                        {srv.standard_rate_egp.toLocaleString()} EGP
                      </td>
                      <td className="py-3 px-4">
                        <Input
                          type="number"
                          placeholder={`${srv.standard_rate_egp} (افتراضي)`}
                          value={override.custom_rate_egp ?? ''}
                          onChange={(e) =>
                            handleServiceOverrideChange(srv.id, 'custom_rate_egp', e.target.value)
                          }
                          className="w-32 h-8 text-xs bg-white text-center font-bold"
                        />
                      </td>
                      <td className="py-3 px-4 text-slate-500 font-medium">
                        {srv.duration_minutes} دقيقة
                      </td>
                      <td className="py-3 px-4">
                        <Input
                          type="number"
                          min="0"
                          placeholder={`${srv.duration_minutes} (افتراضي)`}
                          value={override.custom_duration_minutes ?? ''}
                          onChange={(e) =>
                            handleServiceOverrideChange(
                              srv.id,
                              'custom_duration_minutes',
                              e.target.value
                            )
                          }
                          className="w-32 h-8 text-xs bg-white text-center font-bold"
                        />
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
