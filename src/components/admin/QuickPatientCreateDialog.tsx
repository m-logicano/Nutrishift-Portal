'use client';

import React, { useState, useTransition, useEffect } from 'react';
import * as Dialog from '@radix-ui/react-dialog';
import {
  UserPlus,
  X,
  Loader2,
  User,
  MapPin,
  ShieldCheck,
  CheckCircle2,
  AlertCircle,
  Phone,
  Building,
  ChevronDown,
  Calendar,
  Sparkles,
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
  /** Initial mode: 'quick' (streamlined walk-in intake) or 'full' (comprehensive registration) */
  initialMode?: 'quick' | 'full';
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
      error: 'يجب إدخال رقم محمول مصري مكون من 11 رقماً (010, 011, 012, 015).',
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
  return age >= 0 ? age : null;
}

export function QuickPatientCreateDialog({
  open,
  onOpenChange,
  onCreated,
  prefillName = '',
  initialMode = 'quick',
}: Props) {
  const [isPending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);
  const [isFullMode, setIsFullMode] = useState<boolean>(initialMode === 'full');

  // Accordion Expand States
  const [isLocationOpen, setIsLocationOpen] = useState(initialMode === 'full');
  const [isInsuranceOpen, setIsInsuranceOpen] = useState(initialMode === 'full');

  // Section 1: Core Identity (Always Visible)
  const [patientName, setPatientName] = useState(prefillName);
  const [phone, setPhone] = useState('');
  const [sex, setSex] = useState<'Female' | 'Male'>('Female');
  const [age, setAge] = useState<number | ''>('');
  const [dob, setDob] = useState<string>('');

  // Section 2: Contact & Location (Accordion)
  const [email, setEmail] = useState('');
  const [autoEmail, setAutoEmail] = useState(true);
  const [governorate, setGovernorate] = useState('القاهرة');
  const [city, setCity] = useState('');
  const [address, setAddress] = useState('');

  // Section 3: Insurance & Classification (Accordion)
  const [insuranceCompany, setInsuranceCompany] = useState('');
  const [insurancePolicyNo, setInsurancePolicyNo] = useState('');
  const [insuranceCode, setInsuranceCode] = useState('');
  const [insurancePlan, setInsurancePlan] = useState('');
  const [insuranceExpiry, setInsuranceExpiry] = useState('');
  const [jobCompany, setJobCompany] = useState('');
  const [referralSource, setReferralSource] = useState('زيارة مباشرة (Walk-in)');

  // Reset or pre-fill on modal open
  useEffect(() => {
    if (open) {
      setPatientName(prefillName || '');
      setPhone('');
      setSex('Female');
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
      const isFull = initialMode === 'full';
      setIsFullMode(isFull);
      setIsLocationOpen(isFull);
      setIsInsuranceOpen(isFull);
    }
  }, [open, prefillName, initialMode]);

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
  const isCoreValid = patientName.trim().length >= 2 && phoneValidation.isValid;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    if (!patientName.trim()) {
      setError('يرجى إدخال اسم المريض بالكامل.');
      return;
    }

    if (!phoneValidation.isValid) {
      setError(phoneValidation.error || 'يرجى إدخال رقم هاتف محمول مصري صحيح.');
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
        {/* Soft Modern Backdrop */}
        <Dialog.Overlay className="fixed inset-0 bg-slate-950/45 backdrop-blur-md z-50 data-[state=open]:animate-in data-[state=closed]:animate-out data-[state=closed]:fade-out-0 data-[state=open]:fade-in-0 duration-200" />
        
        {/* Modal Window: Spacious max-w-2xl Container with 2-Column Balanced Grid */}
        <Dialog.Content
          className="fixed left-[50%] top-[50%] z-50 translate-x-[-50%] translate-y-[-50%] w-full max-w-2xl max-h-[92vh] flex flex-col bg-white rounded-2xl shadow-2xl border border-slate-200/90 overflow-hidden data-[state=open]:animate-in data-[state=closed]:animate-out data-[state=closed]:fade-out-0 data-[state=open]:fade-in-0 data-[state=closed]:zoom-out-95 data-[state=open]:zoom-in-95 duration-200"
          dir="rtl"
        >
          {/* Header */}
          <div className="px-6 py-4 border-b border-slate-100 flex items-center justify-between bg-white shrink-0">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-xl bg-emerald-50 text-emerald-600 border border-emerald-200/80 flex items-center justify-center shrink-0 shadow-2xs">
                {isFullMode ? <UserPlus className="w-5 h-5 text-emerald-600" /> : <Sparkles className="w-5 h-5 text-emerald-600" />}
              </div>
              <div>
                <div className="flex items-center gap-2">
                  <Dialog.Title className="text-base font-bold text-slate-900 leading-tight">
                    {isFullMode ? 'إضافة ملف مريض شامل' : 'تسجيل سريع لمريض جديد'}
                  </Dialog.Title>
                  <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-emerald-50 text-emerald-800 border border-emerald-200">
                    {isFullMode ? 'ملف متكامل' : 'تسجيل فوري'}
                  </span>
                </div>
                <Dialog.Description className="text-xs text-slate-500 mt-0.5">
                  {isFullMode
                    ? 'تسجيل شامل للمريض مع بيانات التواصل، التأمين الصحي، وجهة العمل في ERPNext'
                    : 'تسجيل فوري فائق السرعة بالبيانات الأساسية فقط وربطه مباشرة بـ ERPNext'}
                </Dialog.Description>
              </div>
            </div>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => {
                  const next = !isFullMode;
                  setIsFullMode(next);
                  setIsLocationOpen(next);
                  setIsInsuranceOpen(next);
                }}
                className="text-xs font-semibold px-2.5 py-1.5 rounded-lg border border-slate-200 text-slate-700 hover:text-emerald-700 hover:border-emerald-300 hover:bg-emerald-50/50 transition-all flex items-center gap-1.5"
                title={isFullMode ? 'التحويل للوضع السريع' : 'التحويل للتسجيل الكامل'}
              >
                {isFullMode ? (
                  <>
                    <Sparkles className="w-3.5 h-3.5 text-emerald-600" />
                    <span>الوضع السريع</span>
                  </>
                ) : (
                  <>
                    <UserPlus className="w-3.5 h-3.5 text-emerald-600" />
                    <span>التسجيل الشامل</span>
                  </>
                )}
              </button>
              <Dialog.Close asChild>
                <button
                  type="button"
                  className="text-slate-400 hover:text-slate-700 hover:bg-slate-100 transition-colors rounded-lg p-1.5"
                  aria-label="إغلاق"
                >
                  <X className="w-4 h-4" />
                </button>
              </Dialog.Close>
            </div>
          </div>

          {/* Form Content - Scrollable when needed, leaving header & footer docked */}
          <form onSubmit={handleSubmit} noValidate className="flex-1 overflow-y-auto p-6 space-y-4">
            
            {/* Error Banner */}
            {error && (
              <div className="p-3.5 rounded-xl bg-red-50 border border-red-200 text-xs text-red-800 flex items-center gap-2.5 animate-in fade-in-50 duration-150">
                <AlertCircle className="w-4 h-4 text-red-600 shrink-0" />
                <span className="font-medium">{error}</span>
              </div>
            )}

            {/* SECTION 1: ESSENTIAL IDENTITY (2-COLUMN GRID, ALWAYS VISIBLE) */}
            <div className="p-4 rounded-xl bg-slate-50/70 border border-slate-200/80 space-y-4">
              <div className="flex items-center justify-between border-b border-slate-200/60 pb-2">
                <span className="text-xs font-bold text-slate-800 flex items-center gap-1.5">
                  <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse" />
                  <span>البيانات الأساسية (مطلوبة للحجز الفوري)</span>
                </span>
                <span className="text-[11px] text-emerald-700 bg-emerald-100/70 border border-emerald-200/60 px-2 py-0.5 rounded-full font-semibold flex items-center gap-1">
                  <Sparkles className="w-3 h-3 text-emerald-600" />
                  <span>تسجيل سريع</span>
                </span>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {/* Column 1 - Field 1: Patient Full Name */}
                <div className="space-y-1.5">
                  <label className="text-xs font-bold text-slate-800 flex items-center gap-1">
                    <span>الاسم الكامل</span>
                    <span className="text-red-500">*</span>
                  </label>
                  <Input
                    type="text"
                    value={patientName}
                    onChange={(e) => setPatientName(e.target.value)}
                    placeholder="مثال: سارة أحمد إبراهيم"
                    className="h-10 text-sm rounded-xl bg-white border-slate-300 focus:border-emerald-600 focus:ring-emerald-500/20"
                    dir="rtl"
                    autoFocus
                  />
                </div>

                {/* Column 2 - Field 1: Egyptian Phone with live carrier pill */}
                <div className="space-y-1.5">
                  <div className="flex items-center justify-between">
                    <label className="text-xs font-bold text-slate-800 flex items-center gap-1">
                      <span>رقم الهاتف المحمول</span>
                      <span className="text-red-500">*</span>
                    </label>
                    {phone && (
                      <span
                        className={cn(
                          'text-[11px] font-semibold flex items-center gap-1 px-2 py-0.5 rounded-md border',
                          phoneValidation.isValid
                            ? 'text-emerald-700 bg-emerald-50 border-emerald-200/70'
                            : 'text-amber-700 bg-amber-50 border-amber-200/70'
                        )}
                      >
                        {phoneValidation.isValid ? (
                          <>
                            <CheckCircle2 className="w-3 h-3 text-emerald-600" />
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
                      className="h-10 text-right font-mono text-sm pl-9 rounded-xl bg-white border-slate-300 focus:border-emerald-600 focus:ring-emerald-500/20"
                    />
                    <Phone className="w-4 h-4 text-slate-400 absolute left-3 top-3 pointer-events-none" />
                  </div>
                </div>

                {/* Column 1 - Field 2: Gender Segmented Pill Control */}
                <div className="space-y-1.5">
                  <label className="text-xs font-bold text-slate-800">الجنس</label>
                  <div className="flex p-1 bg-slate-200/70 rounded-xl border border-slate-300/60 h-10 gap-1">
                    <button
                      type="button"
                      onClick={() => setSex('Female')}
                      className={cn(
                        'flex-1 flex items-center justify-center gap-1.5 rounded-lg text-xs font-bold transition-all',
                        sex === 'Female'
                          ? 'bg-white text-emerald-950 border border-emerald-500/30 shadow-2xs'
                          : 'text-slate-600 hover:text-slate-900'
                      )}
                    >
                      <User className="w-3.5 h-3.5 text-emerald-600" />
                      <span>أنثى</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => setSex('Male')}
                      className={cn(
                        'flex-1 flex items-center justify-center gap-1.5 rounded-lg text-xs font-bold transition-all',
                        sex === 'Male'
                          ? 'bg-white text-emerald-950 border border-emerald-500/30 shadow-2xs'
                          : 'text-slate-600 hover:text-slate-900'
                      )}
                    >
                      <User className="w-3.5 h-3.5 text-slate-600" />
                      <span>ذكر</span>
                    </button>
                  </div>
                </div>

                {/* Column 2 - Field 2: Age & DOB Dual Bidirectional Sync */}
                <div className="grid grid-cols-2 gap-2.5">
                  <div className="space-y-1.5">
                    <label className="text-xs font-semibold text-slate-700">العمر (سنوات)</label>
                    <Input
                      type="number"
                      min={0}
                      max={120}
                      value={age}
                      onChange={(e) => handleAgeChange(e.target.value)}
                      placeholder="28"
                      className="h-10 text-sm font-mono rounded-xl bg-white border-slate-300 focus:border-emerald-600"
                      dir="ltr"
                    />
                  </div>

                  <div className="space-y-1.5">
                    <label className="text-xs font-semibold text-slate-700 flex items-center gap-1">
                      <Calendar className="w-3 h-3 text-slate-400" />
                      <span>تاريخ الميلاد</span>
                    </label>
                    <Input
                      type="date"
                      value={dob}
                      onChange={(e) => handleDobChange(e.target.value)}
                      className="h-10 text-xs font-mono rounded-xl bg-white border-slate-300 focus:border-emerald-600"
                      dir="ltr"
                    />
                  </div>
                </div>
              </div>
            </div>

            {/* ACCORDION 1: CONTACT & LOCATION (COLLAPSIBLE) */}
            <div className="rounded-xl border border-slate-200/90 overflow-hidden bg-white shadow-2xs transition-all">
              <button
                type="button"
                onClick={() => setIsLocationOpen(!isLocationOpen)}
                className="w-full px-4 py-3 bg-slate-50/70 hover:bg-slate-100/70 flex items-center justify-between transition-colors text-right"
              >
                <span className="flex items-center gap-2 text-xs font-bold text-slate-800">
                  <MapPin className="w-4 h-4 text-blue-600 shrink-0" />
                  <span>بيانات العنوان والتواصل (اختياري)</span>
                  {(city || address) && (
                    <span className="w-1.5 h-1.5 rounded-full bg-blue-500" title="يحتوي على بيانات" />
                  )}
                </span>
                <ChevronDown
                  className={cn(
                    'w-4 h-4 text-slate-400 transform transition-transform duration-200',
                    isLocationOpen && 'rotate-180 text-blue-600'
                  )}
                />
              </button>

              {isLocationOpen && (
                <div className="p-4 border-t border-slate-100 bg-slate-50/30 grid grid-cols-1 md:grid-cols-2 gap-3.5 animate-in fade-in-50 duration-150">
                  <div className="space-y-1.5">
                    <label className="text-xs font-semibold text-slate-800">المحافظة</label>
                    <select
                      value={governorate}
                      onChange={(e) => setGovernorate(e.target.value)}
                      className="w-full h-10 px-3 rounded-xl border border-slate-300 bg-white text-xs font-medium text-slate-900 focus:outline-none focus:border-emerald-600 focus:ring-2 focus:ring-emerald-500/20 transition-all"
                    >
                      {EGYPTIAN_GOVERNORATES.map((gov) => (
                        <option key={gov} value={gov}>
                          {gov}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div className="space-y-1.5">
                    <label className="text-xs font-semibold text-slate-800">المدينة / الحي</label>
                    <Input
                      type="text"
                      value={city}
                      onChange={(e) => setCity(e.target.value)}
                      placeholder="مثال: مدينة نصر / التجمع الخامس"
                      className="h-10 text-xs rounded-xl bg-white border-slate-300"
                      dir="rtl"
                    />
                  </div>

                  <div className="md:col-span-2 space-y-1.5">
                    <label className="text-xs font-semibold text-slate-800">العنوان بالتفصيل</label>
                    <Input
                      type="text"
                      value={address}
                      onChange={(e) => setAddress(e.target.value)}
                      placeholder="الشارع، رقم المبنى، علامة مميزة..."
                      className="h-10 text-xs rounded-xl bg-white border-slate-300"
                      dir="rtl"
                    />
                  </div>

                  <div className="md:col-span-2 space-y-1.5 pt-1 border-t border-slate-200/60">
                    <div className="flex items-center justify-between">
                      <label className="text-xs font-semibold text-slate-800">البريد الإلكتروني</label>
                      <label className="text-[11px] text-slate-500 flex items-center gap-1.5 cursor-pointer">
                        <input
                          type="checkbox"
                          checked={autoEmail}
                          onChange={(e) => setAutoEmail(e.target.checked)}
                          className="rounded border-slate-300 text-emerald-600 focus:ring-emerald-500"
                        />
                        <span>توليد تلقائي بالهاتف</span>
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
                      className="h-10 text-xs font-mono text-right rounded-xl bg-white border-slate-300"
                      dir="ltr"
                    />
                  </div>
                </div>
              )}
            </div>

            {/* ACCORDION 2: INSURANCE & REFERRAL (COLLAPSIBLE) */}
            <div className="rounded-xl border border-slate-200/90 overflow-hidden bg-white shadow-2xs transition-all">
              <button
                type="button"
                onClick={() => setIsInsuranceOpen(!isInsuranceOpen)}
                className="w-full px-4 py-3 bg-slate-50/70 hover:bg-slate-100/70 flex items-center justify-between transition-colors text-right"
              >
                <span className="flex items-center gap-2 text-xs font-bold text-slate-800">
                  <ShieldCheck className="w-4 h-4 text-amber-600 shrink-0" />
                  <span>بيانات التأمين وجهة التحويل (اختياري)</span>
                  {(insuranceCompany || insurancePolicyNo) && (
                    <span className="w-1.5 h-1.5 rounded-full bg-amber-500" title="يحتوي على بيانات تأمين" />
                  )}
                </span>
                <ChevronDown
                  className={cn(
                    'w-4 h-4 text-slate-400 transform transition-transform duration-200',
                    isInsuranceOpen && 'rotate-180 text-amber-600'
                  )}
                />
              </button>

              {isInsuranceOpen && (
                <div className="p-4 border-t border-slate-100 bg-slate-50/30 grid grid-cols-1 md:grid-cols-2 gap-3.5 animate-in fade-in-50 duration-150">
                  <div className="space-y-1.5">
                    <label className="text-xs font-semibold text-slate-800 flex items-center gap-1">
                      <Building className="w-3.5 h-3.5 text-amber-600" />
                      <span>جهة / شركة التأمين</span>
                    </label>
                    <Input
                      type="text"
                      list="insurance-providers-list"
                      value={insuranceCompany}
                      onChange={(e) => setInsuranceCompany(e.target.value)}
                      placeholder="أكسا / بوبا / ميتلايف / نقابة..."
                      className="h-10 text-xs rounded-xl bg-white border-slate-300"
                      dir="rtl"
                    />
                    <datalist id="insurance-providers-list">
                      {INSURANCE_PROVIDERS.map((provider) => (
                        <option key={provider} value={provider} />
                      ))}
                    </datalist>
                  </div>

                  <div className="space-y-1.5">
                    <label className="text-xs font-semibold text-slate-800">رقم الكارنيه / البوليصة</label>
                    <Input
                      type="text"
                      value={insurancePolicyNo}
                      onChange={(e) => setInsurancePolicyNo(e.target.value)}
                      placeholder="Policy / Card ID"
                      className="h-10 text-xs font-mono rounded-xl bg-white border-slate-300"
                      dir="ltr"
                    />
                  </div>

                  <div className="grid grid-cols-2 gap-2">
                    <div className="space-y-1.5">
                      <label className="text-xs font-semibold text-slate-800">كود التأمين</label>
                      <Input
                        type="text"
                        value={insuranceCode}
                        onChange={(e) => setInsuranceCode(e.target.value)}
                        placeholder="Group Code"
                        className="h-10 text-xs font-mono rounded-xl bg-white border-slate-300"
                        dir="ltr"
                      />
                    </div>
                    <div className="space-y-1.5">
                      <label className="text-xs font-semibold text-slate-800">الفئة / الخطة</label>
                      <Input
                        type="text"
                        value={insurancePlan}
                        onChange={(e) => setInsurancePlan(e.target.value)}
                        placeholder="Class A"
                        className="h-10 text-xs rounded-xl bg-white border-slate-300"
                        dir="rtl"
                      />
                    </div>
                  </div>

                  <div className="space-y-1.5">
                    <label className="text-xs font-semibold text-slate-800">تاريخ انتهاء التأمين</label>
                    <Input
                      type="date"
                      value={insuranceExpiry}
                      onChange={(e) => setInsuranceExpiry(e.target.value)}
                      className="h-10 text-xs font-mono rounded-xl bg-white border-slate-300"
                      dir="ltr"
                    />
                  </div>

                  <div className="space-y-1.5">
                    <label className="text-xs font-semibold text-slate-800">جهة العمل / الشركة</label>
                    <Input
                      type="text"
                      value={jobCompany}
                      onChange={(e) => setJobCompany(e.target.value)}
                      placeholder="اسم جهة العمل (اختياري)"
                      className="h-10 text-xs rounded-xl bg-white border-slate-300"
                      dir="rtl"
                    />
                  </div>

                  <div className="space-y-1.5">
                    <label className="text-xs font-semibold text-slate-800">طريقة المعرفة / التحويل</label>
                    <select
                      value={referralSource}
                      onChange={(e) => setReferralSource(e.target.value)}
                      className="w-full h-10 px-3 rounded-xl border border-slate-300 bg-white text-xs font-medium text-slate-900 focus:outline-none focus:border-emerald-600 focus:ring-2 focus:ring-emerald-500/20 transition-all"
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
              )}
            </div>

            {/* DOCKED ACTIONS FOOTER */}
            <div className="pt-4 mt-6 border-t border-slate-100 flex items-center justify-between gap-3 shrink-0">
              <div className="text-xs">
                {isCoreValid ? (
                  <span className="text-emerald-700 font-semibold flex items-center gap-1.5">
                    <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
                    <span>البيانات الأساسية جاهزة للتسجيل الفوري</span>
                  </span>
                ) : (
                  <span className="text-[11px] text-slate-400 font-medium">
                    * الاسم الكامل ورقم الهاتف المحمول مطلوبان للحجز
                  </span>
                )}
              </div>

              <div className="flex items-center gap-2">
                <Dialog.Close asChild>
                  <Button
                    type="button"
                    variant="outline"
                    className="h-10 px-4 text-xs font-semibold rounded-xl border-slate-200 hover:bg-slate-100 transition-colors"
                  >
                    إلغاء
                  </Button>
                </Dialog.Close>

                <Button
                  type="submit"
                  disabled={!isCoreValid || isPending}
                  className={cn(
                    'h-10 px-6 text-xs font-bold gap-2 rounded-xl transition-all shadow-xs',
                    isCoreValid
                      ? 'bg-emerald-600 hover:bg-emerald-700 text-white shadow-emerald-600/20'
                      : 'bg-slate-100 text-slate-400 cursor-not-allowed border border-slate-200'
                  )}
                >
                  {isPending ? (
                    <>
                      <Loader2 className="w-4 h-4 animate-spin" />
                      <span>جاري تسجيل المريض...</span>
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
