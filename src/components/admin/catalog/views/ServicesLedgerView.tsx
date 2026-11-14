'use client';

import React, { useState, useMemo } from 'react';
import {
  Plus,
  Search,
  CheckCircle2,
  XCircle,
  Clock,
  Edit2,
} from 'lucide-react';
import { Card } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Badge } from '@/components/ui/badge';
import type { CatalogService, ServiceType } from '@/modules/catalog/domain/catalog.types';
import { ServiceModal } from '../ServiceModal';

interface Props {
  initialServices: CatalogService[];
}

const SERVICE_TYPE_LABELS: Record<ServiceType, { label: string; color: string }> = {
  consultation: { label: 'كشف رئيسي', color: 'bg-purple-100 text-purple-800 border-purple-200' },
  follow_up: { label: 'متابعة / إعادة', color: 'bg-blue-100 text-blue-800 border-blue-200' },
  inbody_scan: { label: 'فحص إنبودي', color: 'bg-emerald-100 text-emerald-800 border-emerald-200' },
  auxiliary: { label: 'مساعدة (0 دقيقة)', color: 'bg-amber-100 text-amber-800 border-amber-200' },
  package_session: { label: 'جلسة باقة', color: 'bg-indigo-100 text-indigo-800 border-indigo-200' },
  online_nutrition_program: { label: 'برنامج تغذية أونلاين', color: 'bg-teal-100 text-teal-800 border-teal-200' },
};

export function ServicesLedgerView({ initialServices }: Props) {
  const [services, setServices] = useState<CatalogService[]>(initialServices);
  const [search, setSearch] = useState('');
  const [typeFilter, setTypeFilter] = useState<string>('all');
  const [modalOpen, setModalOpen] = useState(false);
  const [selectedService, setSelectedService] = useState<CatalogService | null>(null);

  const filteredServices = useMemo(() => {
    return services.filter((s) => {
      const matchSearch =
        s.item_name.toLowerCase().includes(search.toLowerCase()) ||
        s.item_code.toLowerCase().includes(search.toLowerCase());
      const matchType = typeFilter === 'all' || s.service_type === typeFilter;
      return matchSearch && matchType;
    });
  }, [services, search, typeFilter]);

  const handleSaved = (saved: CatalogService) => {
    setServices((prev) => {
      const idx = prev.findIndex((item) => item.item_code === saved.item_code);
      if (idx !== -1) {
        const copy = [...prev];
        copy[idx] = saved;
        return copy;
      }
      return [saved, ...prev];
    });
  };

  return (
    <div className="space-y-4">
      {/* Search & Actions Bar */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 bg-white p-4 rounded-2xl border border-slate-200 shadow-xs">
        <div className="flex flex-wrap items-center gap-2.5 flex-1 max-w-lg">
          <div className="relative flex-1 min-w-[200px]">
            <Search className="w-4 h-4 text-slate-400 absolute right-3 top-1/2 -translate-y-1/2" />
            <Input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="البحث باسم الخدمة أو الكود..."
              className="pr-9 text-xs h-9"
            />
          </div>

          <select
            value={typeFilter}
            onChange={(e) => setTypeFilter(e.target.value)}
            className="text-xs h-9 rounded-xl border border-slate-200 bg-white px-3 font-medium text-slate-700"
          >
            <option value="all">جميع الأنواع</option>
            <option value="consultation">كشف رئيسي</option>
            <option value="follow_up">إعادة ومتابعة</option>
            <option value="inbody_scan">فحص إنبودي</option>
            <option value="auxiliary">خدمات مساعدة (0 دقيقة)</option>
            <option value="package_session">جلسات الباقات</option>
          </select>
        </div>

        <Button
          size="sm"
          onClick={() => {
            setSelectedService(null);
            setModalOpen(true);
          }}
          className="bg-purple-600 hover:bg-purple-700 text-white gap-1.5 shrink-0"
        >
          <Plus className="w-4 h-4" />
          <span>إضافة خدمة جديدة</span>
        </Button>
      </div>

      {/* Services Table Card */}
      <Card className="border-slate-200 shadow-xs overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-right text-xs">
            <thead className="bg-slate-50 border-b border-slate-200 text-slate-600 font-bold">
              <tr>
                <th className="py-3 px-4">كود الصنف</th>
                <th className="py-3 px-4">اسم الخدمة</th>
                <th className="py-3 px-4">نوع الخدمة</th>
                <th className="py-3 px-4">السعر الافتراضي</th>
                <th className="py-3 px-4">المدة المحددة</th>
                <th className="py-3 px-4">الحالة</th>
                <th className="py-3 px-4 text-center">إجراءات</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {filteredServices.length === 0 ? (
                <tr>
                  <td colSpan={7} className="text-center py-10 text-slate-400">
                    لا توجد خدمات مطابقة لخيارات البحث الحالية.
                  </td>
                </tr>
              ) : (
                filteredServices.map((service) => {
                  const typeConfig = SERVICE_TYPE_LABELS[service.service_type] || {
                    label: service.service_type,
                    color: 'bg-slate-100 text-slate-800',
                  };

                  return (
                    <tr key={service.id} className="hover:bg-slate-50/70 transition-colors">
                      <td className="py-3.5 px-4 font-mono font-bold text-slate-700" dir="ltr">
                        {service.item_code}
                      </td>
                      <td className="py-3.5 px-4 font-semibold text-slate-900">
                        {service.item_name}
                      </td>
                      <td className="py-3.5 px-4">
                        <Badge variant="outline" className={`text-[10px] ${typeConfig.color}`}>
                          {typeConfig.label}
                        </Badge>
                      </td>
                      <td className="py-3.5 px-4 font-bold text-slate-800">
                        {service.standard_rate_egp.toLocaleString()} EGP
                      </td>
                      <td className="py-3.5 px-4">
                        {service.duration_minutes === 0 ? (
                          <Badge variant="outline" className="text-[10px] text-amber-700 bg-amber-50 border-amber-200">
                            0 دقيقة (مساعدة)
                          </Badge>
                        ) : (
                          <span className="flex items-center gap-1 text-slate-600 font-medium">
                            <Clock className="w-3.5 h-3.5 text-slate-400" />
                            <span>{service.duration_minutes} دقيقة</span>
                          </span>
                        )}
                      </td>
                      <td className="py-3.5 px-4">
                        {service.is_active ? (
                          <span className="flex items-center gap-1 text-emerald-700 font-semibold text-[11px]">
                            <CheckCircle2 className="w-3.5 h-3.5 text-emerald-500" />
                            <span>متاح</span>
                          </span>
                        ) : (
                          <span className="flex items-center gap-1 text-slate-400 font-medium text-[11px]">
                            <XCircle className="w-3.5 h-3.5 text-slate-400" />
                            <span>معطل</span>
                          </span>
                        )}
                      </td>
                      <td className="py-3.5 px-4 text-center">
                        <Button
                          variant="ghost"
                          size="sm"
                          onClick={() => {
                            setSelectedService(service);
                            setModalOpen(true);
                          }}
                          className="h-8 w-8 p-0 text-slate-500 hover:text-purple-600 hover:bg-purple-50"
                        >
                          <Edit2 className="w-3.5 h-3.5" />
                        </Button>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </Card>

      <ServiceModal
        open={modalOpen}
        onOpenChange={setModalOpen}
        service={selectedService}
        onSaved={handleSaved}
      />
    </div>
  );
}
