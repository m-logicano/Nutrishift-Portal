'use client';

import React, { useState } from 'react';
import {
  Building2,
  Phone,
  MapPin,
  User,
  Plus,
  Search,
  CheckCircle,
  ShieldCheck,
  Stethoscope,
} from 'lucide-react';
import { Card, CardContent } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Badge } from '@/components/ui/badge';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from '@/components/ui/dialog';
import { REFERRALS_COPY_AR } from '@/copy/referrals.ar';
import type { FacilityRecord } from '@/modules/referrals/domain/referral.types';
import { FacilityType } from '@/modules/referrals/domain/referral-enums';
import { saveContractedFacilityAction } from '@/modules/referrals/application/save-facility.action';

interface FacilitiesDirectoryViewProps {
  initialFacilities: FacilityRecord[];
}

export function FacilitiesDirectoryView({ initialFacilities }: FacilitiesDirectoryViewProps) {
  const [facilities, setFacilities] = useState<FacilityRecord[]>(initialFacilities);
  const [searchQuery, setSearchQuery] = useState('');
  const [typeFilter, setTypeFilter] = useState<string>('ALL');

  // Add Facility Dialog state
  const [isAddOpen, setIsAddOpen] = useState(false);
  const [name, setName] = useState('');
  const [type, setType] = useState<FacilityType>(FacilityType.HOSPITAL);
  const [scope, setScope] = useState<'CONTRACTED' | 'KNOWN_EXTERNAL'>('CONTRACTED');
  const [phone, setPhone] = useState('');
  const [address, setAddress] = useState('');
  const [contactPerson, setContactPerson] = useState('');
  const [specialtiesStr, setSpecialtiesStr] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const filtered = facilities.filter((f) => {
    if (typeFilter !== 'ALL' && f.type !== typeFilter) return false;
    if (searchQuery.trim()) {
      const q = searchQuery.toLowerCase().trim();
      const matchName = f.name.toLowerCase().includes(q);
      const matchAddress = f.address.toLowerCase().includes(q);
      const matchPhone = f.phone.includes(q);
      if (!matchName && !matchAddress && !matchPhone) return false;
    }
    return true;
  });

  const handleAddSubmit = async () => {
    try {
      setErrorMsg(null);
      if (!name.trim() || !phone.trim() || !address.trim()) {
        setErrorMsg('يرجى ملء اسم المركز، الهاتف، والعنوان');
        return;
      }

      setIsSubmitting(true);
      const newFacility: FacilityRecord = {
        id: `fac-${Date.now()}`,
        name: name.trim(),
        type,
        scope,
        phone: phone.trim(),
        address: address.trim(),
        contactPerson: contactPerson.trim() || undefined,
        specialties: specialtiesStr
          ? specialtiesStr.split(',').map((s) => s.trim()).filter(Boolean)
          : [],
        isActive: true,
      };

      const res = await saveContractedFacilityAction(newFacility);
      setIsSubmitting(false);

      if (res.success && res.facility) {
        setFacilities((prev) => [res.facility!, ...prev]);
        setIsAddOpen(false);
        setName('');
        setPhone('');
        setAddress('');
        setContactPerson('');
        setSpecialtiesStr('');
      } else {
        setErrorMsg(res.error || 'فشل حفظ المنشأة');
      }
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'حدث خطأ أثناء الحفظ');
      setIsSubmitting(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 bg-white p-6 rounded-2xl border border-slate-100 shadow-sm">
        <div>
          <h1 className="text-2xl font-bold text-slate-900 flex items-center gap-2">
            <Building2 className="h-6 w-6 text-purple-600" />
            {REFERRALS_COPY_AR.nav.directory}
          </h1>
          <p className="text-sm text-slate-500 mt-1">
            دليل الشركاء والمراكز الطبية المعتمدة للتحويل السريري ({facilities.length} منشأة)
          </p>
        </div>
        <Button
          onClick={() => setIsAddOpen(true)}
          className="bg-purple-600 hover:bg-purple-700 text-white rounded-xl shadow-sm gap-2"
        >
          <Plus className="h-4 w-4" />
          إضافة منشأة للدليل
        </Button>
      </div>

      {/* Filter Bar */}
      <Card className="border-slate-100 shadow-sm rounded-2xl">
        <CardContent className="p-4">
          <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
            <div className="relative md:col-span-2">
              <Search className="absolute right-3 top-3 h-4 w-4 text-slate-400" />
              <Input
                placeholder="بحث باسم المركز، المدينة، أو رقم الهاتف..."
                value={searchQuery}
                onChange={(e: React.ChangeEvent<HTMLInputElement>) => setSearchQuery(e.target.value)}
                className="pr-9 rounded-xl border-slate-200"
              />
            </div>
            <div>
              <select
                value={typeFilter}
                onChange={(e: React.ChangeEvent<HTMLSelectElement>) => setTypeFilter(e.target.value)}
                className="flex h-10 w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs text-slate-800 focus:outline-none focus:ring-2 focus:ring-purple-500"
              >
                <option value="ALL">كافة التصنيفات</option>
                {Object.entries(REFERRALS_COPY_AR.facilityTypes).map(([key, label]) => (
                  <option key={key} value={key}>
                    {label}
                  </option>
                ))}
              </select>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Facility Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {filtered.map((fac) => (
          <Card key={fac.id} className="border-slate-100 shadow-sm rounded-2xl hover:border-purple-200 transition-all">
            <CardContent className="p-5 space-y-4">
              <div className="flex items-start justify-between gap-3">
                <div>
                  <div className="flex items-center gap-2 mb-1">
                    <Badge variant="outline" className="bg-purple-50 text-purple-700 border-purple-200 font-semibold text-xs">
                      {REFERRALS_COPY_AR.facilityTypes[fac.type]}
                    </Badge>
                    <Badge variant="outline" className={fac.scope === 'CONTRACTED' ? 'bg-emerald-50 text-emerald-800 border-emerald-200' : 'bg-slate-50 text-slate-700 border-slate-200'}>
                      {REFERRALS_COPY_AR.scopes[fac.scope]}
                    </Badge>
                  </div>
                  <h2 className="text-lg font-bold text-slate-900">{fac.name}</h2>
                </div>
                {fac.isActive && (
                  <span className="flex items-center gap-1 text-xs text-emerald-700 font-semibold bg-emerald-50 px-2.5 py-1 rounded-full border border-emerald-100">
                    <CheckCircle className="h-3.5 w-3.5" />
                    معتمد
                  </span>
                )}
              </div>

              <div className="space-y-1.5 text-xs text-slate-600">
                <div className="flex items-center gap-2">
                  <Phone className="h-3.5 w-3.5 text-slate-400" />
                  <span className="font-mono text-slate-700" dir="ltr">{fac.phone}</span>
                </div>
                <div className="flex items-center gap-2">
                  <MapPin className="h-3.5 w-3.5 text-slate-400" />
                  <span>{fac.address}</span>
                </div>
                {fac.contactPerson && (
                  <div className="flex items-center gap-2">
                    <User className="h-3.5 w-3.5 text-slate-400" />
                    <span>منسق التحويلات: <strong>{fac.contactPerson}</strong></span>
                  </div>
                )}
                {fac.contractEndDate && (
                  <div className="flex items-center gap-2 text-indigo-700 font-medium">
                    <ShieldCheck className="h-3.5 w-3.5" />
                    <span>عقد الشراكة سارٍ حتى: {fac.contractEndDate}</span>
                  </div>
                )}
              </div>

              {fac.specialties.length > 0 && (
                <div className="pt-2 border-t border-slate-100">
                  <div className="text-[11px] font-semibold text-slate-500 mb-1.5 flex items-center gap-1">
                    <Stethoscope className="h-3 w-3" />
                    التخصصات والفحوصات المتاحة:
                  </div>
                  <div className="flex flex-wrap gap-1">
                    {fac.specialties.map((spec, idx) => (
                      <span key={idx} className="text-[11px] bg-slate-100 text-slate-700 px-2 py-0.5 rounded-md">
                        {spec}
                      </span>
                    ))}
                  </div>
                </div>
              )}
            </CardContent>
          </Card>
        ))}
      </div>

      {/* Add Facility Dialog */}
      <Dialog open={isAddOpen} onOpenChange={setIsAddOpen}>
        <DialogContent className="max-w-lg rounded-3xl p-6">
          <DialogHeader>
            <DialogTitle className="text-xl font-bold text-slate-900 flex items-center gap-2">
              <Building2 className="h-5 w-5 text-purple-600" />
              إضافة مركز طبي لدليل التحويلات
            </DialogTitle>
          </DialogHeader>

          {errorMsg && (
            <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-800 text-sm">
              {errorMsg}
            </div>
          )}

          <div className="space-y-3 py-2">
            <div className="space-y-1">
              <label className="text-xs font-semibold text-slate-700 block">اسم المركز / المستشفى</label>
              <Input
                value={name}
                onChange={(e: React.ChangeEvent<HTMLInputElement>) => setName(e.target.value)}
                placeholder="مثال: مستشفى النيل التخصصي"
                className="rounded-xl border-slate-200"
              />
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1">
                <label className="text-xs font-semibold text-slate-700 block">التصنيف</label>
                <select
                  value={type}
                  onChange={(e: React.ChangeEvent<HTMLSelectElement>) => setType(e.target.value as FacilityType)}
                  className="flex h-10 w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs text-slate-800 focus:outline-none focus:ring-2 focus:ring-purple-500"
                >
                  {Object.entries(REFERRALS_COPY_AR.facilityTypes).map(([k, l]) => (
                    <option key={k} value={k}>
                      {l}
                    </option>
                  ))}
                </select>
              </div>
              <div className="space-y-1">
                <label className="text-xs font-semibold text-slate-700 block">النطاق</label>
                <select
                  value={scope}
                  onChange={(e: React.ChangeEvent<HTMLSelectElement>) => setScope(e.target.value as 'CONTRACTED' | 'KNOWN_EXTERNAL')}
                  className="flex h-10 w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs text-slate-800 focus:outline-none focus:ring-2 focus:ring-purple-500"
                >
                  <option value="CONTRACTED">مركز متعاقد (شريك)</option>
                  <option value="KNOWN_EXTERNAL">مركز خارجي مسجل</option>
                </select>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1">
                <label className="text-xs font-semibold text-slate-700 block">رقم الهاتف</label>
                <Input
                  value={phone}
                  onChange={(e: React.ChangeEvent<HTMLInputElement>) => setPhone(e.target.value)}
                  placeholder="+2010xxxxxxxx"
                  className="rounded-xl border-slate-200"
                  dir="ltr"
                />
              </div>
              <div className="space-y-1">
                <label className="text-xs font-semibold text-slate-700 block">مسؤول التنسيق</label>
                <Input
                  value={contactPerson}
                  onChange={(e: React.ChangeEvent<HTMLInputElement>) => setContactPerson(e.target.value)}
                  placeholder="اسم الطبيب أو المنسق"
                  className="rounded-xl border-slate-200"
                />
              </div>
            </div>

            <div className="space-y-1">
              <label className="text-xs font-semibold text-slate-700 block">العنوان بالتفصيل</label>
              <Input
                value={address}
                onChange={(e: React.ChangeEvent<HTMLInputElement>) => setAddress(e.target.value)}
                placeholder="الشارع، المنطقة، المدينة"
                className="rounded-xl border-slate-200"
              />
            </div>

            <div className="space-y-1">
              <label className="text-xs font-semibold text-slate-700 block">التخصصات المتاحة (مفصولة بفواصل)</label>
              <Input
                value={specialtiesStr}
                onChange={(e: React.ChangeEvent<HTMLInputElement>) => setSpecialtiesStr(e.target.value)}
                placeholder="رنين مغناطيسي, جراحة أوعية, تحاليل هرمونات"
                className="rounded-xl border-slate-200"
              />
            </div>
          </div>

          <DialogFooter className="gap-2 sm:gap-0">
            <Button variant="ghost" onClick={() => setIsAddOpen(false)} disabled={isSubmitting} className="rounded-xl">
              إلغاء
            </Button>
            <Button
              onClick={handleAddSubmit}
              disabled={isSubmitting}
              className="bg-purple-600 hover:bg-purple-700 text-white rounded-xl"
            >
              {isSubmitting ? 'جارٍ الحفظ...' : 'إضافة المنشأة'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
