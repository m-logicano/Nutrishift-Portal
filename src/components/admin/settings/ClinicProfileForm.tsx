'use client';

import React, { useState, useTransition } from 'react';
import Link from 'next/link';
import { updateClinicProfileAction } from '@/actions/admin';
import type { ClinicDefaults, ClinicProfile } from '@/modules/admin/clinic-settings.types';
import { SETTINGS_COPY } from '@/copy/settings';
import {
  Save,
  CheckCircle,
  AlertCircle,
  Loader2,
  Building2,
  Phone,
  Mail,
  MapPin,
  Globe,
  FileBadge,
  ArrowLeft,
} from 'lucide-react';
import { Card, CardHeader, CardTitle, CardDescription, CardContent } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';

interface Props {
  initialDefaults: ClinicDefaults;
}

export function ClinicProfileForm({ initialDefaults }: Props) {
  const [isPending, startTransition] = useTransition();
  const [feedback, setFeedback] = useState<{ type: 'success' | 'error'; message: string } | null>(null);

  // Profile fields
  const [profile, setProfile] = useState<ClinicProfile>(
    initialDefaults.clinicProfile || {
      nameAr: 'عيادات نوتري شيفت التخصصية',
      nameEn: 'NutriShift Specialized Clinics',
      legalName: 'NutriShift Health Care LLC',
      taxId: '',
      commercialRegister: '',
      phone: '+20 100 000 0000',
      phoneSecondary: '',
      whatsapp: '+20 100 000 0000',
      email: 'info@nutrishift.com',
      supportEmail: 'support@nutrishift.com',
      website: 'https://nutrishift.net',
      addressStreet: 'شارع النصر، المعادي',
      city: 'القاهرة',
      state: 'القاهرة',
      country: 'مصر',
      postalCode: '11728',
      googleMapsUrl: '',
      logoUrl: '/logo.png',
      faviconUrl: '/favicon.ico',
    }
  );

  const handleFieldChange = (field: keyof ClinicProfile, value: string) => {
    setProfile((prev) => ({ ...prev, [field]: value }));
  };

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    setFeedback(null);

    startTransition(async () => {
      const res = await updateClinicProfileAction(profile);

      if (res.success) {
        setFeedback({
          type: 'success',
          message: 'تم حفظ وتحديث بيانات وهوية المنشأة بنجاح!',
        });
      } else {
        setFeedback({
          type: 'error',
          message: res.error || SETTINGS_COPY.saveError,
        });
      }
    });
  };

  return (
    <form onSubmit={handleSave} className="space-y-8">
      {feedback && (
        <div
          className={`p-4 rounded-xl text-sm flex items-center gap-3 ${
            feedback.type === 'success'
              ? 'bg-emerald-50 border border-emerald-200 text-emerald-800'
              : 'bg-red-50 border border-red-200 text-red-800'
          }`}
        >
          {feedback.type === 'success' ? (
            <CheckCircle className="w-5 h-5 shrink-0 text-emerald-600" />
          ) : (
            <AlertCircle className="w-5 h-5 shrink-0 text-red-600" />
          )}
          <span>{feedback.message}</span>
        </div>
      )}

      {/* 1. Official Identity & Branding */}
      <Card>
        <CardHeader className="border-b border-slate-100 pb-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
            <CardTitle className="text-base font-bold text-slate-900 flex items-center gap-2">
              <Building2 className="w-5 h-5 text-purple-600" />
              <span>{SETTINGS_COPY.profile.title}</span>
            </CardTitle>
            <Badge variant="outline" className="text-purple-700 bg-purple-50 border-purple-200 text-xs w-fit">
              الهوية الرسمية
            </Badge>
          </div>
          <CardDescription className="text-xs text-slate-500 mt-1">
            {SETTINGS_COPY.profile.desc}
          </CardDescription>
        </CardHeader>

        <CardContent className="pt-6 space-y-4">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="space-y-1.5">
              <label className="text-xs font-semibold text-slate-700">{SETTINGS_COPY.profile.nameAr}</label>
              <Input
                type="text"
                required
                value={profile.nameAr}
                onChange={(e) => handleFieldChange('nameAr', e.target.value)}
              />
            </div>
            <div className="space-y-1.5">
              <label className="text-xs font-semibold text-slate-700">{SETTINGS_COPY.profile.nameEn}</label>
              <Input
                type="text"
                required
                dir="ltr"
                value={profile.nameEn}
                onChange={(e) => handleFieldChange('nameEn', e.target.value)}
              />
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div className="space-y-1.5">
              <label className="text-xs font-semibold text-slate-700">{SETTINGS_COPY.profile.legalName}</label>
              <Input
                type="text"
                value={profile.legalName}
                onChange={(e) => handleFieldChange('legalName', e.target.value)}
              />
            </div>
            <div className="space-y-1.5">
              <label className="text-xs font-semibold text-slate-700 flex items-center gap-1">
                <FileBadge className="w-3.5 h-3.5 text-slate-400" />
                <span>{SETTINGS_COPY.profile.taxId}</span>
              </label>
              <Input
                type="text"
                dir="ltr"
                placeholder="123-456-789"
                value={profile.taxId}
                onChange={(e) => handleFieldChange('taxId', e.target.value)}
              />
            </div>
            <div className="space-y-1.5">
              <label className="text-xs font-semibold text-slate-700">{SETTINGS_COPY.profile.commercialRegister}</label>
              <Input
                type="text"
                dir="ltr"
                placeholder="CR-00000"
                value={profile.commercialRegister}
                onChange={(e) => handleFieldChange('commercialRegister', e.target.value)}
              />
            </div>
          </div>
        </CardContent>
      </Card>

      {/* 2. Official Contact Information */}
      <Card>
        <CardHeader className="border-b border-slate-100 pb-4">
          <CardTitle className="text-base font-bold text-slate-900 flex items-center gap-2">
            <Phone className="w-5 h-5 text-emerald-600" />
            <span>بيانات الاتصال والتواصل المعتمدة</span>
          </CardTitle>
          <CardDescription className="text-xs text-slate-500 mt-1">
            أرقام الهاتف، الواتساب، والبريد الإلكتروني المعتمد لخدمة العملاء والتأكيدات.
          </CardDescription>
        </CardHeader>

        <CardContent className="pt-6 space-y-4">
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div className="space-y-1.5">
              <label className="text-xs font-semibold text-slate-700">{SETTINGS_COPY.profile.phone}</label>
              <Input
                type="tel"
                dir="ltr"
                required
                value={profile.phone}
                onChange={(e) => handleFieldChange('phone', e.target.value)}
              />
            </div>
            <div className="space-y-1.5">
              <label className="text-xs font-semibold text-slate-700">{SETTINGS_COPY.profile.phoneSecondary}</label>
              <Input
                type="tel"
                dir="ltr"
                placeholder="+20 2 0000 0000"
                value={profile.phoneSecondary}
                onChange={(e) => handleFieldChange('phoneSecondary', e.target.value)}
              />
            </div>
            <div className="space-y-1.5">
              <label className="text-xs font-semibold text-slate-700">{SETTINGS_COPY.profile.whatsapp}</label>
              <Input
                type="tel"
                dir="ltr"
                value={profile.whatsapp}
                onChange={(e) => handleFieldChange('whatsapp', e.target.value)}
              />
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div className="space-y-1.5">
              <label className="text-xs font-semibold text-slate-700 flex items-center gap-1">
                <Mail className="w-3.5 h-3.5 text-slate-400" />
                <span>{SETTINGS_COPY.profile.email}</span>
              </label>
              <Input
                type="email"
                dir="ltr"
                required
                value={profile.email}
                onChange={(e) => handleFieldChange('email', e.target.value)}
              />
            </div>
            <div className="space-y-1.5">
              <label className="text-xs font-semibold text-slate-700">{SETTINGS_COPY.profile.supportEmail}</label>
              <Input
                type="email"
                dir="ltr"
                value={profile.supportEmail}
                onChange={(e) => handleFieldChange('supportEmail', e.target.value)}
              />
            </div>
            <div className="space-y-1.5">
              <label className="text-xs font-semibold text-slate-700 flex items-center gap-1">
                <Globe className="w-3.5 h-3.5 text-slate-400" />
                <span>{SETTINGS_COPY.profile.website}</span>
              </label>
              <Input
                type="url"
                dir="ltr"
                value={profile.website}
                onChange={(e) => handleFieldChange('website', e.target.value)}
              />
            </div>
          </div>
        </CardContent>
      </Card>

      {/* 3. Physical Address & Location */}
      <Card>
        <CardHeader className="border-b border-slate-100 pb-4">
          <CardTitle className="text-base font-bold text-slate-900 flex items-center gap-2">
            <MapPin className="w-5 h-5 text-amber-600" />
            <span>العنوان والموقع الجغرافي للمقر</span>
          </CardTitle>
          <CardDescription className="text-xs text-slate-500 mt-1">
            العنوان الفيزيائي للعيادة المطبوع على الإيصالات والموجه للمرضى الجدد.
          </CardDescription>
        </CardHeader>

        <CardContent className="pt-6 space-y-4">
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div className="md:col-span-2 space-y-1.5">
              <label className="text-xs font-semibold text-slate-700">{SETTINGS_COPY.profile.addressStreet}</label>
              <Input
                type="text"
                required
                value={profile.addressStreet}
                onChange={(e) => handleFieldChange('addressStreet', e.target.value)}
              />
            </div>
            <div className="space-y-1.5">
              <label className="text-xs font-semibold text-slate-700">{SETTINGS_COPY.profile.city}</label>
              <Input
                type="text"
                required
                value={profile.city}
                onChange={(e) => handleFieldChange('city', e.target.value)}
              />
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="space-y-1.5">
              <label className="text-xs font-semibold text-slate-700">{SETTINGS_COPY.profile.country}</label>
              <Input
                type="text"
                value={profile.country}
                onChange={(e) => handleFieldChange('country', e.target.value)}
              />
            </div>
            <div className="space-y-1.5">
              <label className="text-xs font-semibold text-slate-700">{SETTINGS_COPY.profile.googleMapsUrl}</label>
              <Input
                type="url"
                dir="ltr"
                placeholder="https://maps.google.com/?q=..."
                value={profile.googleMapsUrl}
                onChange={(e) => handleFieldChange('googleMapsUrl', e.target.value)}
              />
            </div>
          </div>
        </CardContent>
      </Card>

      {/* 4. Branch Facilities Link & Callout */}
      <Card className="border-dashed border-purple-200 bg-purple-50/40">
        <CardContent className="p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="flex items-start gap-3.5">
            <div className="w-10 h-10 rounded-xl bg-purple-100 text-purple-700 flex items-center justify-center shrink-0 mt-0.5">
              <Building2 className="w-5 h-5" />
            </div>
            <div>
              <h4 className="text-sm font-bold text-slate-900">
                فروع ومقرات المنشأة التشغيلية
              </h4>
              <p className="text-xs text-slate-600 mt-1 max-w-xl">
                تتم إدارة الفروع الفيزيائية المتعددة (مثل المعادي، المهندسين)، مواعيد فتح وإغلاق الأبواب الخاصة بكل فرع، وغرف الكشف ومراكز التكلفة بشكل مستقل عبر قسم الفروع.
              </p>
            </div>
          </div>
          <Link
            href="/admin/settings/branches"
            className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-white border border-purple-200 text-purple-700 text-xs font-bold hover:bg-purple-50 transition-colors shadow-2xs shrink-0"
          >
            <span>إدارة فروع المنشأة</span>
            <ArrowLeft className="w-4 h-4" />
          </Link>
        </CardContent>
      </Card>

      {/* Save Action */}
      <div className="flex justify-end pt-2">
        <Button
          type="submit"
          variant="default"
          disabled={isPending}
          className="gap-2 font-bold px-8 h-11 shadow-xs"
        >
          {isPending ? (
            <>
              <Loader2 className="w-4 h-4 animate-spin" />
              <span>جاري الحفظ في ERPNext...</span>
            </>
          ) : (
            <>
              <Save className="w-4 h-4" />
              <span>{SETTINGS_COPY.profile.saveButton}</span>
            </>
          )}
        </Button>
      </div>
    </form>
  );
}
