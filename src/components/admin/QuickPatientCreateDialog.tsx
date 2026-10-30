'use client';

import React, { useState, useTransition, useEffect } from 'react';
import * as Dialog from '@radix-ui/react-dialog';
import * as Tabs from '@radix-ui/react-tabs';
import {
  UserPlus,
  X,
  Loader2,
  User,
  MapPin,
  ShieldCheck,
  CheckCircle2,
  AlertCircle,
  Sparkles,
  Phone,
  Building,
} from 'lucide-react';
import { createWalkInPatientAction } from '@/actions/admin';
import type { SelectedPatient } from './PatientSearchCombobox';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { cn } from '@/lib/utils';

interface Props {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  /** Called with the newly created patient after successful registration */
  onCreated: (patient: SelectedPatient) => void;
  /** Pre-populate name from failed search query */
  prefillName?: string;
}

// Major Egyptian Governorates
const EGYPTIAN_GOVERNORATES = [
  'القاهرة',
  'الجيزة',
  'الإسكندرية',
  'الدقهلية',
  'الشرقية',
  'القليوبية',
  'البحيرة',
  'الغربية',
  'المنوفية',
  'دمياط',
  'كفر الشيخ',
  'الفيوم',
  'بني سويف',
  'المنيا',
  'أسيوط',
  'سوهاج',
  'قنا',
  'الأقصر',
  'أسوان',
  'البحر الأحمر',
  'الإسماعيلية',
  'السويس',
  'بورسعيد',
  'شمال سيناء',
  'جنوب سيناء',
  'مطروح',
  'الوادي الجديد',
];

// Popular Insurance Providers in Egypt
const INSURANCE_PROVIDERS = [
  'أكسا للتأمين (AXA)',
  'بوبا للرعاية الصحية (Bupa)',
  'ميتلايف أليكو (MetLife)',
  'مصر للتأمين',
  'جي أي جي (GIG Egypt)',
  'ميدنت (MedNet)',
  'الرعاية الصحية (Nextcare)',
  'برايم هيلث (Prime Health)',
  'نقابة الأطباء',
  'نقابة المهندسين',
  'نقابة المعلمين',
  'شركة خاصة / تعاقد مباشر',
];

/**
 * Validates and normalizes Egyptian mobile phone numbers.
 * Valid Egyptian mobile prefix: 010, 011, 012, 015 (11 digits total).
 */
export function validateEgyptianPhone(rawPhone: string): {
  isValid: boolean;
  normalized: string;
  carrier?: string;
  error?: string;
} {
  if (!rawPhone || !rawPhone.trim()) {
    return { isValid: false, normalized: '', error: 'رقم الهاتف مطلوب.' };
  }

  // Strip spaces, dashes, parentheses
  let digits = rawPhone.trim().replace(/[\s\-\(\)]/g, '');

  // Handle international prefix (+20 or 0020)
  if (digits.startsWith('+20')) {
    digits = '0' + digits.slice(3);
  } else if (digits.startsWith('0020')) {
    digits = '0' + digits.slice(4);
  } else if (digits.length === 10 && digits.startsWith('1')) {
    // Missing leading zero (e.g. 1012345678)
    digits = '0' + digits;
  }

  // Must be exactly 11 digits and start with 010, 011, 012, or 015
  const match = digits.match(/^01([0125])\d{8}$/);
  if (!match) {
    return {
      isValid: false,
      normalized: digits,
      error: 'يجب إدخال رقم محمول مصري صحيح مكون من 11 رقماً (010, 011, 012, 015).',
    };
  }

  const carrierMap: Record<string, string> = {
    '0': 'فودافون (Vodafone)',
    '1': 'أورنج (Orange)',
    '2': 'اتصالات (e&)',
    '5': 'وي (WE)',
  };

  return {
    isValid: true,
    normalized: digits,
    carrier: carrierMap[match[1]],
  };
}

/**
 * Calculates approximate DOB (YYYY-01-01) from age in years.
 */
export function calculateDobFromAge(age: number): string {
  if (!age || isNaN(age) || age <= 0 || age > 130) return '';
  const currentYear = new Date().getFullYear();
  return `${currentYear - Math.floor(age)}-01-01`;
}

/**
 * Calculates completed age in years from DOB string.
 */
export function calculateAgeFromDob(dob: string): number | null {
  if (!dob || !dob.trim()) return null;
  const birthDate = new Date(dob);
  if (isNaN(birthDate.getTime())) return null;

  const today = new Date();
  let age = today.getFullYear() - birthDate.getFullYear();
  const m = today.getMonth() - birthDate.getMonth();
  if (m < 0 || (m === 0 && today.getDate() < birthDate.getDate())) {
    age--;
  }
  return age >= 0 && age <= 130 ? age : null;
}

export function QuickPatientCreateDialog({ open, onOpenChange, onCreated, prefillName }: Props) {
  const [isPending, startTransition] = useTransition();
  const [activeTab, setActiveTab] = useState<'basic' | 'address' | 'insurance'>('basic');
  const [error, setError] = useState<string | null>(null);

  // Tab 1: Basic & Identity
  const [patientName, setPatientName] = useState(prefillName || '');
  const [phone, setPhone] = useState('');
  const [sex, setSex] = useState<'Female' | 'Male' | 'Other'>('Female'); // Pre-selected Female by default
  const [age, setAge] = useState<number | ''>('');
  const [dob, setDob] = useState<string>('');

  // Tab 2: Contact & Location
  const [email, setEmail] = useState('');
  const [autoEmail, setAutoEmail] = useState(true);
  const [governorate, setGovernorate] = useState('القاهرة');
  const [city, setCity] = useState('');
  const [address, setAddress] = useState('');

  // Tab 3: Insurance & Classification
  const [insuranceCompany, setInsuranceCompany] = useState('');
  const [insurancePolicyNo, setInsurancePolicyNo] = useState('');
  const [insuranceCode, setInsuranceCode] = useState('');
  const [insurancePlan, setInsurancePlan] = useState('');
  const [insuranceExpiry, setInsuranceExpiry] = useState('');
  const [jobCompany, setJobCompany] = useState('');
  const [referralSource, setReferralSource] = useState('زيارة مباشرة (Walk-in)');

  // Reset or initialize on open
  useEffect(() => {
    if (open) {
      setPatientName(prefillName || '');
      setPhone('');
      setSex('Female'); // Always default to Female
      setAge('');
      setDob('');
      setEmail('');
      setAutoEmail(true);
      setGovernorate('القاهرة');
      setCity('');
      setAddress('');
      setInsuranceCompany('');
      setInsurancePolicyNo('');
      setInsuranceCode('');
      setInsurancePlan('');
      setInsuranceExpiry('');
      setJobCompany('');
      setReferralSource('زيارة مباشرة (Walk-in)');
      setError(null);
      setActiveTab('basic');
    }
  }, [open, prefillName]);

  // Handle Age change -> auto sync DOB
  const handleAgeChange = (val: string) => {
    if (val === '') {
      setAge('');
      return;
    }
    const num = parseInt(val, 10);
    if (!isNaN(num)) {
      setAge(num);
      const calculated = calculateDobFromAge(num);
      if (calculated) setDob(calculated);
    }
  };

  // Handle DOB change -> auto sync Age
  const handleDobChange = (val: string) => {
    setDob(val);
    const calculatedAge = calculateAgeFromDob(val);
    if (calculatedAge !== null) {
      setAge(calculatedAge);
    }
  };

  // Live Phone Validation State
  const phoneValidation = validateEgyptianPhone(phone);
  const isTab1Valid = patientName.trim().length >= 2 && phoneValidation.isValid;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    if (!patientName.trim()) {
      setError('يرجى إدخال اسم المريض بالكامل.');
      setActiveTab('basic');
      return;
    }

    if (!phoneValidation.isValid) {
      setError(phoneValidation.error || 'يرجى إدخال رقم هاتف محمول مصري صحيح.');
      setActiveTab('basic');
      return;
    }

    startTransition(async () => {
      const res = await createWalkInPatientAction({
        patientName: patientName.trim(),
        phone: phoneValidation.normalized,
        email: autoEmail && !email.trim() ? undefined : email.trim() || undefined,
        sex,
        age: typeof age === 'number' ? age : undefined,
        dob: dob || undefined,
        governorate: governorate || undefined,
        city: city.trim() || undefined,
        address: address.trim() || undefined,
        insuranceCompany: insuranceCompany.trim() || undefined,
        insurancePolicyNo: insurancePolicyNo.trim() || undefined,
        insuranceCode: insuranceCode.trim() || undefined,
        insurancePlan: insurancePlan.trim() || undefined,
        insuranceExpiry: insuranceExpiry || undefined,
        jobCompany: jobCompany.trim() || undefined,
        referralSource: referralSource || undefined,
      });

      if (res.success) {
        onCreated({
          patientId: res.patientId,
          patientName: res.patientName,
          email: res.email,
          phone: res.phone,
        });
        onOpenChange(false);
      } else {
        setError(res.error || 'فشل تسجيل المريض.');
      }
    });
  };

  return (
    <Dialog.Root open={open} onOpenChange={onOpenChange}>
      <Dialog.Portal>
        <Dialog.Overlay className="fixed inset-0 bg-slate-900/50 backdrop-blur-sm z-40 data-[state=open]:animate-in data-[state=closed]:animate-out data-[state=closed]:fade-out-0 data-[state=open]:fade-in-0" />
        <Dialog.Content
          className="fixed left-[50%] top-[50%] z-50 translate-x-[-50%] translate-y-[-50%] w-full max-w-2xl bg-white rounded-2xl shadow-2xl border border-slate-200 overflow-hidden data-[state=open]:animate-in data-[state=closed]:animate-out data-[state=closed]:fade-out-0 data-[state=open]:fade-in-0 data-[state=closed]:zoom-out-95 data-[state=open]:zoom-in-95"
          dir="rtl"
        >
          {/* Header */}
          <div className="bg-gradient-to-l from-emerald-50 via-slate-50 to-white px-7 py-5 border-b border-slate-200/90 flex items-center justify-between">
            <div className="flex items-center gap-3">
              <div className="w-11 h-11 rounded-2xl bg-emerald-600 text-white flex items-center justify-center shadow-md shadow-emerald-600/20">
                <UserPlus className="w-5 h-5" />
              </div>
              <div>
                <Dialog.Title className="text-lg font-bold text-slate-900 leading-snug">
                  تسجيل مريض جديد (Quick Intake)
                </Dialog.Title>
                <Dialog.Description className="text-xs text-slate-500 mt-1.5 leading-relaxed">
                  تسجيل فوري للمريض وربطه بـ ERPNext مع دعم التأمين والملف الطبي
                </Dialog.Description>
              </div>
            </div>
            <Dialog.Close asChild>
              <button
                type="button"
                className="text-slate-400 hover:text-slate-600 transition-colors rounded-lg p-1.5 hover:bg-slate-100"
                aria-label="إغلاق"
              >
                <X className="w-5 h-5" />
              </button>
            </Dialog.Close>
          </div>

          {/* Error Banner */}
          {error && (
            <div className="mx-7 mt-5 p-4 rounded-xl bg-red-50 border border-red-200 text-xs text-red-800 flex items-center gap-2">
              <AlertCircle className="w-4 h-4 text-red-600 shrink-0" />
              <span>{error}</span>
            </div>
          )}

          <form onSubmit={handleSubmit} noValidate className="p-7 pt-5">
            <Tabs.Root
              value={activeTab}
              onValueChange={(val) => setActiveTab(val as 'basic' | 'address' | 'insurance')}
              className="space-y-6"
            >
              {/* Tab Navigation Triggers */}
              <Tabs.List className="flex gap-2.5 p-1.5 bg-slate-100/90 rounded-xl border border-slate-200/90 text-xs font-semibold">
                <Tabs.Trigger
                  value="basic"
                  className={cn(
                    'flex-1 flex items-center justify-center gap-2 py-2.5 px-4 rounded-lg transition-all',
                    'data-[state=active]:bg-white data-[state=active]:text-emerald-800 data-[state=active]:shadow-sm data-[state=active]:font-bold text-slate-600 hover:text-slate-900'
                  )}
                >
                  <User className="w-4 h-4 text-emerald-600" />
                  <span>البيانات الأساسية</span>
                  {isTab1Valid && (
                    <span className="w-2 h-2 rounded-full bg-emerald-500" title="مكتمل" />
                  )}
                </Tabs.Trigger>

                <Tabs.Trigger
                  value="address"
                  className={cn(
                    'flex-1 flex items-center justify-center gap-2 py-2.5 px-4 rounded-lg transition-all',
                    'data-[state=active]:bg-white data-[state=active]:text-emerald-800 data-[state=active]:shadow-sm data-[state=active]:font-bold text-slate-600 hover:text-slate-900'
                  )}
                >
                  <MapPin className="w-4 h-4 text-blue-600" />
                  <span>العنوان والتواصل</span>
                </Tabs.Trigger>

                <Tabs.Trigger
                  value="insurance"
                  className={cn(
                    'flex-1 flex items-center justify-center gap-2 py-2.5 px-4 rounded-lg transition-all',
                    'data-[state=active]:bg-white data-[state=active]:text-emerald-800 data-[state=active]:shadow-sm data-[state=active]:font-bold text-slate-600 hover:text-slate-900'
                  )}
                >
                  <ShieldCheck className="w-4 h-4 text-amber-600" />
                  <span>التأمين والتصنيف</span>
                </Tabs.Trigger>
              </Tabs.List>

              {/* TAB 1: BASIC & IDENTITY */}
              <Tabs.Content value="basic" className="space-y-5 focus:outline-none">
                <div className="space-y-2">
                  <label className="text-xs font-bold text-slate-800 flex items-center gap-1">
                    <span>الاسم الكامل</span>
                    <span className="text-red-500">*</span>
                  </label>
                  <Input
                    type="text"
                    value={patientName}
                    onChange={(e) => setPatientName(e.target.value)}
                    placeholder="مثال: سارة أحمد إبراهيم"
                    className="h-11 text-sm focus:border-emerald-600 focus:ring-emerald-500/20"
                    dir="rtl"
                    autoFocus
                  />
                </div>

                <div className="space-y-2">
                  <div className="flex items-center justify-between">
                    <label className="text-xs font-bold text-slate-800 flex items-center gap-1">
                      <span>رقم الهاتف / واتساب</span>
                      <span className="text-red-500">*</span>
                    </label>
                    {phone && (
                      <span
                        className={cn(
                          'text-[11px] font-medium flex items-center gap-1',
                          phoneValidation.isValid ? 'text-emerald-600' : 'text-amber-600'
                        )}
                      >
                        {phoneValidation.isValid ? (
                          <>
                            <CheckCircle2 className="w-3.5 h-3.5" />
                            <span>{phoneValidation.carrier}</span>
                          </>
                        ) : (
                          <span>11 رقماً مطلوباً</span>
                        )}
                      </span>
                    )}
                  </div>
                  <div className="relative">
                    <Input
                      type="tel"
                      value={phone}
                      onChange={(e) => setPhone(e.target.value)}
                      placeholder="01012345678"
                      dir="ltr"
                      className="h-11 text-right font-mono text-sm pl-10 focus:border-emerald-600 focus:ring-emerald-500/20"
                    />
                    <Phone className="w-4 h-4 text-slate-400 absolute left-3 top-3 pointer-events-none" />
                  </div>
                </div>

                {/* Age & DOB Dual Bidirectional Sync */}
                <div className="grid grid-cols-2 gap-4 pt-1">
                  <div className="space-y-2">
                    <label className="text-xs font-semibold text-slate-700">العمر (بالسنوات)</label>
                    <Input
                      type="number"
                      min={0}
                      max={120}
                      value={age}
                      onChange={(e) => handleAgeChange(e.target.value)}
                      placeholder="مثال: 28"
                      className="h-11 text-sm"
                      dir="ltr"
                    />
                  </div>

                  <div className="space-y-2">
                    <label className="text-xs font-semibold text-slate-700">تاريخ الميلاد (DOB)</label>
                    <Input
                      type="date"
                      value={dob}
                      onChange={(e) => handleDobChange(e.target.value)}
                      className="h-11 text-sm font-mono"
                      dir="ltr"
                    />
                  </div>
                </div>

                {/* Gender Pill Toggle (Female pre-selected) */}
                <div className="space-y-2 pt-1">
                  <label className="text-xs font-bold text-slate-800">الجنس</label>
                  <div className="grid grid-cols-2 gap-4">
                    <button
                      type="button"
                      onClick={() => setSex('Female')}
                      className={cn(
                        'flex items-center justify-center gap-2.5 h-12 rounded-xl border text-sm font-bold transition-all',
                        sex === 'Female'
                          ? 'bg-rose-50 border-rose-500 text-rose-800 shadow-sm ring-2 ring-rose-500/20'
                          : 'bg-white border-slate-200 text-slate-600 hover:bg-slate-50'
                      )}
                    >
                      <span className="text-base">👩</span>
                      <span>أنثى (Female)</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => setSex('Male')}
                      className={cn(
                        'flex items-center justify-center gap-2.5 h-12 rounded-xl border text-sm font-bold transition-all',
                        sex === 'Male'
                          ? 'bg-blue-50 border-blue-500 text-blue-800 shadow-sm ring-2 ring-blue-500/20'
                          : 'bg-white border-slate-200 text-slate-600 hover:bg-slate-50'
                      )}
                    >
                      <span className="text-base">👨</span>
                      <span>ذكر (Male)</span>
                    </button>
                  </div>
                </div>
              </Tabs.Content>

              {/* TAB 2: CONTACT & LOCATION */}
              <Tabs.Content value="address" className="space-y-5 focus:outline-none">
                <div className="space-y-2">
                  <div className="flex items-center justify-between">
                    <label className="text-xs font-semibold text-slate-800">البريد الإلكتروني</label>
                    <label className="text-[11px] text-slate-500 flex items-center gap-1.5 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={autoEmail}
                        onChange={(e) => setAutoEmail(e.target.checked)}
                        className="rounded border-slate-300 text-emerald-600 focus:ring-emerald-500"
                      />
                      <span>إنشاء بريد تلقائي بالهاتف</span>
                    </label>
                  </div>
                  <Input
                    type="email"
                    value={email}
                    onChange={(e) => {
                      setEmail(e.target.value);
                      if (e.target.value) setAutoEmail(false);
                    }}
                    placeholder={
                      autoEmail
                        ? 'سيتم توليده تلقائياً من رقم الهاتف (@portal.nutri-shift.com)'
                        : 'patient@example.com'
                    }
                    className="h-11 text-sm font-mono text-right"
                    dir="ltr"
                  />
                </div>

                <div className="grid grid-cols-2 gap-4">
                  <div className="space-y-2">
                    <label className="text-xs font-semibold text-slate-800">المحافظة</label>
                    <select
                      value={governorate}
                      onChange={(e) => setGovernorate(e.target.value)}
                      className="w-full h-11 px-3 rounded-xl border border-slate-300 bg-white text-sm text-slate-900 focus:outline-none focus:border-emerald-600 focus:ring-2 focus:ring-emerald-500/20 transition-all"
                    >
                      {EGYPTIAN_GOVERNORATES.map((gov) => (
                        <option key={gov} value={gov}>
                          {gov}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div className="space-y-2">
                    <label className="text-xs font-semibold text-slate-800">المدينة / المركز</label>
                    <Input
                      type="text"
                      value={city}
                      onChange={(e) => setCity(e.target.value)}
                      placeholder="مثال: مدينة نصر، المعادي..."
                      className="h-11 text-sm"
                      dir="rtl"
                    />
                  </div>
                </div>

                <div className="space-y-2">
                  <label className="text-xs font-semibold text-slate-800">العنوان بالتفصيل</label>
                  <Input
                    type="text"
                    value={address}
                    onChange={(e) => setAddress(e.target.value)}
                    placeholder="الشارع، رقم المبنى، علامة مميزة..."
                    className="h-11 text-sm"
                    dir="rtl"
                  />
                </div>
              </Tabs.Content>

              {/* TAB 3: INSURANCE & CLASSIFICATION */}
              <Tabs.Content value="insurance" className="space-y-5 focus:outline-none">
                <div className="grid grid-cols-2 gap-4">
                  <div className="space-y-2">
                    <label className="text-xs font-semibold text-slate-800 flex items-center gap-1">
                      <Building className="w-3.5 h-3.5 text-amber-600" />
                      <span>جهة / شركة التأمين</span>
                    </label>
                    <Input
                      type="text"
                      list="insurance-providers-list"
                      value={insuranceCompany}
                      onChange={(e) => setInsuranceCompany(e.target.value)}
                      placeholder="اختر أو اكتب اسم الشركة..."
                      className="h-11 text-sm"
                      dir="rtl"
                    />
                    <datalist id="insurance-providers-list">
                      {INSURANCE_PROVIDERS.map((provider) => (
                        <option key={provider} value={provider} />
                      ))}
                    </datalist>
                  </div>

                  <div className="space-y-2">
                    <label className="text-xs font-semibold text-slate-800">رقم الكارنيه / البوليصة</label>
                    <Input
                      type="text"
                      value={insurancePolicyNo}
                      onChange={(e) => setInsurancePolicyNo(e.target.value)}
                      placeholder="Policy / Card ID"
                      className="h-11 text-sm font-mono"
                      dir="ltr"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-3 gap-3">
                  <div className="space-y-2">
                    <label className="text-xs font-semibold text-slate-800">كود التأمين</label>
                    <Input
                      type="text"
                      value={insuranceCode}
                      onChange={(e) => setInsuranceCode(e.target.value)}
                      placeholder="Group Code"
                      className="h-11 text-sm font-mono"
                      dir="ltr"
                    />
                  </div>

                  <div className="space-y-2">
                    <label className="text-xs font-semibold text-slate-800">الفئة / الخطة</label>
                    <Input
                      type="text"
                      value={insurancePlan}
                      onChange={(e) => setInsurancePlan(e.target.value)}
                      placeholder="Gold / Class A"
                      className="h-11 text-sm"
                      dir="rtl"
                    />
                  </div>

                  <div className="space-y-2">
                    <label className="text-xs font-semibold text-slate-800">تاريخ انتهاء الكارنيه</label>
                    <Input
                      type="date"
                      value={insuranceExpiry}
                      onChange={(e) => setInsuranceExpiry(e.target.value)}
                      className="h-11 text-sm font-mono"
                      dir="ltr"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-4 pt-1">
                  <div className="space-y-2">
                    <label className="text-xs font-semibold text-slate-800">جهة العمل / الشركة</label>
                    <Input
                      type="text"
                      value={jobCompany}
                      onChange={(e) => setJobCompany(e.target.value)}
                      placeholder="اسم جهة العمل (اختياري)"
                      className="h-11 text-sm"
                      dir="rtl"
                    />
                  </div>

                  <div className="space-y-2">
                    <label className="text-xs font-semibold text-slate-800">طريقة المعرفة / التصنيف</label>
                    <select
                      value={referralSource}
                      onChange={(e) => setReferralSource(e.target.value)}
                      className="w-full h-11 px-3 rounded-xl border border-slate-300 bg-white text-sm text-slate-900 focus:outline-none focus:border-emerald-600 focus:ring-2 focus:ring-emerald-500/20 transition-all"
                    >
                      <option value="زيارة مباشرة (Walk-in)">زيارة مباشرة (Walk-in)</option>
                      <option value="فيسبوك / انستجرام">فيسبوك / انستجرام</option>
                      <option value="ترشيح طبيب">ترشيح طبيب</option>
                      <option value="مريض سابق / عائلة">مريض سابق / عائلة</option>
                      <option value="موقع العيادة الإلكتروني">موقع العيادة الإلكتروني</option>
                      <option value="أخرى">أخرى</option>
                    </select>
                  </div>
                </div>
              </Tabs.Content>
            </Tabs.Root>

            {/* Modal Actions Footer */}
            <div className="pt-5 mt-7 border-t border-slate-200/80 flex items-center justify-between gap-4">
              <div className="text-xs text-slate-400">
                {isTab1Valid ? (
                  <span className="text-emerald-700 font-semibold flex items-center gap-1.5">
                    <CheckCircle2 className="w-3.5 h-3.5" />
                    البيانات الأساسية جاهزة للتسجيل
                  </span>
                ) : (
                  <span>* البيانات الأساسية مطلوبة أولاً</span>
                )}
              </div>

              <div className="flex items-center gap-2">
                <Dialog.Close asChild>
                  <Button type="button" variant="outline" className="h-11 px-4 text-xs font-semibold">
                    إلغاء
                  </Button>
                </Dialog.Close>

                <Button
                  type="submit"
                  disabled={!isTab1Valid || isPending}
                  className={cn(
                    'h-11 px-7 text-xs font-bold gap-2 transition-all',
                    isTab1Valid
                      ? 'bg-emerald-600 hover:bg-emerald-700 text-white shadow-md shadow-emerald-600/20'
                      : 'bg-slate-200 text-slate-400 cursor-not-allowed'
                  )}
                >
                  {isPending ? (
                    <>
                      <Loader2 className="w-4 h-4 animate-spin" />
                      <span>جاري التسجيل...</span>
                    </>
                  ) : (
                    <>
                      <UserPlus className="w-4 h-4" />
                      <span>تسجيل المريض</span>
                    </>
                  )}
                </Button>
              </div>
            </div>
          </form>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
