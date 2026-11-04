'use client';

import React, { useState, useEffect, useTransition } from 'react';
import * as Dialog from '@radix-ui/react-dialog';
import PhoneInput from 'react-phone-input-2';
import 'react-phone-input-2/lib/style.css';
import {
  UserPlus,
  X,
  Loader2,
  MapPin,
  ShieldCheck,
  CheckCircle2,
  AlertCircle,
  Phone,
  Building,
  ChevronDown,
  Calendar,
  Sparkles,
  Globe,
  Briefcase,
  Layers,
  CreditCard,
} from 'lucide-react';
import { createWalkInPatientAction } from '@/actions/admin';
import type { SelectedPatient } from './PatientSearchCombobox';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { cn } from '@/lib/utils';
import {
  PHONE_MASKS,
  cleanPhoneNumber,
  validatePhoneNumber,
  getEgyptianCarrier,
} from '@/lib/phoneUtils';
import {
  getCountries,
  getStates,
  getCities,
  type LocationOption,
} from '@/lib/locations/location-helpers';
import {
  SYSTEM_INSURANCE_PAYORS,
  getPlansForPayor,
  type InsurancePlanDefinition,
} from '@/lib/insurance/system-insurances';

interface Props {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  /** Called with the newly created patient after successful registration */
  onCreated: (patient: SelectedPatient) => void;
  /** Pre-populate name from failed search query */
  prefillName?: string;
  /** Initial mode: 'quick' or 'full' */
  initialMode?: 'quick' | 'full';
}

/**
 * Validates and normalizes Egyptian mobile phone numbers.
 * Exported for existing callers and helper tests.
 */
export function validateEgyptianPhone(rawPhone: string): {
  isValid: boolean;
  normalized: string;
  carrier?: string;
  error?: string;
} {
  const res = validatePhoneNumber(rawPhone, '20', 'eg');
  const digits = (rawPhone || '').replace(/\D/g, '');
  let normalized = digits;
  if (digits.startsWith('20')) normalized = digits.slice(2);
  if (!normalized.startsWith('0') && normalized.length === 10) normalized = '0' + normalized;

  return {
    isValid: res.isValid,
    normalized,
    carrier: res.carrier || undefined,
    error: res.error,
  };
}

/**
 * Calculates approximate Date of Birth given an age in years.
 */
export function calculateDobFromAge(ageYears: number): string {
  if (typeof ageYears !== 'number' || isNaN(ageYears) || ageYears <= 0 || ageYears > 130) {
    return '';
  }
  const currentYear = new Date().getFullYear();
  const birthYear = currentYear - ageYears;
  return `${birthYear}-01-01`;
}

/**
 * Calculates age in full years from a date of birth string.
 */
export function calculateAgeFromDob(dobString: string): number | null {
  if (!dobString) return null;
  const birthDate = new Date(dobString);
  if (isNaN(birthDate.getTime())) return null;

  const today = new Date();
  let age = today.getFullYear() - birthDate.getFullYear();
  const m = today.getMonth() - birthDate.getMonth();
  if (m < 0 || (m === 0 && today.getDate() < birthDate.getDate())) {
    age--;
  }
  return age >= 0 && age <= 130 ? age : null;
}

export function QuickPatientCreateDialog({
  open,
  onOpenChange,
  onCreated,
  prefillName = '',
  initialMode = 'quick',
}: Props) {
  const [isPending, startTransition] = useTransition();

  // Mode and Accordion Visibility State
  const [isFullMode, setIsFullMode] = useState(initialMode === 'full');
  const [isLocationOpen, setIsLocationOpen] = useState(initialMode === 'full');
  const [isInsuranceOpen, setIsInsuranceOpen] = useState(initialMode === 'full');

  // Core Identity Fields
  const [patientName, setPatientName] = useState(prefillName);
  const [phoneCountry, setPhoneCountry] = useState('eg');
  const [phone, setPhone] = useState('');
  const [sex, setSex] = useState<'Female' | 'Male'>('Female');
  const [age, setAge] = useState<number | ''>('');
  const [dob, setDob] = useState('');

  // Contact & Location Fields
  const [email, setEmail] = useState('');
  const [autoEmail, setAutoEmail] = useState(true);
  const [countryCode, setCountryCode] = useState('EG');
  const [countryName, setCountryName] = useState('مصر');
  const [governorate, setGovernorate] = useState('القاهرة');
  const [stateCode, setStateCode] = useState('C');
  const [city, setCity] = useState('');
  const [address, setAddress] = useState('');

  // Insurance & Classification Fields
  const [insuranceCompany, setInsuranceCompany] = useState('');
  const [insurancePlan, setInsurancePlan] = useState('');
  const [insurancePolicyNo, setInsurancePolicyNo] = useState('');
  const [insuranceCode, setInsuranceCode] = useState('');
  const [insuranceExpiry, setInsuranceExpiry] = useState('');
  const [jobCompany, setJobCompany] = useState('');
  const [referralSource, setReferralSource] = useState('زيارة مباشرة (Walk-in)');

  const [error, setError] = useState<string | null>(null);

  // Dynamic Location Lists
  const [countriesList, setCountriesList] = useState<LocationOption[]>([]);
  const [statesList, setStatesList] = useState<LocationOption[]>([]);
  const [citiesList, setCitiesList] = useState<LocationOption[]>([]);

  // Dynamic Insurance Plans
  const [availablePlans, setAvailablePlans] = useState<InsurancePlanDefinition[]>([]);

  // Initialize Countries on mount
  useEffect(() => {
    const list = getCountries(false);
    setCountriesList(list);
  }, []);

  // Update States when Country changes
  useEffect(() => {
    if (countryCode) {
      const states = getStates(countryCode, false);
      setStatesList(states);
      // Auto-select Cairo for Egypt if none selected
      if (countryCode.toUpperCase() === 'EG') {
        const cairoState = states.find((s) => s.label.includes('القاهرة')) || states[0];
        if (cairoState && !governorate) {
          setStateCode(cairoState.value);
          setGovernorate(cairoState.label);
        }
      }
    } else {
      setStatesList([]);
    }
  }, [countryCode]);

  // Update Cities when State changes
  useEffect(() => {
    if (countryCode && stateCode) {
      const cities = getCities(countryCode, stateCode, false);
      setCitiesList(cities);
    } else {
      setCitiesList([]);
    }
  }, [countryCode, stateCode]);

  // Update Insurance Plans when Insurance Company changes
  useEffect(() => {
    if (insuranceCompany) {
      const plans = getPlansForPayor(insuranceCompany);
      setAvailablePlans(plans);
    } else {
      setAvailablePlans([]);
      setInsurancePlan('');
    }
  }, [insuranceCompany]);

  // Reset form and detect GeoIP on open
  useEffect(() => {
    if (open) {
      setPatientName(prefillName || '');
      setPhone('');
      setSex('Female');
      setAge('');
      setDob('');
      setEmail('');
      setAutoEmail(true);
      setAddress('');
      setInsuranceCompany('');
      setInsurancePlan('');
      setInsurancePolicyNo('');
      setInsuranceCode('');
      setInsuranceExpiry('');
      setJobCompany('');
      setReferralSource('زيارة مباشرة (Walk-in)');
      setError(null);

      const isFull = initialMode === 'full';
      setIsFullMode(isFull);
      setIsLocationOpen(isFull);
      setIsInsuranceOpen(isFull);

      // GeoIP Detection
      fetch('/api/geo-info')
        .then((res) => res.json())
        .then((data) => {
          if (data && data.country) {
            const detectedCode = data.country.toUpperCase();
            setCountryCode(detectedCode);
            setPhoneCountry(detectedCode.toLowerCase());
            const countryObj = getCountries(false).find((c) => c.value === detectedCode);
            if (countryObj) {
              setCountryName(countryObj.label);
            }
          }
        })
        .catch(() => {
          // Default Egypt fallback
          setCountryCode('EG');
          setPhoneCountry('eg');
          setCountryName('مصر');
        });
    }
  }, [open, prefillName, initialMode]);

  // Bidirectional Age & DOB sync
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

  const handleDobChange = (val: string) => {
    setDob(val);
    const calculatedAge = calculateAgeFromDob(val);
    if (calculatedAge !== null) {
      setAge(calculatedAge);
    }
  };

  // Synchronize Phone Country with Location Country
  const handleCountrySelectChange = (newCountryCode: string) => {
    setCountryCode(newCountryCode);
    const found = countriesList.find((c) => c.value === newCountryCode);
    if (found) {
      setCountryName(found.label);
    }
    setStateCode('');
    setGovernorate('');
    setCity('');
    setPhoneCountry(newCountryCode.toLowerCase());
  };

  // Live Phone Validation State
  const phoneValidation = validatePhoneNumber(phone, undefined, phoneCountry);
  const egyptianCarrier = phoneCountry === 'eg' ? getEgyptianCarrier(phone) : null;
  const isCoreValid = patientName.trim().length >= 2 && phoneValidation.isValid;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    if (!patientName.trim()) {
      setError('يرجى إدخال اسم المريض بالكامل.');
      return;
    }

    if (!phoneValidation.isValid) {
      setError(phoneValidation.error || 'يرجى إدخال رقم هاتف صحيح.');
      return;
    }

    startTransition(async () => {
      const res = await createWalkInPatientAction({
        patientName: patientName.trim(),
        phone: phoneValidation.formatted,
        phoneCountry,
        country: countryName || 'Egypt',
        countryCode,
        governorate: governorate || undefined,
        city: city.trim() || undefined,
        address: address.trim() || undefined,
        sex,
        age: typeof age === 'number' ? age : undefined,
        dob: dob || undefined,
        email: autoEmail && !email.trim() ? undefined : email.trim() || undefined,
        insuranceCompany: insuranceCompany.trim() || undefined,
        insurancePlan: insurancePlan.trim() || undefined,
        insurancePolicyNo: insurancePolicyNo.trim() || undefined,
        insuranceCode: insuranceCode.trim() || undefined,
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
        <Dialog.Overlay className="fixed inset-0 bg-slate-950/50 backdrop-blur-md z-50 data-[state=open]:animate-in data-[state=closed]:animate-out data-[state=closed]:fade-out-0 data-[state=open]:fade-in-0 duration-200" />

        {/* Modal Window: Spacious max-w-3xl Container with Generous Layout */}
        <Dialog.Content
          className="fixed left-[50%] top-[50%] z-50 translate-x-[-50%] translate-y-[-50%] w-full max-w-3xl max-h-[92vh] flex flex-col bg-white rounded-3xl shadow-2xl border border-slate-200/90 overflow-hidden data-[state=open]:animate-in data-[state=closed]:animate-out data-[state=closed]:fade-out-0 data-[state=open]:fade-in-0 data-[state=closed]:zoom-out-95 data-[state=open]:zoom-in-95 duration-200"
          dir="rtl"
        >
          {/* Header */}
          <div className="px-7 py-5 border-b border-slate-100 flex items-center justify-between bg-white shrink-0">
            <div className="flex items-center gap-3.5">
              <div className="w-12 h-12 rounded-2xl bg-gradient-to-br from-emerald-500/15 to-emerald-500/5 text-emerald-700 border border-emerald-200/80 flex items-center justify-center shrink-0 shadow-xs">
                {isFullMode ? <UserPlus className="w-6 h-6 text-emerald-600" /> : <Sparkles className="w-6 h-6 text-emerald-600" />}
              </div>
              <div>
                <div className="flex items-center gap-2.5">
                  <Dialog.Title className="text-lg font-black text-slate-900 leading-tight tracking-tight">
                    {isFullMode ? 'إضافة ملف مريض شامل' : 'تسجيل سريع لمريض جديد'}
                  </Dialog.Title>
                  <span className="text-[11px] font-bold px-2.5 py-0.5 rounded-full bg-emerald-50 text-emerald-800 border border-emerald-200 shadow-2xs">
                    {isFullMode ? 'ملف متكامل' : 'تسجيل فوري'}
                  </span>
                </div>
                <Dialog.Description className="text-xs text-slate-500 mt-1 font-medium">
                  {isFullMode
                    ? 'تسجيل شامل للمريض مع بيانات التواصل، العنوان السكني، والتأمين الصحي في ERPNext'
                    : 'تسجيل فوري بالبيانات الأساسية فقط وربطه مباشرة بـ ERPNext'}
                </Dialog.Description>
              </div>
            </div>

            <div className="flex items-center gap-2.5">
              <button
                type="button"
                onClick={() => {
                  const next = !isFullMode;
                  setIsFullMode(next);
                  setIsLocationOpen(next);
                  setIsInsuranceOpen(next);
                }}
                className="text-xs font-bold px-3 py-2 rounded-xl border border-slate-200 text-slate-700 hover:text-emerald-700 hover:border-emerald-300 hover:bg-emerald-50/50 transition-all flex items-center gap-2 cursor-pointer shadow-2xs"
                title={isFullMode ? 'التحويل للوضع السريع' : 'التحويل للتسجيل الشامل'}
              >
                {isFullMode ? (
                  <>
                    <Sparkles className="w-4 h-4 text-emerald-600" />
                    <span>الوضع السريع</span>
                  </>
                ) : (
                  <>
                    <UserPlus className="w-4 h-4 text-emerald-600" />
                    <span>التسجيل الشامل</span>
                  </>
                )}
              </button>
              <Dialog.Close asChild>
                <button
                  type="button"
                  className="w-9 h-9 rounded-xl flex items-center justify-center text-slate-400 hover:text-slate-600 hover:bg-slate-100 transition-colors"
                  aria-label="إغلاق"
                >
                  <X className="w-5 h-5" />
                </button>
              </Dialog.Close>
            </div>
          </div>

          {/* Form Content Scrollable Area */}
          <form id="quick-patient-form" onSubmit={handleSubmit} className="flex-1 overflow-y-auto px-7 py-6 space-y-6">
            {error && (
              <div className="p-4 rounded-2xl bg-rose-50 border border-rose-200 text-rose-900 text-xs font-bold flex items-center gap-3 animate-in fade-in duration-150 shadow-xs">
                <AlertCircle className="w-5 h-5 shrink-0 text-rose-600" />
                <span>{error}</span>
              </div>
            )}

            {/* SECTION 1: Core Patient Identity Card (Emerald Theme) */}
            <div className="rounded-2xl border-2 border-emerald-500/20 bg-gradient-to-b from-emerald-50/30 via-white to-white p-5 shadow-xs space-y-4.5">
              {/* Section Header */}
              <div className="flex items-center justify-between pb-2 border-b border-emerald-100/70">
                <div className="flex items-center gap-2.5">
                  <div className="w-6 h-6 rounded-full bg-emerald-600 text-white text-xs font-black flex items-center justify-center shrink-0 shadow-2xs">
                    1
                  </div>
                  <div>
                    <h3 className="text-sm font-black text-slate-900">البيانات الأساسية للمريض</h3>
                    <p className="text-[11px] text-slate-500 font-medium">البيانات الإلزامية لإنشاء الملف الطبي وربطه بـ ERPNext</p>
                  </div>
                </div>
                <span className="text-[10px] font-black tracking-wide text-emerald-800 bg-emerald-100/80 px-2.5 py-0.5 rounded-full border border-emerald-300">
                  إلزامي
                </span>
              </div>

              {/* 2-Column Balanced Grid */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-5 pt-1">
                {/* Column 1 - Left: Patient Full Name */}
                <div className="space-y-1.5">
                  <label htmlFor="patient-name-input" className="block text-xs font-black text-slate-800">
                    الاسم بالكامل <span className="text-rose-500">*</span>
                  </label>
                  <Input
                    id="patient-name-input"
                    type="text"
                    required
                    autoFocus
                    placeholder="مثال: سارة محمد أحمد"
                    value={patientName}
                    onChange={(e) => setPatientName(e.target.value)}
                    className="h-11 text-sm font-semibold bg-white border-slate-300 focus:border-emerald-600 focus:ring-2 focus:ring-emerald-500/20 rounded-xl shadow-2xs"
                  />
                  <p className="text-[11px] text-slate-400 font-medium">الاسم الثلاثي أو الرباعي كما في بطاقة الهوية أو الجواز</p>
                </div>

                {/* Column 2 - Right: International Phone with Flag Selector */}
                <div className="space-y-1.5">
                  <div className="flex items-center justify-between">
                    <label htmlFor="patient-phone-input" className="block text-xs font-black text-slate-800">
                      رقم الهاتف / الواتساب <span className="text-rose-500">*</span>
                    </label>
                    {egyptianCarrier && (
                      <span className="text-[11px] font-bold text-emerald-800 bg-emerald-100/80 border border-emerald-300 px-2.5 py-0.5 rounded-full flex items-center gap-1.5 shadow-2xs">
                        <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" />
                        <span>{egyptianCarrier}</span>
                      </span>
                    )}
                  </div>
                  <div dir="ltr" className="relative">
                    <PhoneInput
                      country={phoneCountry}
                      value={phone}
                      masks={PHONE_MASKS}
                      countryCodeEditable={false}
                      enableSearch
                      searchPlaceholder="Search country / ابحث عن الدولة..."
                      searchNotFound="No country found / لم يتم العثور"
                      onChange={(value, countryData: any) => {
                        const dial = countryData?.dialCode || '';
                        const iso2 = (countryData?.countryCode || phoneCountry).toLowerCase();
                        setPhoneCountry(iso2);
                        setCountryCode(iso2.toUpperCase());
                        const cleaned = cleanPhoneNumber(value, dial, iso2);
                        setPhone(cleaned);
                      }}
                      containerClass="w-full"
                      inputClass="!w-full !px-4 !py-3 !pl-14 !h-11 !rounded-xl !border-slate-300 focus:!border-emerald-600 !outline-none !text-left !text-sm !font-mono !bg-white shadow-2xs"
                      buttonClass="!rounded-l-xl !border-slate-300 !bg-slate-100/80 !border-r-0 !pl-2.5"
                      dropdownClass="!text-left !rounded-2xl !shadow-2xl !border-slate-200 !py-2"
                    />
                  </div>
                  <p className="text-[11px] text-slate-400 font-medium">
                    {phoneCountry === 'eg'
                      ? 'رقم محمول مصري مكون من 11 رقماً (010, 011, 012, 015)'
                      : 'رقم هاتف دولي صالح متوافق مع كود الدولة المحدد'}
                  </p>
                </div>

                {/* Column 1 - Row 2: Gender Segmented Pills */}
                <div className="space-y-1.5">
                  <label className="block text-xs font-black text-slate-800">
                    النوع / الجنس <span className="text-rose-500">*</span>
                  </label>
                  <div className="grid grid-cols-2 gap-3 h-11">
                    <button
                      type="button"
                      onClick={() => setSex('Female')}
                      className={cn(
                        'flex items-center justify-center gap-2.5 rounded-xl text-xs font-black border transition-all cursor-pointer shadow-2xs',
                        sex === 'Female'
                          ? 'bg-rose-50 text-rose-900 border-rose-300 ring-2 ring-rose-500/20'
                          : 'bg-white text-slate-600 border-slate-300 hover:bg-slate-50'
                      )}
                    >
                      <span className="w-2.5 h-2.5 rounded-full bg-rose-500" />
                      <span>أنثى (Female)</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => setSex('Male')}
                      className={cn(
                        'flex items-center justify-center gap-2.5 rounded-xl text-xs font-black border transition-all cursor-pointer shadow-2xs',
                        sex === 'Male'
                          ? 'bg-blue-50 text-blue-900 border-blue-300 ring-2 ring-blue-500/20'
                          : 'bg-white text-slate-600 border-slate-300 hover:bg-slate-50'
                      )}
                    >
                      <span className="w-2.5 h-2.5 rounded-full bg-blue-500" />
                      <span>ذكر (Male)</span>
                    </button>
                  </div>
                </div>

                {/* Column 2 - Row 2: Age & DOB Bidirectional Sync */}
                <div className="space-y-1.5">
                  <label className="block text-xs font-black text-slate-800">
                    العمر وتاريخ الميلاد (تزامن تلقائي)
                  </label>
                  <div className="grid grid-cols-5 gap-3 h-11">
                    <div className="col-span-2 relative">
                      <Input
                        type="number"
                        min="0"
                        max="130"
                        placeholder="العمر"
                        value={age}
                        onChange={(e) => handleAgeChange(e.target.value)}
                        className="h-11 text-sm text-center font-bold bg-white border-slate-300 focus:border-emerald-600 rounded-xl shadow-2xs"
                      />
                      <span className="absolute left-3 top-1/2 -translate-y-1/2 text-xs text-slate-400 font-bold pointer-events-none">
                        سنة
                      </span>
                    </div>
                    <div className="col-span-3">
                      <Input
                        type="date"
                        value={dob}
                        onChange={(e) => handleDobChange(e.target.value)}
                        className="h-11 text-xs font-semibold bg-white border-slate-300 focus:border-emerald-600 rounded-xl shadow-2xs"
                      />
                    </div>
                  </div>
                </div>
              </div>
            </div>

            {/* SECTION 2: Prominent Amber Accordion Card (Location & Residency) */}
            <div className="rounded-2xl border-2 border-amber-500/25 bg-white shadow-xs overflow-hidden transition-all duration-200">
              <button
                type="button"
                onClick={() => setIsLocationOpen(!isLocationOpen)}
                className="w-full px-5 py-4 flex items-center justify-between bg-gradient-to-r from-amber-50/90 via-amber-50/40 to-white hover:from-amber-100/70 transition-colors text-right cursor-pointer"
              >
                <div className="flex items-center gap-3">
                  <div className="w-9 h-9 rounded-xl bg-amber-100 text-amber-800 border border-amber-300 flex items-center justify-center shrink-0 shadow-2xs">
                    <MapPin className="w-5 h-5 text-amber-700" />
                  </div>
                  <div>
                    <div className="flex items-center gap-2">
                      <span className="w-5 h-5 rounded-full bg-amber-600 text-white text-[11px] font-black flex items-center justify-center">
                        2
                      </span>
                      <h4 className="text-sm font-black text-slate-900">بيانات العنوان والإقامة (اختياري)</h4>
                    </div>
                    <p className="text-[11px] text-slate-500 font-medium mt-0.5">الدولة، المحافظة، المدينة، والشارع لربطها بـ Address في ERPNext</p>
                  </div>
                </div>

                <div className="flex items-center gap-3">
                  <span className="text-xs font-bold text-amber-900 bg-amber-100/80 border border-amber-300 px-3 py-1 rounded-lg shadow-2xs">
                    {countryName} {governorate ? `• ${governorate}` : ''}
                  </span>
                  <div className="w-7 h-7 rounded-full bg-white shadow-2xs border border-amber-200 flex items-center justify-center text-amber-700">
                    <ChevronDown className={cn('w-4 h-4 transition-transform duration-200', isLocationOpen && 'rotate-180')} />
                  </div>
                </div>
              </button>

              {isLocationOpen && (
                <div className="bg-slate-50/70 p-5 border-t border-amber-200/80 space-y-4 animate-in slide-in-from-top-2 duration-150">
                  {/* Row 1: Full-width Country Select */}
                  <div className="space-y-1.5">
                    <label className="block text-xs font-black text-slate-800 flex items-center gap-1.5">
                      <Globe className="w-3.5 h-3.5 text-emerald-600" />
                      <span>الدولة</span>
                    </label>
                    <select
                      value={countryCode}
                      onChange={(e) => handleCountrySelectChange(e.target.value)}
                      className="w-full h-11 px-3.5 rounded-xl border border-slate-300 bg-white text-xs font-bold text-slate-800 focus:border-emerald-600 focus:ring-2 focus:ring-emerald-500/20 focus:outline-none shadow-2xs"
                    >
                      {countriesList.map((c) => (
                        <option key={c.value} value={c.value}>
                          {c.label} ({c.value})
                        </option>
                      ))}
                    </select>
                  </div>

                  {/* Row 2: 2-Column Governorate and City */}
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    {/* Governorate / State */}
                    <div className="space-y-1.5">
                      <label className="block text-xs font-black text-slate-800 flex items-center gap-1.5">
                        <MapPin className="w-3.5 h-3.5 text-amber-600" />
                        <span>المحافظة / الإمارة</span>
                      </label>
                      {statesList.length > 0 ? (
                        <select
                          value={stateCode}
                          onChange={(e) => {
                            const sc = e.target.value;
                            setStateCode(sc);
                            const found = statesList.find((s) => s.value === sc);
                            setGovernorate(found?.label || '');
                            setCity('');
                          }}
                          className="w-full h-11 px-3.5 rounded-xl border border-slate-300 bg-white text-xs font-bold text-slate-800 focus:border-amber-600 focus:ring-2 focus:ring-amber-500/20 focus:outline-none shadow-2xs"
                        >
                          <option value="">اختر المحافظة...</option>
                          {statesList.map((s) => (
                            <option key={s.value} value={s.value}>
                              {s.label}
                            </option>
                          ))}
                        </select>
                      ) : (
                        <Input
                          placeholder="المحافظة"
                          value={governorate}
                          onChange={(e) => setGovernorate(e.target.value)}
                          className="h-11 text-xs font-medium bg-white border-slate-300 rounded-xl shadow-2xs"
                        />
                      )}
                    </div>

                    {/* City / District */}
                    <div className="space-y-1.5">
                      <label className="block text-xs font-black text-slate-800">
                        المدينة / الحي
                      </label>
                      {citiesList.length > 0 ? (
                        <select
                          value={city}
                          onChange={(e) => setCity(e.target.value)}
                          className="w-full h-11 px-3.5 rounded-xl border border-slate-300 bg-white text-xs font-bold text-slate-800 focus:border-amber-600 focus:ring-2 focus:ring-amber-500/20 focus:outline-none shadow-2xs"
                        >
                          <option value="">اختر المدينة أو الحي...</option>
                          {citiesList.map((c) => (
                            <option key={c.value} value={c.value}>
                              {c.label}
                            </option>
                          ))}
                        </select>
                      ) : (
                        <Input
                          placeholder="اسم المدينة أو الحي"
                          value={city}
                          onChange={(e) => setCity(e.target.value)}
                          className="h-11 text-xs font-medium bg-white border-slate-300 rounded-xl shadow-2xs"
                        />
                      )}
                    </div>
                  </div>

                  {/* Row 3: Detailed Street Address */}
                  <div className="space-y-1.5">
                    <label className="block text-xs font-black text-slate-800">العنوان التفصيلي</label>
                    <Input
                      placeholder="اسم الشارع، رقم العمارة، الشقة، علامة مميزة"
                      value={address}
                      onChange={(e) => setAddress(e.target.value)}
                      className="h-11 text-xs font-medium bg-white border-slate-300 rounded-xl shadow-2xs"
                    />
                  </div>

                  {/* Row 4: Email & Auto-generate Toggle */}
                  <div className="space-y-2 pt-2 border-t border-amber-200/50">
                    <div className="flex items-center justify-between">
                      <label className="block text-xs font-black text-slate-800">البريد الإلكتروني</label>
                      <label className="flex items-center gap-2 text-xs font-bold text-slate-600 cursor-pointer">
                        <input
                          type="checkbox"
                          checked={autoEmail}
                          onChange={(e) => setAutoEmail(e.target.checked)}
                          className="rounded border-slate-300 text-emerald-600 focus:ring-emerald-500 w-4 h-4 cursor-pointer"
                        />
                        <span>إنشاء بريد تلقائي إذا لم يتوفر</span>
                      </label>
                    </div>
                    <Input
                      type="email"
                      placeholder={autoEmail ? 'سيتم إنشاء بريد تلقائي للمريض تلقائياً' : 'name@example.com'}
                      value={email}
                      disabled={autoEmail}
                      onChange={(e) => setEmail(e.target.value)}
                      className={cn(
                        'h-11 text-xs font-medium rounded-xl shadow-2xs',
                        autoEmail ? 'bg-slate-100 text-slate-400 border-dashed border-slate-300' : 'bg-white border-slate-300'
                      )}
                    />
                  </div>
                </div>
              )}
            </div>

            {/* SECTION 3: Prominent Indigo Accordion Card (Healthcare Insurance) */}
            <div className="rounded-2xl border-2 border-indigo-500/25 bg-white shadow-xs overflow-hidden transition-all duration-200">
              <button
                type="button"
                onClick={() => setIsInsuranceOpen(!isInsuranceOpen)}
                className="w-full px-5 py-4 flex items-center justify-between bg-gradient-to-r from-indigo-50/90 via-indigo-50/40 to-white hover:from-indigo-100/70 transition-colors text-right cursor-pointer"
              >
                <div className="flex items-center gap-3">
                  <div className="w-9 h-9 rounded-xl bg-indigo-100 text-indigo-800 border border-indigo-300 flex items-center justify-center shrink-0 shadow-2xs">
                    <ShieldCheck className="w-5 h-5 text-indigo-700" />
                  </div>
                  <div>
                    <div className="flex items-center gap-2">
                      <span className="w-5 h-5 rounded-full bg-indigo-600 text-white text-[11px] font-black flex items-center justify-center">
                        3
                      </span>
                      <h4 className="text-sm font-black text-slate-900">التأمين الصحي وجهة العمل (اختياري)</h4>
                    </div>
                    <p className="text-[11px] text-slate-500 font-medium mt-0.5">شركات التأمين الصحي، الفئات والخطط المعتمدة، ورقم الكارنيه</p>
                  </div>
                </div>

                <div className="flex items-center gap-3">
                  <span className="text-xs font-bold text-indigo-900 bg-indigo-100/80 border border-indigo-300 px-3 py-1 rounded-lg shadow-2xs">
                    {insuranceCompany ? `${insuranceCompany}` : 'نقد / بدون تأمين'}
                  </span>
                  <div className="w-7 h-7 rounded-full bg-white shadow-2xs border border-indigo-200 flex items-center justify-center text-indigo-700">
                    <ChevronDown className={cn('w-4 h-4 transition-transform duration-200', isInsuranceOpen && 'rotate-180')} />
                  </div>
                </div>
              </button>

              {isInsuranceOpen && (
                <div className="bg-slate-50/70 p-5 border-t border-indigo-200/80 space-y-4 animate-in slide-in-from-top-2 duration-150">
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    {/* Insurance Company Dropdown */}
                    <div className="space-y-1.5">
                      <label className="block text-xs font-black text-slate-800 flex items-center gap-1.5">
                        <Building className="w-3.5 h-3.5 text-indigo-600" />
                        <span>جهة / شركة التأمين</span>
                      </label>
                      <select
                        value={insuranceCompany}
                        onChange={(e) => setInsuranceCompany(e.target.value)}
                        className="w-full h-11 px-3.5 rounded-xl border border-slate-300 bg-white text-xs font-bold text-slate-800 focus:border-indigo-600 focus:ring-2 focus:ring-indigo-500/20 focus:outline-none shadow-2xs"
                      >
                        <option value="">بدون تأمين (كشف نقدي)</option>
                        {SYSTEM_INSURANCE_PAYORS.map((p) => (
                          <option key={p.id} value={p.name}>
                            {p.name}
                          </option>
                        ))}
                      </select>
                    </div>

                    {/* Insurance Plan / Class Dropdown */}
                    <div className="space-y-1.5">
                      <label className="block text-xs font-black text-slate-800 flex items-center gap-1.5">
                        <Layers className="w-3.5 h-3.5 text-indigo-600" />
                        <span>الفئة / الخطة التأمينية</span>
                      </label>
                      <select
                        value={insurancePlan}
                        disabled={!insuranceCompany || availablePlans.length === 0}
                        onChange={(e) => setInsurancePlan(e.target.value)}
                        className={cn(
                          'w-full h-11 px-3.5 rounded-xl border border-slate-300 bg-white text-xs font-bold text-slate-800 focus:border-indigo-600 focus:ring-2 focus:ring-indigo-500/20 focus:outline-none shadow-2xs',
                          (!insuranceCompany || availablePlans.length === 0) && 'bg-slate-100 text-slate-400 cursor-not-allowed'
                        )}
                      >
                        <option value="">
                          {insuranceCompany ? 'اختر الفئة أو الخطة المعتمدة...' : 'اختر جهة التأمين أولاً'}
                        </option>
                        {availablePlans.map((pl) => (
                          <option key={pl.id} value={pl.name}>
                            {pl.name}
                          </option>
                        ))}
                      </select>
                    </div>

                    {/* Card / Policy Number */}
                    <div className="space-y-1.5">
                      <label className="block text-xs font-black text-slate-800 flex items-center gap-1.5">
                        <CreditCard className="w-3.5 h-3.5 text-indigo-600" />
                        <span>رقم الكارنيه / الوثيقة</span>
                      </label>
                      <Input
                        placeholder="مثال: AXA-99201"
                        value={insurancePolicyNo}
                        onChange={(e) => setInsurancePolicyNo(e.target.value)}
                        className="h-11 text-xs font-mono font-bold bg-white border-slate-300 rounded-xl shadow-2xs"
                      />
                    </div>

                    {/* Policy Expiry Date */}
                    <div className="space-y-1.5">
                      <label className="block text-xs font-black text-slate-800 flex items-center gap-1.5">
                        <Calendar className="w-3.5 h-3.5 text-indigo-600" />
                        <span>تاريخ انتهاء الوثيقة</span>
                      </label>
                      <Input
                        type="date"
                        value={insuranceExpiry}
                        onChange={(e) => setInsuranceExpiry(e.target.value)}
                        className="h-11 text-xs font-semibold bg-white border-slate-300 rounded-xl shadow-2xs"
                      />
                    </div>

                    {/* Job Company */}
                    <div className="space-y-1.5">
                      <label className="block text-xs font-black text-slate-800 flex items-center gap-1.5">
                        <Briefcase className="w-3.5 h-3.5 text-indigo-600" />
                        <span>جهة العمل / الشركة التابع لها</span>
                      </label>
                      <Input
                        placeholder="مثال: شركة الاتصالات أو البنك الأهلي"
                        value={jobCompany}
                        onChange={(e) => setJobCompany(e.target.value)}
                        className="h-11 text-xs font-medium bg-white border-slate-300 rounded-xl shadow-2xs"
                      />
                    </div>

                    {/* Referral Source */}
                    <div className="space-y-1.5">
                      <label className="block text-xs font-black text-slate-800">
                        مصدر الإحالة / التعرف على العيادة
                      </label>
                      <select
                        value={referralSource}
                        onChange={(e) => setReferralSource(e.target.value)}
                        className="w-full h-11 px-3.5 rounded-xl border border-slate-300 bg-white text-xs font-bold text-slate-800 focus:border-indigo-600 focus:ring-2 focus:ring-indigo-500/20 focus:outline-none shadow-2xs"
                      >
                        <option value="زيارة مباشرة (Walk-in)">زيارة مباشرة (Walk-in)</option>
                        <option value="ترشيح من مريض سابق">ترشيح من مريض سابق</option>
                        <option value="إعلان فيسبوك / انستجرام">إعلان فيسبوك / انستجرام</option>
                        <option value="تحويل طبيب آخر">تحويل طبيب آخر</option>
                        <option value="تأمين صحي / تعاقد شركة">تأمين صحي / تعاقد شركة</option>
                        <option value="جوجل ماب / الموقع">جوجل ماب / الموقع</option>
                      </select>
                    </div>
                  </div>
                </div>
              )}
            </div>
          </form>

          {/* Sticky High-Contrast Footer */}
          <div className="px-7 py-4.5 bg-slate-50 border-t border-slate-200/90 flex items-center justify-between shrink-0">
            <div className="flex items-center gap-3">
              {isCoreValid ? (
                <div className="flex items-center gap-2 text-xs font-black text-emerald-800 bg-emerald-100/70 border border-emerald-300/80 px-3 py-1.5 rounded-xl">
                  <span className="w-2.5 h-2.5 rounded-full bg-emerald-600 animate-pulse" />
                  <span>البيانات الأساسية مكتملة وجاهزة للتسجيل</span>
                </div>
              ) : (
                <div className="flex items-center gap-2 text-xs font-semibold text-slate-500 bg-slate-200/60 px-3 py-1.5 rounded-xl">
                  <span className="w-2 h-2 rounded-full bg-slate-400" />
                  <span>أدخل اسم المريض ورقم هاتف صالح للتفعيل</span>
                </div>
              )}
            </div>

            <div className="flex items-center gap-3">
              <Button
                type="button"
                variant="outline"
                disabled={isPending}
                onClick={() => onOpenChange(false)}
                className="h-11 px-5 text-xs font-bold rounded-xl border-slate-300 text-slate-700 hover:bg-slate-100 cursor-pointer"
              >
                إلغاء
              </Button>
              <Button
                type="submit"
                form="quick-patient-form"
                disabled={!isCoreValid || isPending}
                className={cn(
                  'h-11 px-7 text-xs font-black rounded-xl gap-2 transition-all shadow-md text-white',
                  isCoreValid && !isPending
                    ? 'bg-emerald-600 hover:bg-emerald-700 shadow-emerald-600/25 cursor-pointer'
                    : 'bg-slate-300 cursor-not-allowed shadow-none'
                )}
              >
                {isPending ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin" />
                    <span>جاري تسجيل المريض بـ ERPNext...</span>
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
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
