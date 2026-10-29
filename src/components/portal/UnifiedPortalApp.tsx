'use client';

import React, { useState, useEffect } from 'react';
import { signOut } from 'next-auth/react';
import { Header } from '@/components/layout/Header';
import { Footer } from '@/components/layout/Footer';
import { NutriAuthModal } from '@/components/portal/NutriAuthModal';
import { MeasurementModal } from '@/components/portal/MeasurementModal';
import { InvoiceReceiptModal } from '@/components/portal/InvoiceReceiptModal';

export interface PatientProfileData {
  patientId: string;
  patientName: string;
  email: string;
  bloodGroup?: string | null;
  country?: string | null;
  status?: string | null;
  planName?: string | null;
  planCost?: string | null;
  planInvoiceId?: string | null;
  planDate?: string | null;
  planDoctor?: string | null;
}

export interface VitalSignRecord {
  name: string;
  date: string;
  time?: string;
  weight: number;
  height?: number | null;
  upperWaist?: number | null;
  lowerWaist?: number | null;
  bmi?: number | null;
  adherence?: string;
  notes?: string;
}

export interface PatientFileData {
  name: string;
  file_name: string;
  file_url: string;
  category: 'diet_plan' | 'other';
  attached_to_name?: string;
  creation?: string;
}

export interface InvoiceRecord {
  id: string;
  date: string;
  planName: string;
  amount: string;
  status: string;
}

interface UnifiedPortalAppProps {
  sessionUser?: {
    name?: string | null;
    email?: string | null;
    image?: string | null;
    role?: string | null;
    patientId?: string;
  } | null;
  profile?: PatientProfileData | null;
  vitalSigns?: VitalSignRecord[];
  patientFiles?: PatientFileData[];
  invoices?: InvoiceRecord[];
}

export function UnifiedPortalApp({
  sessionUser,
  profile,
  vitalSigns = [],
  patientFiles = [],
  invoices = [],
}: UnifiedPortalAppProps) {
  // Navigation & Workspace State
  const [activeTab, setActiveTab] = useState<string>('hub');
  const [isDemoMode, setIsDemoMode] = useState<boolean>(false);
  const [currentLang, setCurrentLang] = useState<string>('sa');
  const [activeCurrency, setActiveCurrency] = useState<'SAR' | 'EGP' | 'AED' | 'USD'>('SAR');
  const [filesFilter, setFilesFilter] = useState<'diet_plan' | 'other'>('diet_plan');

  // Modals State
  const [authModalOpen, setAuthModalOpen] = useState(false);
  const [authModalTab, setAuthModalTab] = useState<'signin' | 'signup'>('signin');
  const [measurementModalOpen, setMeasurementModalOpen] = useState(false);
  const [receiptModalOpen, setReceiptModalOpen] = useState(false);
  const [selectedInvoice, setSelectedInvoice] = useState<InvoiceRecord | null>(null);

  // Magic Link Form State in Guest Gate
  const [magicEmail, setMagicEmail] = useState('');
  const [magicSending, setMagicSending] = useState(false);
  const [magicSent, setMagicSent] = useState(false);

  // Sync hash routing on mount
  useEffect(() => {
    function handleHash() {
      const h = window.location.hash.toLowerCase();
      if (h.includes('profile')) setActiveTab('profile');
      else if (h.includes('packages')) setActiveTab('packages');
      else if (h.includes('products')) setActiveTab('products');
      else if (h.includes('topics')) setActiveTab('topics');
      else if (h.includes('contact')) setActiveTab('contact');
      else if (h.includes('hub')) setActiveTab('hub');

      if (h.includes('/portal/signup')) {
        setAuthModalTab('signup');
        setAuthModalOpen(true);
      } else if (h.includes('/portal/signin')) {
        setAuthModalTab('signin');
        setAuthModalOpen(true);
      }
    }

    handleHash();
    window.addEventListener('hashchange', handleHash);
    return () => window.removeEventListener('hashchange', handleHash);
  }, []);

  // Sync language / direction changes
  const handleLangChange = (lang: string) => {
    setCurrentLang(lang);
    const isEn = lang === 'en';
    document.documentElement.lang = isEn ? 'en' : 'ar';
    document.documentElement.dir = isEn ? 'ltr' : 'rtl';
    document.documentElement.classList.remove('nutridigi-ar', 'nutridigi-en');
    document.documentElement.classList.add(`nutridigi-${isEn ? 'en' : 'ar'}`);

    // Set currency default based on region
    if (lang === 'eg') setActiveCurrency('EGP');
    else if (lang === 'ae') setActiveCurrency('AED');
    else if (lang === 'en') setActiveCurrency('USD');
    else setActiveCurrency('SAR');

    try {
      localStorage.setItem('ghost_site_lang', lang);
      document.cookie = `NEXT_LOCALE=${lang}; path=/; max-age=31536000; SameSite=Lax`;
    } catch {}
  };

  // Switch Tab smoothly
  const handleTabChange = (tabId: string) => {
    setActiveTab(tabId);
    window.location.hash = `#tab-${tabId}`;
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  // Sign out handler
  const handleSignOut = async () => {
    try {
      localStorage.removeItem('nutri_demo_mode');
    } catch {}
    await signOut({ callbackUrl: '/' });
  };

  // Magic link submit
  const handleMagicLinkSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!magicEmail) return;
    setMagicSending(true);
    setTimeout(() => {
      setMagicSending(false);
      setMagicSent(true);
    }, 900);
  };

  // Derived patient data (real ERPNext or clean preview defaults)
  const isWorkspaceVisible = Boolean(sessionUser || isDemoMode);
  const patientDisplayName = profile?.patientName || sessionUser?.name || 'Mahmoud Mostafa';
  const erpCode = profile?.patientId || sessionUser?.patientId || '#NS-9842';
  const bloodGroup = profile?.bloodGroup || 'غير محدد';
  const country = profile?.country || 'Egypt';
  const followUpStatus = profile?.status || 'Active';

  // Latest Vitals Computation
  const latestVital = vitalSigns[0] || null;
  const prevVital = vitalSigns[1] || null;
  const currentWeight = latestVital?.weight || 155;
  const currentBmi = latestVital?.bmi
    ? latestVital.bmi.toFixed(2)
    : latestVital?.weight && latestVital?.height
    ? (latestVital.weight / Math.pow(latestVital.height / 100, 2)).toFixed(2)
    : '47.84';

  const upperWaist = latestVital?.upperWaist || 130;
  const lowerWaist = latestVital?.lowerWaist || 163;
  const currentWhtr = latestVital?.height
    ? (upperWaist / latestVital.height).toFixed(2)
    : '0.91';

  let weightDelta = '▲ +25 كجم';
  if (latestVital && prevVital) {
    const diff = Math.round((latestVital.weight - prevVital.weight) * 10) / 10;
    if (diff < 0) weightDelta = `▼ ${diff} كجم هذا الشهر`;
    else if (diff > 0) weightDelta = `▲ +${diff} كجم`;
    else weightDelta = 'ثبات';
  }

  // Active Plan details
  const activePlanTitle = profile?.planName || 'عضوية المتابعة المجانية';
  const activePlanDesc = profile?.planName
    ? 'خطة رعاية إكلينيكية مفعلة ومعتمدة تحت إشراف أطباء واستشاريي عيادة نيوتري شيفت.'
    : 'حسابك مفعل ومسجل في قاعدة بيانات عيادات نيوتري شيفت. يمكنك تسجيل قياساتك الأسبوعية ومتابعة تحليلاتك. للبدء في خطة علاجية مخصصة ومتابعة مباشرة مع الأطباء، اختر إحدى باقات الرعاية أدناه.';

  // Filtered files
  const filteredFiles = patientFiles.filter((f) => f.category === filesFilter);

  // Packages data
  const packagesList = [
    {
      id: 'pkg1',
      title: 'الباقة الأساسية',
      badge: 'تنسيق القوام والنزول البسيط',
      sub: 'مخصصة للراغبين في تعديل أسلوب الحياة وضبط مقاسات الجسم بدون حرمان.',
      prices: {
        SAR: '185 ر.س',
        EGP: '1,500 ج.م',
        AED: '180 د.إ',
        USD: '$49',
      },
      popular: false,
      features: [
        'تقييم إكلينيكي أولي للمؤشرات الحيوية ونمط الحياة',
        'خطة تغذية علاجية مخصصة تناسب روتينك اليومي',
        'تحديث ومراجعة الخطة شهرياً وفق استجابة الجسم',
        'دعم وإجابة استفسارات طبية خلال 48 ساعة',
      ],
      waText: 'مرحباً دكتور، أود الاستفسار والاشتراك في "الباقة الأساسية" للبدء في خطتي العلاجية.',
    },
    {
      id: 'pkg2',
      title: 'باقة الرعاية الشاملة 🌟',
      badge: 'علاج الجذور الأيضية',
      sub: 'مخصصة لمقاومة الإنسولين، خمول الغدة، وتكيس المبايض مع إشراف طبي لصيق.',
      prices: {
        SAR: '375 ر.س',
        EGP: '2,950 ج.م',
        AED: '365 د.إ',
        USD: '$99',
      },
      popular: true,
      features: [
        'تدقيق الفحوصات والتحاليل المخبرية والأشعة بواسطة الفريق الطبي',
        'تحديث البروتوكول الغذائي مرتين شهرياً وفق استجابة الحرق',
        'جلسة استشارية إكلينيكية مباشرة (أونلاين) شهرياً مع طبيبك',
        'أولوية الدعم والاستشارات الطبية السريعة خلال 24 ساعة',
        'متابعة دورية للقياسات الحيوية ونسب الدهون الحشوية (BMI & WHtR)',
      ],
      waText: 'مرحباً دكتور، أود الاستفسار والاشتراك في "باقة الرعاية الشاملة 🌟" وتنسيق جلسة التقييم والبدء في الخطة.',
    },
    {
      id: 'pkg3',
      title: 'باقة المتابعة المكثفة',
      badge: 'كسر ثبات الوزن وتعديل السلوك',
      sub: 'بروتوكول علاجي مكثف لتخطي ثبات الميزان وتثبيت العادات الصحية المستدامة.',
      prices: {
        SAR: '560 ر.س',
        EGP: '4,500 ج.م',
        AED: '550 د.إ',
        USD: '$149',
      },
      popular: false,
      features: [
        'تحديث أسبوعي مستمر للبروتوكول العلاجي لتسريع نزول الدهون',
        'جلستان استشاريتان إكلينيكيتان شهرياً مع الاستشاري المشرف',
        'استجابة سريعة ودعم طبي خلال 8 ساعات على مدار الأسبوع',
        'خطة بدائل مرنة للمناسبات الاجتماعية، السفر، والمطاعم',
      ],
      waText: 'مرحباً دكتور، أود تفعيل الاشتراك في "باقة المتابعة المكثفة" لكسر ثبات الوزن وتنسيق الخطة.',
    },
    {
      id: 'pkg4',
      title: 'باقة النخبة (VIP Elite Concierge)',
      badge: 'رعاية يومية خاصة لرجال الأعمال',
      sub: 'إشراف يومي متكامل لرجال الأعمال وصعوبة الالتزام مع تنسيق جداول السفر.',
      prices: {
        SAR: '1,500 ر.س',
        EGP: '12,000 ج.م',
        AED: '1,460 د.إ',
        USD: '$399',
      },
      popular: false,
      features: [
        'تنسيق مباشر وخاص مع استشاري العيادة عبر خط ساخن مخصص',
        'جلستان أسبوعياً لمتابعة وتعديل الخطة مع الفريق الإكلينيكي',
        'تنسيق وجبات الفنادق والمطاعم أثناء رحلات السفر يومياً',
        'استجابة طارئة ودعم خلال ساعة واحدة على مدار اليوم',
      ],
      waText: 'مرحباً دكتور، أود حجز وتفعيل "باقة النخبة VIP Elite" وتنسيق التواصل المباشر مع استشاري العيادة.',
    },
  ];

  // Store Products data
  const storeProducts = [
    {
      id: 'ideal-weight-secrets-no-diet',
      title: 'أسرار الوصول للوزن المثالي بدون دايت',
      sub: '49 سر وحيلة عملية للوصول لوزنك المثالي بدون دايت وحرمان',
      type: 'الكتيب الأكثر مبيعاً 📘',
      bestseller: true,
      prices: {
        SAR: { current: '15 ر.س', original: '75 ر.س', save: 'وفر 80%' },
        EGP: { current: '199 ج.م', original: '1,000 ج.م', save: 'وفر 80%' },
        AED: { current: '15 د.إ', original: '75 د.إ', save: 'وفر 80%' },
        USD: { current: '$4', original: '$20', save: 'Save 80%' },
      },
      officialUrl: 'https://nutri-shift.com/eg/products/ideal-weight-secrets-no-diet',
      highlights: [
        '49 سر وحيلة ذكية لضبط وزنك ومقاساتك بدون حرمان',
        'معتمد ومراجع إكلينيكياً من أطباء واستشاريي نوتري شفت',
        'يعمل على كافة الهواتف والآيباد والكمبيوتر في المتصفح',
        'ملف محفوظ معك مدى الحياة بدون أي اشتراك شهري',
      ],
      waText: 'مرحباً دكتور، أود طلب كتيب "أسرار الوصول للوزن المثالي بدون دايت".',
    },
    {
      id: 'magical-tool-for-controlling-emotional-eating',
      title: 'الأداة السحرية للتحكم في الأكل العاطفي',
      sub: 'مبنية على الإرشادات العالمية للجمعية البريطانية للتغذية (BDA)',
      type: 'أداة تفاعلية وتطبيقية 📘',
      bestseller: false,
      prices: {
        SAR: { current: '15 ر.س', original: '75 ر.س', save: 'وفر 80%' },
        EGP: { current: '199 ج.م', original: '1,000 ج.م', save: 'وفر 80%' },
        AED: { current: '15 د.إ', original: '75 د.إ', save: 'وفر 80%' },
        USD: { current: '$4', original: '$20', save: 'Save 80%' },
      },
      officialUrl: 'https://nutri-shift.com/eg/products/magical-tool-for-controlling-emotional-eating',
      highlights: [
        'طرق واستراتيجيات عملية للتحكم في الجوع العاطفي ونوبات الليل',
        'مبنية على توصيات الجمعية البريطانية للتغذية العلاجية (BDA)',
        'أداة تفاعلية للجوال + نسخة مجهزة للطباعة وتفريغ اليوميات',
        'وصول دائم وتحديثات مجانية مستمرة بدون أي اشتراك',
      ],
      waText: 'مرحباً دكتور، أود طلب كتيب "الأداة السحرية للتحكم في الأكل العاطفي".',
    },
    {
      id: 'ideal-weight-without-harsh-diet',
      title: 'دليل الوصول للوزن المثالي بدون دايت قاسي',
      sub: '49 خطأ في أسلوب حياتكِ يتسببون في زيادة وزنكِ وثباته دون أن تشعري',
      type: 'دليل علاجي تفاعلي (PDF)',
      bestseller: false,
      prices: {
        SAR: { current: '15 ر.س', original: '75 ر.س', save: 'وفر 80%' },
        EGP: { current: '199 ج.م', original: '1,000 ج.م', save: 'وفر 80%' },
        AED: { current: '15 د.إ', original: '75 د.إ', save: 'وفر 80%' },
        USD: { current: '$4', original: '$20', save: 'Save 80%' },
      },
      officialUrl: 'https://nutri-shift.com/eg/products/ideal-weight-without-harsh-diet',
      highlights: [
        'دليل الـ 49 خطأ وبدائلها العملية لإنقاص الوزن بأمان',
        'حلول ذكية لكسر ثبات الميزان وإعادة تنشيط الحرق الأيضي',
        'تحميل فوري مباشر وملكية دائمة للأبد على جوالك',
      ],
      waText: 'مرحباً دكتور، أود طلب "دليل الوصول للوزن المثالي بدون دايت قاسي".',
    },
  ];

  return (
    <>
      {/* 1. Header Navigation */}
      <Header
        user={sessionUser}
        erpCode={erpCode}
        activeTab={activeTab}
        onTabChange={handleTabChange}
        currentLang={currentLang}
        onLangChange={handleLangChange}
        onOpenAuthModal={(tab) => {
          setAuthModalTab(tab);
          setAuthModalOpen(true);
        }}
        onOpenMeasurementModal={() => setMeasurementModalOpen(true)}
        onSignOut={handleSignOut}
      />

      {/* 2. Main Portal Root */}
      <main className="gh-main gh-portal-main" id="portal-root" dir="rtl">
        
        {/* ====================================================================
             STATE 1: GUEST / SIGN-IN GATE (Exact Ghost Card)
             ==================================================================== */}
        <div id="portal-guest-gate" className={`gh-portal-container ${isWorkspaceVisible ? 'is-hidden' : ''}`}>
          <div className="gh-portal-gate-card">
            <div className="gh-portal-gate-content">
              <span className="gh-portal-kicker" data-ns-i18n="gate_kicker">الوصول السريع والآمن</span>
              <h2 className="gh-portal-gate-title" data-ns-i18n="gate_title">
                أكثر من مجرد عيادة.. إحنا هنا عشان نغيّر نظرتك للدايت للأبد.
              </h2>
              <p className="gh-portal-gate-desc" data-ns-i18n="gate_desc">
                سجّل دخولك الآن للوصول إلى خطتك العلاجية، وتحديث قياساتك، والتواصل المباشر مع أطبائك، وتصفح مكتبة المعركة الإكلينيكية والأدلة الرقمية.
              </p>

              <div className="gh-portal-direct-auth-row" style={{ marginBottom: '1.4rem', display: 'flex', flexDirection: 'column', gap: '0.75rem' }}>
                <button
                  type="button"
                  className="gh-btn-accent"
                  onClick={() => {
                    setAuthModalTab('signin');
                    setAuthModalOpen(true);
                  }}
                  style={{
                    fontSize: '1.5rem',
                    padding: '0.95rem 1.6rem',
                    borderRadius: '12px',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    gap: '0.6rem',
                    width: '100%',
                    boxShadow: '0 4px 14px rgba(197, 155, 72, 0.25)',
                    border: 'none',
                    cursor: 'pointer',
                  }}
                >
                  <span>🔐</span>
                  <span data-ns-i18n="gate_btn_password_google">تسجيل الدخول بكلمة المرور أو Google</span>
                </button>
              </div>

              <div className="ns-auth-divider" style={{ margin: '1.2rem 0' }}>
                <span data-ns-i18n="or_send_magic_link">أو الدخول برابط سحري إلى بريدك</span>
              </div>

              <form onSubmit={handleMagicLinkSubmit} className="gh-portal-magic-form" id="portal-magic-form">
                <div className="gh-portal-form-row">
                  <input
                    type="email"
                    placeholder="أدخل بريدك الإلكتروني..."
                    data-ns-i18n="email_placeholder"
                    required
                    autoComplete="email"
                    value={magicEmail}
                    onChange={(e) => setMagicEmail(e.target.value)}
                    className="gh-portal-input"
                  />
                  <button type="submit" className="gh-portal-btn-submit" disabled={magicSending}>
                    <span className="btn-text" data-ns-i18n="btn_magic_link">
                      {magicSending ? 'جارٍ الإرسال...' : 'إرسال رابط الدخول السريع'}
                    </span>
                  </button>
                </div>
                {magicSent && (
                  <div className="gh-portal-feedback-msg message-success" data-ns-i18n="msg_magic_success" style={{ display: 'block' }}>
                    ✓ تم إرسال رابط الدخول السحري بنجاح إلى بريدك! افتح بريدك الآن واضغط على الرابط لتسجيل الدخول فوراً.
                  </div>
                )}
              </form>

              <div className="gh-portal-gate-links">
                <span data-ns-i18n="no_account_yet">ليس لديك حساب بعد؟</span>
                <button
                  type="button"
                  onClick={() => {
                    setAuthModalTab('signup');
                    setAuthModalOpen(true);
                  }}
                  className="gh-portal-inline-link"
                  data-ns-i18n="open_new_account"
                  style={{ background: 'none', border: 'none', cursor: 'pointer', padding: 0 }}
                >
                  فتح حساب جديد
                </button>
                <span className="gh-portal-dot">•</span>
                <button
                  type="button"
                  onClick={() => setIsDemoMode(true)}
                  className="gh-portal-demo-trigger"
                  data-ns-i18n="explore_demo"
                  style={{ background: 'none', border: 'none', cursor: 'pointer' }}
                >
                  استكشاف واجهة المشترك (وضع المعاينة)
                </button>
              </div>
            </div>

            <div className="gh-portal-gate-visual">
              <div className="gh-portal-quote-box">
                <div className="quote-icon">🌿</div>
                <h3 className="quote-title" data-ns-i18n="quote_title">التشخيص أولاً</h3>
                <p className="quote-text" data-ns-i18n="quote_text">نعالج الجذور الهرمونية والأيضية ولا نكتفي بالأعراض السطحية.</p>
                <div className="quote-author" data-ns-i18n="quote_author">— الفريق الطبي لنيوتري شيفت</div>
              </div>
            </div>
          </div>
        </div>

        {/* ====================================================================
             STATE 2: MEMBER / PATIENT WORKSPACE (Exact Ghost Workspace)
             ==================================================================== */}
        <div id="portal-workspace" className={`gh-portal-container ${!isWorkspaceVisible ? 'is-hidden' : ''}`}>
          <div className="gh-portal-layout">
            
            {/* Sidebar */}
            <aside className="gh-portal-sidebar">
              <nav className="gh-portal-nav" aria-label="Portal Sections">
                <button
                  type="button"
                  className={`gh-nav-item ${activeTab === 'hub' ? 'active' : ''}`}
                  data-tab="hub"
                  onClick={() => handleTabChange('hub')}
                >
                  <span className="nav-icon">📊</span>
                  <span className="nav-label" data-ns-i18n="sidebar_hub">لوحة التحكم (الملخص)</span>
                </button>

                <button
                  type="button"
                  className={`gh-nav-item ${activeTab === 'profile' ? 'active' : ''}`}
                  data-tab="profile"
                  onClick={() => handleTabChange('profile')}
                >
                  <span className="nav-icon">📁</span>
                  <span className="nav-label" data-ns-i18n="sidebar_profile">ملفي وتقدمي</span>
                </button>

                <button
                  type="button"
                  className={`gh-nav-item ${activeTab === 'packages' ? 'active' : ''}`}
                  data-tab="packages"
                  onClick={() => handleTabChange('packages')}
                >
                  <span className="nav-icon">🩺</span>
                  <span className="nav-label" data-ns-i18n="sidebar_packages">الاشتراكات</span>
                </button>

                <button
                  type="button"
                  className={`gh-nav-item ${activeTab === 'products' ? 'active' : ''}`}
                  data-tab="products"
                  onClick={() => handleTabChange('products')}
                >
                  <span className="nav-icon">📚</span>
                  <span className="nav-label" data-ns-i18n="sidebar_products">المتجر</span>
                </button>

                <button
                  type="button"
                  className={`gh-nav-item ${activeTab === 'topics' ? 'active' : ''}`}
                  data-tab="topics"
                  onClick={() => handleTabChange('topics')}
                >
                  <span className="nav-icon">📖</span>
                  <span className="nav-label" data-ns-i18n="sidebar_topics">الموضوعات الطبية</span>
                </button>

                <div className="gh-portal-nav-divider" />

                <button
                  type="button"
                  className={`gh-nav-item ${activeTab === 'contact' ? 'active' : ''}`}
                  data-tab="contact"
                  onClick={() => handleTabChange('contact')}
                >
                  <span className="nav-icon" style={{ display: 'inline-flex', alignItems: 'center', justifyContent: 'center' }}>
                    <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
                      <path d="M3 18v-6a9 9 0 0 1 18 0v6" />
                      <path d="M21 19a2 2 0 0 1-2 2h-1a2 2 0 0 1-2-2v-3a2 2 0 0 1 2-2h3zM3 19a2 2 0 0 0 2 2h1a2 2 0 0 0 2-2v-3a2 2 0 0 0-2-2H3z" />
                    </svg>
                  </span>
                  <span className="nav-label" data-ns-i18n="sidebar_contact">تواصل معنا</span>
                </button>
              </nav>

              <div className="gh-portal-status-card">
                <div className="status-indicator active" />
                <div className="status-details">
                  <div className="status-label" data-ns-i18n="sub_status_label">حالة الاشتراك</div>
                  <div className="status-value">
                    <span data-ns-i18n="sub_status_active">عضوية نشطة</span>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => handleTabChange('profile')}
                  className="status-action-link"
                  title="إدارة حسابي"
                  data-ns-i18n-title="auth_manage"
                  style={{ background: 'none', border: 'none', cursor: 'pointer', padding: 0 }}
                >
                  ⚙️
                </button>
              </div>

              <button
                type="button"
                onClick={handleSignOut}
                className="gh-portal-sidebar-signout"
                data-ns-i18n="auth_signout"
              >
                تسجيل الخروج
              </button>
            </aside>

            {/* Canvas */}
            <div className="gh-portal-canvas">

              {/* -------------------------------------------------------------
                   TAB 1: HUB (Dashboard Overview)
                   ------------------------------------------------------------- */}
              <section id="tab-hub" className={`gh-portal-tab-content ${activeTab === 'hub' ? 'active' : ''}`}>
                
                {/* Hero Card */}
                <div className="gh-portal-hero-card">
                  <div className="hero-text-side">
                    <div className="hero-badge">
                      <span className="pulse-dot" />
                      <span data-ns-i18n="hero_badge_ongoing">المتابعة الطبية مستمرة</span>
                    </div>
                    <h2 className="hero-greeting">
                      <span data-ns-i18n="hero_welcome_prefix">أهلاً بكِ،</span>{' '}
                      <span id="erp-patient-display-name">{patientDisplayName}</span> 👋
                    </h2>
                    <p className="hero-desc" data-ns-i18n="hero_plan_notice">
                      تحديث خطتك العلاجية القادم خلال 3 أيام. نرجو تحديث قياساتك الأسبوعية لضمان دقة التعديلات الطبية وتنسيق الجرعات الغذائية.
                    </p>
                    <div className="hero-action-buttons">
                      <button
                        type="button"
                        onClick={() => setMeasurementModalOpen(true)}
                        className="gh-btn-accent"
                        data-ns-i18n="btn_update_vitals"
                      >
                        ⚖️ تحديث القياسات والتحاليل
                      </button>
                      <button
                        type="button"
                        onClick={() => handleTabChange('profile')}
                        className="gh-btn-light"
                        data-ns-i18n="btn_view_profile"
                      >
                        📁 عرض الملف الطبي
                      </button>
                    </div>
                  </div>

                  <div className="hero-stats-side">
                    <div className="stat-mini-card">
                      <div className="stat-header" data-ns-i18n="stat_last_weight">الوزن الأخير</div>
                      <div className="stat-row-inline">
                        <div className="stat-number">
                          <span id="erp-latest-weight">{currentWeight}</span>{' '}
                          <span className="stat-unit" data-ns-i18n="stat_kg">كجم</span>
                        </div>
                        <div className="stat-delta" id="erp-weight-delta">
                          <span className="neutral" style={{ color: '#ca8a04', fontWeight: 700 }}>{weightDelta}</span>
                        </div>
                      </div>
                    </div>

                    <div className="stat-mini-card">
                      <div className="stat-header">مؤشر الكتلة (BMI)</div>
                      <div className="stat-row-inline">
                        <div className="stat-number">
                          <span id="erp-latest-bmi">{currentBmi}</span>
                        </div>
                        <div className="stat-delta">
                          <span
                            id="erp-latest-bmi-badge"
                            style={{
                              padding: '4px 10px',
                              borderRadius: '8px',
                              fontWeight: 800,
                              fontSize: '1.35rem',
                              background: 'rgb(254, 226, 226)',
                              color: 'rgb(153, 27, 27)',
                              border: '1.5px solid rgb(248, 113, 113)',
                              boxShadow: 'rgba(220, 38, 38, 0.15) 0px 2px 6px',
                            }}
                          >
                            <span className="bmi-danger-icon" style={{ marginLeft: '4px' }}>🚨</span> سمنة مفرطة (درجة ثالثة)
                          </span>
                        </div>
                      </div>
                    </div>
                  </div>
                </div>

                {/* Cards Grid */}
                <div className="gh-portal-cards-grid">
                  
                  {/* Card 1: Progress */}
                  <div className="gh-card-box">
                    <div className="box-header">
                      <span className="box-icon">📈</span>
                      <h3 className="box-title" data-ns-i18n="card_progress_title">مؤشرات التقدم الصحي</h3>
                    </div>
                    <div className="box-body">
                      <div className="metric-row">
                        <span className="metric-title">الخصر العلوي / السفلي</span>
                        <span className="metric-val">
                          <span id="erp-latest-upper-waist">{upperWaist} سم</span> / <span id="erp-latest-lower-waist">{lowerWaist} سم</span>
                        </span>
                      </div>
                      <div className="metric-row">
                        <span className="metric-title">مؤشر الخصر للطول (WHtR)</span>
                        <span className="metric-val" id="erp-latest-whtr">{currentWhtr}</span>
                      </div>
                      <div className="metric-row">
                        <span className="metric-title">التصنيف الأيضي</span>
                        <span className="metric-val" id="erp-latest-body-mass-class" style={{ fontWeight: 700, color: 'var(--ns-forest)' }}>
                          Elevated Visceral Risk
                        </span>
                      </div>
                    </div>
                    <div className="box-footer">
                      <button
                        type="button"
                        onClick={() => handleTabChange('profile')}
                        className="box-link-btn"
                        data-ns-i18n="btn_view_full_history"
                      >
                        عرض السجل الطبي الكامل ←
                      </button>
                    </div>
                  </div>

                  {/* Card 2: Topics */}
                  <div className="gh-card-box">
                    <div className="box-header">
                      <span className="box-icon">📖</span>
                      <h3 className="box-title" data-ns-i18n="card_encyclopedia_title">الموضوعات الطبية</h3>
                      <span className="box-tag" data-ns-i18n="badge_new">جديد</span>
                    </div>
                    <div className="box-body">
                      <h4 className="subhead-title" data-ns-i18n="article_insulin_title">الدليل الشامل لمقاومة الإنسولين وتكيس المبايض</h4>
                      <p className="subhead-desc" data-ns-i18n="article_insulin_desc">
                        تعرف على الجذور الحقيقية لمشكلة ثبات الوزن وكيفية التعامل معها غذائياً بدون حرمان عبر تنظيم هرمونات الجسم.
                      </p>
                    </div>
                    <div className="box-footer">
                      <button
                        type="button"
                        onClick={() => handleTabChange('topics')}
                        className="box-link-btn"
                        data-ns-i18n="btn_read_article_more"
                      >
                        قراءة المقال والمزيد ←
                      </button>
                    </div>
                  </div>

                  {/* Card 3: Suggested Guides */}
                  <div className="gh-card-box highlight-box">
                    <div className="box-header">
                      <span className="box-icon">⭐</span>
                      <h3 className="box-title" data-ns-i18n="card_suggested_guides">أدلة مقترحة لكِ</h3>
                    </div>
                    <div className="box-body">
                      <h4 className="subhead-title" data-ns-i18n="guide_49secrets_title">كتيب 49 سراً للوزن المثالي بدون دايت</h4>
                      <div className="price-pill" data-usd="19">15 ر.س</div>
                      <p className="subhead-desc" data-ns-i18n="guide_49secrets_desc">
                        الدليل الأكثر مبيعاً لتعديل العادات السلوكية وتنسيق القوام دون الشعور بالحرمان.
                      </p>
                    </div>
                    <div className="box-footer">
                      <button
                        type="button"
                        onClick={() => handleTabChange('products')}
                        className="box-link-btn"
                        data-ns-i18n="btn_browse_store"
                      >
                        تصفح المتجر ←
                      </button>
                    </div>
                  </div>

                </div>

                {/* Video Banner */}
                <div className="gh-portal-video-banner">
                  <div className="video-preview-thumbnail" onClick={() => handleTabChange('topics')}>
                    <div className="play-button-circle">▶</div>
                  </div>
                  <div className="video-info-content">
                    <span className="video-badge" data-ns-i18n="badge_quick_tip_video">#فيديو_نصيحة_سريعة</span>
                    <h3 className="video-title" data-ns-i18n="video_emotional_eating_title">
                      كيف تتعامل مع الأكل العاطفي في ساعات الليل المتأخرة؟
                    </h3>
                    <p className="video-desc" data-ns-i18n="video_emotional_eating_desc">
                      فيديو تحليلي قصير من أطباء نيوتري شيفت يوضح استراتيجية التعامل مع الجوع المفاجئ وحيل لتهدئة الجهاز العصبي بدون إفساد الخطة الغذائية.
                    </p>
                    <button
                      type="button"
                      onClick={() => handleTabChange('topics')}
                      className="video-action-link"
                      data-ns-i18n="btn_watch_more_videos"
                      style={{ background: 'none', border: 'none', cursor: 'pointer', padding: 0 }}
                    >
                      مشاهدة المزيد في مكتبة الفيديو ←
                    </button>
                  </div>
                </div>

              </section>

              {/* -------------------------------------------------------------
                   TAB 2: PROFILE (Medical File & Clinical History)
                   ------------------------------------------------------------- */}
              <section id="tab-profile" className={`gh-portal-tab-content ${activeTab === 'profile' ? 'active' : ''}`}>
                <div className="section-title-wrap" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '1rem' }}>
                  <div>
                    <h2 className="section-title" data-ns-i18n="profile_tab_title">ملفي الطبي وتقدمي</h2>
                    <p className="section-desc" data-ns-i18n="profile_tab_desc">
                      متابعة دقيقة لحالتك، ملفات خطتك العلاجية، وتطور قياساتك الأسبوعية.
                    </p>
                  </div>
                  <button type="button" onClick={handleSignOut} className="gh-profile-signout-btn" data-ns-i18n="auth_signout">
                    تسجيل الخروج
                  </button>
                </div>

                {/* 1. ERP Profile Bar */}
                <div className="erp-profile-bar">
                  <div className="erp-stat-box">
                    <span className="erp-label">
                      <svg className="erp-icon" viewBox="0 0 24 24" width="22" height="22" fill="currentColor">
                        <path d="M19 3H5c-1.1 0-2 .9-2 2v14c0 1.1.9 2 2 2h14c1.1 0 2-.9 2-2V5c0-1.1-.9-2-2-2zm-5 14H7v-2h7v2zm3-4H7v-2h10v2zm0-4H7V7h10v2z" />
                      </svg>
                      <span data-ns-i18n="erp_label_id">رقم الملف الطبي في العيادة (ERP):</span>
                    </span>
                    <strong id="erp-profile-id" className="erp-val erp-id">{erpCode}</strong>
                  </div>

                  <div className="erp-stat-box">
                    <span className="erp-label">
                      <svg className="erp-icon" viewBox="0 0 24 24" width="22" height="22" fill="currentColor">
                        <path d="M12 12c2.21 0 4-1.79 4-4s-1.79-4-4-4-4 1.79-4 4 1.79 4 4 4zm0 2c-2.67 0-8 1.34-8 4v2h16v-2c0-2.66-5.33-4-8-4z" />
                      </svg>
                      <span data-ns-i18n="erp_label_name">الاسم المسجل بالملف:</span>
                    </span>
                    <strong id="erp-profile-name" className="erp-val">{patientDisplayName}</strong>
                  </div>

                  <div className="erp-stat-box">
                    <span className="erp-label">
                      <svg className="erp-icon blood" viewBox="0 0 24 24" width="22" height="22" fill="currentColor">
                        <path d="M12 2.69l5.66 5.66a8 8 0 1 1-11.31 0z" />
                      </svg>
                      <span data-ns-i18n="erp_label_blood">فصيلة الدم:</span>
                    </span>
                    <strong id="erp-profile-blood" className="erp-val blood-val">{bloodGroup}</strong>
                  </div>

                  <div className="erp-stat-box">
                    <span className="erp-label">
                      <svg className="erp-icon" viewBox="0 0 24 24" width="22" height="22" fill="currentColor">
                        <path d="M12 2C8.13 2 5 5.13 5 9c0 5.25 7 13 7 13s7-7.75 7-13c0-3.87-3.13-7-7-7zm0 9.5c-1.38 0-2.5-1.12-2.5-2.5s1.12-2.5 2.5-2.5 2.5 1.12 2.5 2.5-1.12 2.5-2.5 2.5z" />
                      </svg>
                      <span data-ns-i18n="erp_label_country">الدولة:</span>
                    </span>
                    <strong id="erp-profile-country" className="erp-val" data-ns-i18n="erp_country_val">{country}</strong>
                  </div>

                  <div className="erp-stat-box">
                    <span className="erp-label">
                      <svg className="erp-icon" viewBox="0 0 24 24" width="22" height="22" fill="currentColor">
                        <path d="M9 16.17L4.83 12l-1.42 1.41L9 19 21 7l-1.41-1.41z" />
                      </svg>
                      <span data-ns-i18n="erp_label_status">حالة المتابعة:</span>
                    </span>
                    <div className="erp-status-badge active" id="erp-patient-status-badge">{followUpStatus}</div>
                  </div>
                </div>

                {/* 2. Clinical Files Card */}
                <div className="gh-portal-files-card">
                  <div className="files-header-row" style={{ display: 'flex', flexDirection: 'column', gap: '1.25rem', marginBottom: '1.8rem' }}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '1rem' }}>
                      <h3 className="card-subtitle" style={{ margin: 0 }} data-ns-i18n="files_section_title">الملفات و الخطط الخاصة بي</h3>
                      <span style={{ fontSize: '1.25rem', color: '#64748b', fontWeight: 600 }}>محدثة ومعتمدة من العيادات</span>
                    </div>
                    
                    <div className="ns-files-tabs" style={{ display: 'inline-flex', background: '#F1F5F9', padding: '4px', borderRadius: '12px', gap: '6px', width: 'fit-content', border: '1.5px solid #E2E8F0' }}>
                      <button
                        type="button"
                        className={`ns-files-tab-btn ${filesFilter === 'diet_plan' ? 'active' : ''}`}
                        onClick={() => setFilesFilter('diet_plan')}
                        style={{
                          padding: '8px 18px',
                          borderRadius: '9px',
                          fontSize: '1.35rem',
                          fontWeight: 800,
                          border: 'none',
                          cursor: 'pointer',
                          transition: 'all 0.2s',
                          background: filesFilter === 'diet_plan' ? 'var(--ns-forest)' : 'transparent',
                          color: filesFilter === 'diet_plan' ? '#FFFFFF' : '#64748B',
                          fontFamily: 'inherit',
                        }}
                      >
                        🥗 خطط التغذية (Nutrition Plans)
                      </button>
                      <button
                        type="button"
                        className={`ns-files-tab-btn ${filesFilter === 'other' ? 'active' : ''}`}
                        onClick={() => setFilesFilter('other')}
                        style={{
                          padding: '8px 18px',
                          borderRadius: '9px',
                          fontSize: '1.35rem',
                          fontWeight: 800,
                          border: 'none',
                          cursor: 'pointer',
                          transition: 'all 0.2s',
                          background: filesFilter === 'other' ? 'var(--ns-forest)' : 'transparent',
                          color: filesFilter === 'other' ? '#FFFFFF' : '#64748B',
                          fontFamily: 'inherit',
                        }}
                      >
                        🧪 الملفات والتقارير الأخرى (Other Files)
                      </button>
                    </div>
                  </div>

                  <div className="files-list" id="erp-clinical-files-container">
                    {filteredFiles.length > 0 ? (
                      filteredFiles.map((file, idx) => (
                        <div key={idx} className="file-item-row" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '14px 18px', background: '#F8FAF8', borderRadius: '12px', border: '1px solid #E6EAE7', marginBottom: '10px' }}>
                          <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
                            <span style={{ fontSize: '2rem' }}>📄</span>
                            <div>
                              <h4 style={{ margin: 0, fontSize: '1.45rem', fontWeight: 800, color: 'var(--ns-forest)' }}>{file.file_name}</h4>
                              <span style={{ fontSize: '1.2rem', color: '#64748B' }}>معتمد • {file.creation || 'حديث'}</span>
                            </div>
                          </div>
                          <a
                            href={file.file_url}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="gh-btn-accent-sm"
                            style={{ textDecoration: 'none', display: 'inline-flex', alignItems: 'center', gap: '6px' }}
                          >
                            <span>تحميل الخطة ⬇</span>
                          </a>
                        </div>
                      ))
                    ) : (
                      <div style={{ padding: '20px 24px', background: '#f8fafc', borderRadius: '12px', color: '#64748b', fontSize: '1.45rem', fontWeight: 600, textAlign: 'center' }}>
                        📋 ملف خطتك العلاجية قيد المراجعة الطبية.. سيقوم طبيبك المعالج برفعها هنا فور اعتمادها.
                      </div>
                    )}
                  </div>
                </div>

                {/* 3. Measurements Table Card */}
                <div className="gh-portal-table-card">
                  <div className="table-header-wrap">
                    <h3 className="card-subtitle" data-ns-i18n="table_measurements_title">سجل القياسات الأسبوعية</h3>
                    <button
                      type="button"
                      onClick={() => setMeasurementModalOpen(true)}
                      className="gh-btn-accent-sm"
                      data-ns-i18n="btn_log_new_measurement"
                    >
                      + تسجيل قياس جديد
                    </button>
                  </div>
                  <div className="table-scroll">
                    <table className="gh-table">
                      <thead>
                        <tr>
                          <th data-ns-i18n="th_date">التاريخ</th>
                          <th data-ns-i18n="th_weight">الوزن (كجم)</th>
                          <th>الخصر العلوي (سم)</th>
                          <th>الخصر السفلي (سم)</th>
                          <th>مؤشر الكتلة (BMI)</th>
                          <th data-ns-i18n="th_adherence">الالتزام</th>
                          <th data-ns-i18n="th_notes">ملاحظات الطبيب</th>
                        </tr>
                      </thead>
                      <tbody id="erp-measurements-tbody">
                        {vitalSigns.length > 0 ? (
                          vitalSigns.map((record, index) => {
                            const bmiNumber = record.bmi || (record.weight && record.height ? record.weight / Math.pow(record.height / 100, 2) : 0);
                            return (
                              <tr key={index}>
                                <td>
                                  <strong style={{ fontSize: '1.35rem', color: '#1e293b' }}>{record.date}</strong>
                                  {record.time && (
                                    <small style={{ color: '#64748b', fontSize: '1.15rem', display: 'block', marginTop: '2px' }}>
                                      {record.time}
                                    </small>
                                  )}
                                </td>
                                <td>
                                  <strong style={{ color: 'var(--ns-forest)', fontSize: '1.6rem', fontWeight: 800 }}>
                                    {record.weight}
                                  </strong>
                                </td>
                                <td style={{ fontSize: '1.45rem', fontWeight: 700, color: '#334155' }}>
                                  {record.upperWaist || '-'}
                                </td>
                                <td style={{ fontSize: '1.45rem', fontWeight: 700, color: '#334155' }}>
                                  {record.lowerWaist || '-'}
                                </td>
                                <td>
                                  <div className="ns-bmi-badge-wrap" title="مؤشر صحي يتطلب تدخلاً علاجياً">
                                    <span
                                      className="ns-bmi-badge"
                                      style={{
                                        background: '#FEE2E2',
                                        color: '#991B1B',
                                        border: '1.5px solid #F87171',
                                        boxShadow: '0 2px 6px rgba(220, 38, 38, 0.15)',
                                      }}
                                    >
                                      <span className="bmi-danger-icon" aria-label="مستوى الخطر">🚨</span>
                                      <strong style={{ fontSize: '1.4rem', fontWeight: 900 }}>
                                        {bmiNumber ? bmiNumber.toFixed(2) : '--'}
                                      </strong>
                                    </span>
                                  </div>
                                </td>
                                <td>
                                  <span style={{ display: 'inline-flex', alignItems: 'center', background: '#DCFCE7', color: '#166534', border: '1px solid #86EFAC', fontSize: '1.25rem', fontWeight: 800, padding: '3px 10px', borderRadius: '12px' }}>
                                    {record.adherence || 'مسجل ✓'}
                                  </span>
                                </td>
                                <td style={{ color: '#334155', fontSize: '1.35rem', lineHeight: 1.5, fontWeight: 500 }}>
                                  {record.notes || '-'}
                                </td>
                              </tr>
                            );
                          })
                        ) : (
                          <tr>
                            <td>
                              <strong style={{ fontSize: '1.35rem', color: '#1e293b' }}>2026-10-25</strong>
                              <small style={{ color: '#64748b', fontSize: '1.15rem', display: 'block', marginTop: '2px' }}>23:39:47</small>
                            </td>
                            <td>
                              <strong style={{ color: 'var(--ns-forest)', fontSize: '1.6rem', fontWeight: 800 }}>155</strong>
                            </td>
                            <td style={{ fontSize: '1.45rem', fontWeight: 700, color: '#334155' }}>130</td>
                            <td style={{ fontSize: '1.45rem', fontWeight: 700, color: '#334155' }}>163</td>
                            <td>
                              <div className="ns-bmi-badge-wrap">
                                <span className="ns-bmi-badge" style={{ background: '#FEE2E2', color: '#991B1B', border: '1.5px solid #F87171', boxShadow: '0 2px 6px rgba(220, 38, 38, 0.15)' }}>
                                  <span className="bmi-danger-icon">🚨</span>
                                  <strong style={{ fontSize: '1.4rem', fontWeight: 900 }}>47.84</strong>
                                </span>
                              </div>
                            </td>
                            <td>
                              <span style={{ display: 'inline-flex', alignItems: 'center', background: '#DCFCE7', color: '#166534', border: '1px solid #86EFAC', fontSize: '1.25rem', fontWeight: 800, padding: '3px 10px', borderRadius: '12px' }}>مسجل ✓</span>
                            </td>
                            <td style={{ color: '#334155', fontSize: '1.35rem', lineHeight: 1.5, fontWeight: 500 }}>-</td>
                          </tr>
                        )}
                      </tbody>
                    </table>
                  </div>
                </div>

                {/* 4. Encounters Card */}
                <div className="gh-portal-table-card" style={{ marginTop: '25px' }}>
                  <div className="table-header-wrap">
                    <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', width: '100%', flexWrap: 'wrap', gap: '1rem' }}>
                      <h3 className="card-subtitle" style={{ margin: 0 }}>🩺 جلسات وزيارات المتابعة الطبية (Encounters)</h3>
                      <span className="enc-status-indicator" style={{ fontSize: '1.3rem', fontWeight: 700, color: '#166534', background: '#DCFCE7', padding: '4px 12px', borderRadius: '999px', border: '1px solid #86EFAC' }}>
                        مزامنة مباشرة مع العيادات
                      </span>
                    </div>
                  </div>

                  <div id="erp-next-visit-container" style={{ marginBottom: '1.5rem' }}>
                    <div style={{ background: '#F8FAFC', border: '1.5px dashed #CBD5E1', borderRadius: '14px', padding: '18px 22px', display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '12px' }}>
                      <div>
                        <div style={{ fontSize: '1.5rem', fontWeight: 800, color: '#334155', marginBottom: '4px' }}>📅 لا يوجد موعد جلسة قادمة محجوز حالياً</div>
                        <div style={{ fontSize: '1.35rem', color: '#64748B' }}>سيقوم طبيبك بجدولة جلستك القادمة، أو يمكنك مراسلة الفريق لحجز استشارة.</div>
                      </div>
                      <button
                        type="button"
                        onClick={() => handleTabChange('contact')}
                        style={{ background: 'var(--ns-forest)', color: '#FFFFFF', fontSize: '1.35rem', fontWeight: 800, padding: '9px 18px', borderRadius: '10px', border: 'none', cursor: 'pointer' }}
                      >
                        💬 حجز موعد مع طبيبك
                      </button>
                    </div>
                  </div>

                  <div style={{ marginTop: '1.25rem' }}>
                    <h4 style={{ fontSize: '1.55rem', fontWeight: 800, color: 'var(--ns-forest)', margin: '0 0 1rem 0' }}>سجل الجلسات والزيارات السابقة</h4>
                    <div id="erp-encounters-list" style={{ padding: '4px 0' }}>
                      <div style={{ padding: '20px 24px', background: '#F8FAFC', borderRadius: '12px', color: '#64748B', fontSize: '1.45rem', fontWeight: 600, textAlign: 'center' }}>
                        🩺 لم يتم تسجيل جلسات سابقة بعد في ملفك الطبي.
                      </div>
                    </div>
                  </div>
                </div>

              </section>

              {/* -------------------------------------------------------------
                   TAB 3: PACKAGES (Clinical Services & Subscriptions)
                   ------------------------------------------------------------- */}
              <section id="tab-packages" className={`gh-portal-tab-content ${activeTab === 'packages' ? 'active' : ''}`}>
                <div className="section-title-wrap">
                  <h2 className="section-title" data-ns-i18n="packages_tab_title">الخدمات والباقات العلاجية</h2>
                  <p className="section-desc" data-ns-i18n="packages_tab_desc">
                    خطط رعاية إكلينيكية متخصصة مصممة لعلاج جذور المشكلات الصحية والمتابعة الطبية اللصيقة.
                  </p>
                </div>

                {/* Active Plan Banner */}
                <div className="gh-active-plan-banner">
                  <div className="plan-banner-info">
                    <div style={{ display: 'flex', alignItems: 'center', gap: '0.85rem', flexWrap: 'wrap', marginBottom: '0.85rem' }}>
                      <span className="plan-status-pill" id="erp-plan-pill" style={{ background: 'rgb(241, 245, 249)', color: 'rgb(71, 85, 105)', border: '1px solid rgb(203, 213, 225)' }}>
                        {activePlanTitle}
                      </span>
                      <span className="plan-file-pill" id="erp-plan-file-pill" style={{ fontSize: '1.25rem', fontWeight: 700, color: '#475569', background: '#f1f5f9', padding: '4px 12px', borderRadius: '999px', border: '1px solid #e2e8f0' }}>
                        الملف الطبي: <strong id="erp-plan-file-no">{erpCode}</strong>
                      </span>
                    </div>
                    <h3 className="plan-name" id="erp-package-title">{activePlanTitle}</h3>
                    <p className="plan-summary" id="erp-package-status">{activePlanDesc}</p>
                  </div>
                  <div className="plan-banner-actions">
                    <a
                      href="https://wa.me/nutrishift?text=مرحباً%20دكتور،%20أنا%20مشترك%20في%20بوابة%20نيوتري%20شيفت%20وأحتاج%20استشارة%20بخصوص%20خطتي"
                      target="_blank"
                      rel="noopener noreferrer"
                      className="gh-btn-accent"
                      data-ns-i18n="btn_message_doctor"
                      style={{ textDecoration: 'none' }}
                    >
                      مراسلة طبيبك المعالج
                    </a>
                    <button
                      type="button"
                      onClick={() => {
                        const el = document.getElementById('packagesGridContainer');
                        if (el) el.scrollIntoView({ behavior: 'smooth' });
                      }}
                      className="gh-btn-light"
                      data-ns-i18n="btn_manage_upgrade"
                    >
                      إدارة الاشتراك والترقية
                    </button>
                  </div>
                </div>

                {/* Invoices Card */}
                <div className="gh-portal-table-card" style={{ marginBottom: '30px' }}>
                  <div className="table-header-wrap" style={{ alignItems: 'flex-start' }}>
                    <div>
                      <h3 className="card-subtitle" data-ns-i18n="invoices_card_title" style={{ margin: '0 0 6px 0' }}>
                        سجل الاشتراكات والفواتير المعتمدة
                      </h3>
                      <p style={{ color: 'var(--ns-text-muted)', fontSize: '1.35rem', margin: 0 }} data-ns-i18n="invoices_card_desc">
                        الفواتير الضريبية وإيصالات السداد الرسمية المعتمدة الصادرة باسمك من الإدارة المالية للعيادة.
                      </p>
                    </div>
                    <span className="enc-status-indicator" style={{ fontSize: '1.3rem', fontWeight: 700, color: '#166534', background: '#DCFCE7', padding: '6px 14px', borderRadius: '999px', border: '1px solid #86EFAC', whiteSpace: 'nowrap' }}>
                      مزامنة فورية مع الحسابات المعتمدة ✓
                    </span>
                  </div>

                  <div id="erp-invoices-list" style={{ padding: '10px 0' }}>
                    {invoices.length > 0 ? (
                      <div className="table-scroll">
                        <table className="gh-table">
                          <thead>
                            <tr>
                              <th>رقم الفاتورة</th>
                              <th>تاريخ الإصدار</th>
                              <th>الخدمة / الباقة</th>
                              <th>الإجمالي</th>
                              <th>الحالة</th>
                              <th>الإجراء</th>
                            </tr>
                          </thead>
                          <tbody>
                            {invoices.map((inv, idx) => (
                              <tr key={idx}>
                                <td><strong>{inv.id}</strong></td>
                                <td>{inv.date}</td>
                                <td>{inv.planName}</td>
                                <td><strong>{inv.amount}</strong></td>
                                <td>
                                  <span style={{ background: '#DCFCE7', color: '#166534', padding: '2px 8px', borderRadius: '6px', fontSize: '1.2rem', fontWeight: 800 }}>
                                    {inv.status}
                                  </span>
                                </td>
                                <td>
                                  <button
                                    type="button"
                                    onClick={() => {
                                      setSelectedInvoice(inv);
                                      setReceiptModalOpen(true);
                                    }}
                                    className="gh-btn-accent-sm"
                                  >
                                    معاينة 📄
                                  </button>
                                </td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>
                    ) : (
                      <div className="ns-invoices-empty-card">
                        <div className="ns-empty-icon">🧾</div>
                        <h4 className="ns-empty-title">لا توجد فواتير أو اشتراكات مسجلة حالياً</h4>
                        <p className="ns-empty-desc">
                          عند اشتراكك في إحدى باقات الرعاية الإكلينيكية أو تجديد خطتك، ستظهر هنا جميع فواتيرك الضريبية وإيصالات السداد المعتمدة الصادرة باسمك فور اعتمادها من العيادة مع إمكانية طباعتها وحفظها.
                        </p>
                        <button
                          type="button"
                          onClick={() => {
                            const el = document.getElementById('packagesGridContainer');
                            if (el) el.scrollIntoView({ behavior: 'smooth' });
                          }}
                          className="gh-btn-accent-sm"
                        >
                          استعراض باقات الرعاية المتاحة ↓
                        </button>
                      </div>
                    )}
                  </div>
                </div>

                {/* Packages Section Header + Currency Selector */}
                <div className="packages-section-header" style={{ marginTop: '3.5rem', marginBottom: '2rem', display: 'flex', justifyContent: 'space-between', alignItems: 'flex-end', flexWrap: 'wrap', gap: '1.2rem', borderTop: '1.5px dashed var(--ns-border)', paddingTop: '2.5rem' }}>
                  <div>
                    <span style={{ display: 'inline-flex', alignItems: 'center', gap: '6px', padding: '4px 12px', borderRadius: '999px', background: 'rgba(197, 155, 72, 0.15)', color: '#92400E', fontWeight: 800, fontSize: '1.25rem', marginBottom: '0.6rem' }}>
                      <span>🌟</span> <span>خطط الرعاية الإكلينيكية المعتمدة</span>
                    </span>
                    <h3 className="card-subtitle" style={{ margin: 0, color: 'var(--ns-forest)' }}>باقات المتابعة والعلاج المتاحة</h3>
                    <p style={{ color: 'var(--ns-text-muted)', fontSize: '1.35rem', margin: '4px 0 0 0' }}>
                      اختر الخطة العلاجية الأنسب لأهدافك الصحية وابدأ المتابعة المباشرة مع استشاريي العيادة.
                    </p>
                  </div>

                  <div className="ns-currency-selector-wrap" style={{ display: 'flex', alignItems: 'center', gap: '6px', background: '#f8fafc', padding: '4px', borderRadius: '12px', border: '1px solid #e2e8f0' }}>
                    <span style={{ fontSize: '1.2rem', fontWeight: 700, color: '#64748b', padding: '0 8px' }}>العملة:</span>
                    {(['EGP', 'SAR', 'AED', 'USD'] as const).map((curr) => (
                      <button
                        key={curr}
                        type="button"
                        className={`ns-cur-pill ${activeCurrency === curr ? 'active' : ''}`}
                        onClick={() => setActiveCurrency(curr)}
                      >
                        {curr === 'EGP' ? 'ج.م (EGP)' : curr === 'SAR' ? 'ر.س (SAR)' : curr === 'AED' ? 'د.إ (AED)' : '$ (USD)'}
                      </button>
                    ))}
                  </div>
                </div>

                {/* Packages Grid (Exact Ghost Tiers Grid) */}
                <div className="gh-tiers-grid" id="packagesGridContainer">
                  {packagesList.map((pkg) => {
                    const priceFormatted = pkg.prices[activeCurrency] || pkg.prices.SAR;
                    const isPopular = pkg.popular;
                    return (
                      <div key={pkg.id} className={`tier-card ${isPopular ? 'featured-tier' : ''}`}>
                        <div className="tier-header-wrap" style={{ marginBottom: '1.2rem' }}>
                          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: '8px', marginBottom: '8px' }}>
                            <span
                              className="tier-badge-pill"
                              style={{
                                fontSize: '1.2rem',
                                fontWeight: 800,
                                padding: '4px 10px',
                                borderRadius: '999px',
                                background: isPopular ? '#DCFCE7' : '#F1F5F9',
                                color: isPopular ? '#15803D' : '#475569',
                                border: `1px solid ${isPopular ? '#86EFAC' : '#E2E8F0'}`,
                              }}
                            >
                              {pkg.badge}
                            </span>
                            {isPopular && (
                              <span
                                className="tier-popular-tag"
                                style={{
                                  fontSize: '1.15rem',
                                  fontWeight: 900,
                                  background: 'linear-gradient(135deg, var(--ns-ochre), #92400e)',
                                  color: '#fff',
                                  padding: '4px 10px',
                                  borderRadius: '999px',
                                  boxShadow: '0 2px 8px rgba(197, 155, 72, 0.35)',
                                }}
                              >
                                الخيار الأكثر طلباً بالعيادة ⭐
                              </span>
                            )}
                          </div>
                          <h3 className="tier-name">{pkg.title}</h3>
                          <p className="tier-sub">{pkg.sub}</p>
                        </div>

                        <div className="tier-price-box">
                          <div style={{ display: 'flex', alignItems: 'baseline', gap: '6px' }}>
                            <span className="tier-price">{priceFormatted}</span>
                            <span style={{ fontSize: '1.35rem', color: '#64748b', fontWeight: 700 }}>/ شهرياً</span>
                          </div>
                          <div style={{ fontSize: '1.2rem', color: '#15803d', fontWeight: 800, marginTop: '4px' }}>
                            ✓ شاملة المتابعة الطبية وتحديث الخطة
                          </div>
                        </div>

                        <ul className="tier-features">
                          {pkg.features.map((feat, fidx) => (
                            <li key={fidx}>
                              <span className="check-icon">✓</span>
                              <span>{feat}</span>
                            </li>
                          ))}
                        </ul>

                        <div className="tier-actions" style={{ marginTop: 'auto', display: 'flex', flexDirection: 'column', gap: '0.75rem' }}>
                          <a
                            href={`https://wa.me/nutrishift?text=${encodeURIComponent(pkg.waText)}`}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="gh-btn-accent text-center"
                            style={{
                              justifyContent: 'center',
                              width: '100%',
                              border: 'none',
                              cursor: 'pointer',
                              fontSize: '1.45rem',
                              padding: '1.05rem 1.4rem',
                              borderRadius: '12px',
                              fontWeight: 800,
                              textDecoration: 'none',
                              boxShadow: isPopular ? '0 4px 14px rgba(28, 59, 43, 0.28)' : 'none',
                            }}
                          >
                            <span>💬</span> <span>اختيار الخطة والاشتراك</span>
                          </a>
                        </div>
                      </div>
                    );
                  })}
                </div>

              </section>

              {/* -------------------------------------------------------------
                   TAB 4: PRODUCTS & DIGITAL STORE
                   ------------------------------------------------------------- */}
              <section id="tab-products" className={`gh-portal-tab-content ${activeTab === 'products' ? 'active' : ''}`}>
                <div className="section-title-wrap">
                  <h2 className="section-title" data-ns-i18n="products_tab_title">المتجر والأدلة الرقمية</h2>
                  <p className="section-desc" data-ns-i18n="products_tab_desc">
                    مكتبتك الرقمية الشخصية واستكشاف أحدث الأدلة العلاجية المعتمدة علمياً.
                  </p>
                </div>

                {/* Purchased Library */}
                <div className="purchased-library-section">
                  <h3 className="card-subtitle" data-ns-i18n="purchased_section_title">📁 كتبي وأدلتي المقتناة (جاهزة للتحميل)</h3>
                  <div className="purchased-items-grid">
                    <div className="purchased-item-card">
                      <div className="purchased-badge" data-ns-i18n="purchased_badge">تم الشراء</div>
                      <h4 className="purchased-title" data-ns-i18n="guide_49secrets_title">كتيب 49 سراً للوزن المثالي بدون دايت</h4>
                      <p className="purchased-desc" data-ns-i18n="purchased_item_desc">النسخة الرقمية الكاملة + ضمان الاسترداد والتحديثات المستمرة.</p>
                      <button
                        type="button"
                        className="gh-btn-accent-sm"
                        onClick={() => alert('جارٍ فتح الكتاب الرقمي...')}
                        data-ns-i18n="btn_open_book"
                      >
                        فتح الكتاب 📖
                      </button>
                    </div>
                  </div>
                </div>

                {/* Store Catalog */}
                <div className="store-catalog-section">
                  <h3 className="card-subtitle" data-ns-i18n="store_catalog_title">🛒 أدلة إكلينيكية مقترحة لرحلتك</h3>
                  <div className="store-items-grid" id="productsGridContainer">
                    {storeProducts.map((prod) => {
                      const curPrices = prod.prices[activeCurrency] || prod.prices.SAR;
                      return (
                        <div key={prod.id} className={`store-item-card ${prod.bestseller ? 'featured-guide' : ''}`}>
                          <div className="store-tag-row">
                            <div className="store-badge-group">
                              <span className="store-type-badge">{prod.type}</span>
                              {prod.bestseller && (
                                <span className="store-bestseller-pill">الأكثر طلباً ⭐</span>
                              )}
                            </div>
                            <span className="store-sale-pill">{curPrices.save}</span>
                          </div>

                          <h4 className="store-item-title">
                            <a href={prod.officialUrl} target="_blank" rel="noopener noreferrer" style={{ color: 'inherit', textDecoration: 'none' }}>
                              {prod.title}
                            </a>
                          </h4>
                          <p className="store-item-sub">{prod.sub}</p>

                          <div className="store-highlights-box">
                            <ul className="store-highlights-list">
                              {prod.highlights.map((h, hidx) => (
                                <li key={hidx}>
                                  <span className="check-icon">✓</span>
                                  <span>{h}</span>
                                </li>
                              ))}
                            </ul>
                          </div>

                          <div className="store-price-container">
                            <div className="store-price-current">{curPrices.current}</div>
                            <div className="store-price-original">{curPrices.original}</div>
                            <span className="store-discount-save">{curPrices.save}</span>
                          </div>

                          <div className="store-card-actions">
                            <a href={prod.officialUrl} target="_blank" rel="noopener noreferrer" className="store-item-btn">
                              <span>عرض التفاصيل والطلب من الموقع الرسمي 🌐</span>
                            </a>
                            <a
                              href={`https://wa.me/nutrishift?text=${encodeURIComponent(prod.waText)}`}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="store-item-wa-btn"
                            >
                              <span>💬 طلب فوري بالتحدث مع الطبيب عبر واتساب</span>
                            </a>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>

                {/* Upcoming Products Section */}
                <div className="store-upcoming-section" style={{ marginTop: '3.5rem' }}>
                  <div style={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', flexWrap: 'wrap', gap: '1rem', marginBottom: '1.8rem', borderTop: '1.5px dashed var(--ns-border)', paddingTop: '2.5rem' }}>
                    <div>
                      <span style={{ display: 'inline-flex', alignItems: 'center', gap: '6px', padding: '4px 12px', borderRadius: '999px', background: 'rgba(197, 155, 72, 0.15)', color: '#92400E', fontWeight: 800, fontSize: '1.25rem', marginBottom: '0.6rem' }}>
                        <span>⏳</span> <span data-ns-i18n="store_upcoming_badge">قريباً في المتجر</span>
                      </span>
                      <h3 className="card-subtitle" style={{ margin: 0, color: 'var(--ns-forest)' }} data-ns-i18n="store_upcoming_title">
                        إصدارات وأدلة رقمية قادمة
                      </h3>
                    </div>
                    <p style={{ color: 'var(--ns-text-muted)', fontSize: '1.35rem', margin: 0, maxWidth: '480px', lineHeight: 1.6 }} data-ns-i18n="store_upcoming_desc">
                      فريقنا الطبي يعمل باستمرار على إعداد وتدقيق أدلة علاجية وقوائم مبتكرة لدعم صحتك.
                    </p>
                  </div>

                  <div className="store-items-grid" id="upcomingProductsGridContainer">
                    <div className="upcoming-item-card">
                      <div className="upcoming-top-row">
                        <div className="upcoming-icon-box">🧬</div>
                        <span className="upcoming-badge">قريباً ⏳</span>
                      </div>
                      <h4 className="upcoming-item-title">دليل مقاومة الإنسولين وتكيس المبايض الشامل</h4>
                      <p className="upcoming-item-desc">بروتوكول علاجي متكامل لتنظيم الهرمونات وتنشيط الحرق ومحاربة تكيسات المبايض.</p>
                      <div className="store-highlights-box" style={{ marginBottom: '1.5rem' }}>
                        <ul className="store-highlights-list">
                          <li><span className="check-icon" style={{ color: 'var(--ns-ochre)' }}>✦</span> <span>خطة وجبات مخصصة لتثبيت مستويات السكر والإنسولين في الدم</span></li>
                          <li><span className="check-icon" style={{ color: 'var(--ns-ochre)' }}>✦</span> <span>دليل المكملات الطبيعية والأعشاب المثبتة بالأبحاث الطبية</span></li>
                          <li><span className="check-icon" style={{ color: 'var(--ns-ochre)' }}>✦</span> <span>استراتيجيات الصيام المتقطع الذكي المناسب لهرمونات المرأة</span></li>
                        </ul>
                      </div>
                      <a
                        href="https://nutri-shift.com/eg/contact?reason=التسجيل_لمنتج_رقمي&product=دليل_مقاومة_الإنسولين_وتكيس_المبايض"
                        target="_blank"
                        rel="noopener noreferrer"
                        className="upcoming-notify-btn"
                      >
                        أبلغني عندما يكون متوفراً 🔔
                      </a>
                    </div>

                    <div className="upcoming-item-card">
                      <div className="upcoming-top-row">
                        <div className="upcoming-icon-box">🥗</div>
                        <span className="upcoming-badge">قريباً ⏳</span>
                      </div>
                      <h4 className="upcoming-item-title">موسوعة 100 وجبة صحية سريعة ولذيذة</h4>
                      <p className="upcoming-item-desc">وصفات شهية بمكونات متوفرة وسعرات محسوبة بدقة بدون تعقيد أو تكلفة إضافية.</p>
                      <div className="store-highlights-box" style={{ marginBottom: '1.5rem' }}>
                        <ul className="store-highlights-list">
                          <li><span className="check-icon" style={{ color: 'var(--ns-ochre)' }}>✦</span> <span>100 وصفة سهلة التحضير في أقل من 20 دقيقة بمكونات منزلية</span></li>
                          <li><span className="check-icon" style={{ color: 'var(--ns-ochre)' }}>✦</span> <span>جدول السعرات والماكروز (بروتين، كارب، دهون) لكل وجبة</span></li>
                          <li><span className="check-icon" style={{ color: 'var(--ns-ochre)' }}>✦</span> <span>قسم مخصص للحلويات الصحية وبدائل الشوكولاتة بدون سكر</span></li>
                        </ul>
                      </div>
                      <a
                        href="https://nutri-shift.com/eg/contact?reason=التسجيل_لمنتج_رقمي&product=موسوعة_100_وجبة_صحية"
                        target="_blank"
                        rel="noopener noreferrer"
                        className="upcoming-notify-btn"
                      >
                        أبلغني عندما يكون متوفراً 🔔
                      </a>
                    </div>

                    <div className="upcoming-item-card">
                      <div className="upcoming-top-row">
                        <div className="upcoming-icon-box">📋</div>
                        <span className="upcoming-badge">قريباً ⏳</span>
                      </div>
                      <h4 className="upcoming-item-title">مفكرة تتبع العادات والمقاسات اليومية</h4>
                      <p className="upcoming-item-desc">دفتر عملي تفاعلي لتوثيق قياساتك الأسبوعية والتزامك بعادات الحرق الذكية.</p>
                      <div className="store-highlights-box" style={{ marginBottom: '1.5rem' }}>
                        <ul className="store-highlights-list">
                          <li><span className="check-icon" style={{ color: 'var(--ns-ochre)' }}>✦</span> <span>جداول تفصيلية لتوثيق مقاسات الخصر والبطن والأرداف أسبوعياً</span></li>
                          <li><span className="check-icon" style={{ color: 'var(--ns-ochre)' }}>✦</span> <span>متتبع شرب الماء، النوم الجيد، والنشاط الحركي اليومي</span></li>
                          <li><span className="check-icon" style={{ color: 'var(--ns-ochre)' }}>✦</span> <span>نظام نقاط التحفيز النفسي لمنع الانتكاس والحفاظ على الشغف</span></li>
                        </ul>
                      </div>
                      <a
                        href="https://nutri-shift.com/eg/contact?reason=التسجيل_لمنتج_رقمي&product=مفكرة_تتبع_العادات_والمقاسات"
                        target="_blank"
                        rel="noopener noreferrer"
                        className="upcoming-notify-btn"
                      >
                        أبلغني عندما يكون متوفراً 🔔
                      </a>
                    </div>
                  </div>
                </div>

              </section>

              {/* -------------------------------------------------------------
                   TAB 5: TOPICS & ARTICLES
                   ------------------------------------------------------------- */}
              <section id="tab-topics" className={`gh-portal-tab-content ${activeTab === 'topics' ? 'active' : ''}`}>
                <div className="section-title-wrap">
                  <h2 className="section-title" data-ns-i18n="topics_tab_title">الموضوعات الطبية والفيديوهات</h2>
                  <p className="section-desc" data-ns-i18n="topics_tab_desc">
                    محتوى علمي موثوق ومبسط من أطباء وأخصائيي تغذية نيوتري شيفت.
                  </p>
                </div>

                <div className="gh-dynamic-articles-wrap">
                  <h3 className="card-subtitle" data-ns-i18n="latest_articles_title">📚 أحدث المقالات الإكلينيكية المنشورة</h3>
                  <div className="gh-portal-posts-grid">
                    <article className="gh-portal-post-card">
                      <div className="post-card-content">
                        <div className="post-card-meta">
                          <span className="post-primary-tag" data-ns-i18n="fb_tag_metabolic">الغدد والأيض</span>
                          <span className="post-reading-time">4 دقائق قراءة</span>
                        </div>
                        <h4 className="post-card-title">
                          <a href="/api/auth/ghost-sso?redirect=/topics" data-ns-i18n="fb_post1_title">
                            كيف تكسر ثبات الوزن الناتج عن مقاومة الإنسولين؟
                          </a>
                        </h4>
                        <p className="post-card-excerpt" data-ns-i18n="fb_post1_desc">
                          استراتيجيات علمية لتحفيز الحرق وإعادة حساسية الخلايا للإنسولين بدون حرمان غذائي.
                        </p>
                        <a href="/api/auth/ghost-sso?redirect=/topics" className="post-read-more" data-ns-i18n="read_article_link">
                          قراءة المقال ←
                        </a>
                      </div>
                    </article>

                    <article className="gh-portal-post-card">
                      <div className="post-card-content">
                        <div className="post-card-meta">
                          <span className="post-primary-tag" data-ns-i18n="fb_tag_women">صحة المرأة</span>
                          <span className="post-reading-time">6 دقائق قراءة</span>
                        </div>
                        <h4 className="post-card-title">
                          <a href="/api/auth/ghost-sso?redirect=/topics" data-ns-i18n="fb_post2_title">
                            التشخيص الدقيق لتكيس المبايض (PCOS) وعلاجه بالتغذية
                          </a>
                        </h4>
                        <p className="post-card-excerpt" data-ns-i18n="fb_post2_desc">
                          الفروقات بين أنواع التكيس وكيف تؤثر التغذية العلاجية على انتظام التبويض والمقاسات.
                        </p>
                        <a href="/api/auth/ghost-sso?redirect=/topics" className="post-read-more" data-ns-i18n="read_article_link">
                          قراءة المقال ←
                        </a>
                      </div>
                    </article>

                    <article className="gh-portal-post-card">
                      <div className="post-card-content">
                        <div className="post-card-meta">
                          <span className="post-primary-tag">التغذية العلاجية</span>
                          <span className="post-reading-time">5 دقائق قراءة</span>
                        </div>
                        <h4 className="post-card-title">
                          <a href="/api/auth/ghost-sso?redirect=/topics">
                            خمول الغدة الدرقية وبطء الحرق: البروتوكول الغذائي المتكامل
                          </a>
                        </h4>
                        <p className="post-card-excerpt">
                          أهم العناصر الغذائية الأساسية لتحفيز نشاط هرمونات الغدة (السيلينيوم والزنك واليود).
                        </p>
                        <a href="/api/auth/ghost-sso?redirect=/topics" className="post-read-more" data-ns-i18n="read_article_link">
                          قراءة المقال ←
                        </a>
                      </div>
                    </article>
                  </div>
                </div>

              </section>

              {/* -------------------------------------------------------------
                   TAB 6: DIRECT CLINIC CONTACT
                   ------------------------------------------------------------- */}
              <section id="tab-contact" className={`gh-portal-tab-content ${activeTab === 'contact' ? 'active' : ''}`}>
                <div className="section-title-wrap">
                  <h2 className="section-title" data-ns-i18n="contact_tab_title">التواصل المباشر مع العيادة</h2>
                  <p className="section-desc" data-ns-i18n="contact_tab_desc">
                    فريقنا الطبي متاح للإجابة على استفساراتك وتوجيهك خطوة بخطوة.
                  </p>
                </div>

                <div className="gh-contact-container">
                  <div className="contact-channels-grid">
                    
                    {/* 1. Direct Clinic WhatsApp */}
                    <a
                      href="https://wa.me/nutrishift?text=مرحباً%20دكتور،%20أنا%20مشترك%20في%20بوابة%20نيوتري%20شيفت%20وأحتاج%20استشارة%20بخصوص%20خطتي"
                      target="_blank"
                      rel="noopener noreferrer"
                      className="contact-channel-card whatsapp"
                      id="erp-whatsapp-channel"
                    >
                      <div className="channel-icon-wrap whatsapp">
                        <svg width="28" height="28" viewBox="0 0 24 24" fill="currentColor">
                          <path d="M12.031 6.172c-3.181 0-5.767 2.586-5.768 5.766-.001 1.298.38 2.27 1.019 3.287l-.582 2.128 2.182-.573c.978.58 1.911.928 3.145.929 3.178 0 5.767-2.587 5.768-5.766.001-3.187-2.575-5.77-5.764-5.771zm3.392 8.244c-.144.405-.837.774-1.17.824-.312.045-.694.072-2.148-.535-1.748-.73-2.888-2.518-2.977-2.637-.088-.119-.718-.956-.718-1.822 0-.866.452-1.292.613-1.468.161-.176.353-.221.47-.221.118 0 .236.001.339.006.109.005.253-.041.396.3.144.341.488 1.189.531 1.277.043.088.072.191.014.307-.059.117-.088.191-.176.294-.088.103-.186.23-.266.309-.088.088-.18.184-.078.36.103.176.459.756 1.085 1.314.805.717 1.483.939 1.692 1.042.209.103.332.088.455-.054.123-.143.528-.616.67-.827.142-.211.285-.176.476-.103.191.074 1.21.571 1.417.674.207.103.345.154.396.242.051.088.051.512-.093.917zM12 2C6.477 2 2 6.477 2 12c0 1.891.524 3.66 1.434 5.176L2 22l4.957-1.397C8.423 21.493 10.155 22 12 22c5.523 0 10-4.477 10-10S17.523 2 12 2z" />
                        </svg>
                      </div>
                      <div className="channel-info">
                        <h3 className="channel-title" data-ns-i18n="channel_wa_title">واتساب العيادات المباشر</h3>
                        <div className="channel-handle" dir="ltr">@nutrishift</div>
                        <p className="channel-desc" data-ns-i18n="channel_wa_desc">استجابة سريعة وتواصل فوري مع الفريق الطبي الإكلينيكي خلال ساعات العمل اليومية.</p>
                      </div>
                      <div className="channel-arrow">←</div>
                    </a>

                    {/* 2. Clinic Telegram & Automated Assistant */}
                    <a
                      href="https://t.me/nutrishift_bot"
                      target="_blank"
                      rel="noopener noreferrer"
                      className="contact-channel-card telegram"
                    >
                      <div className="channel-icon-wrap telegram">
                        <svg width="28" height="28" viewBox="0 0 24 24" fill="currentColor">
                          <path d="M12 2C6.48 2 2 6.48 2 12s4.48 10 10 10 10-4.48 10-10S17.52 2 12 2zm4.64 6.8c-.15 1.58-.8 5.42-1.13 7.19-.14.75-.42 1-.68 1.03-.58.05-1.02-.38-1.58-.75-.88-.58-1.38-.94-2.23-1.5-.99-.65-.35-1.01.22-1.59.15-.15 2.71-2.48 2.76-2.69.01-.03.01-.14-.07-.19-.08-.05-.19-.02-.27 0-.12.03-1.99 1.27-5.62 3.72-.53.36-1.01.54-1.44.53-.47-.01-1.38-.27-2.06-.49-.83-.27-1.49-.42-1.43-.88.03-.24.38-.49 1.03-.75 4.04-1.76 6.74-2.92 8.09-3.48 3.85-1.6 4.65-1.88 5.17-1.89.11 0 .37.03.54.17.14.12.18.28.2.45-.02.07-.02.13-.03.2z" />
                        </svg>
                      </div>
                      <div className="channel-info">
                        <h3 className="channel-title" data-ns-i18n="channel_tg_title">تيليجرام العيادات والمتابعة</h3>
                        <div className="channel-handle" dir="ltr">@nutrishift_bot</div>
                        <p className="channel-desc" data-ns-i18n="channel_tg_desc">إشعارات الخطط، وتذكير القياسات الدورية، وتواصل مباشر مع المساعد الطبي الآلي.</p>
                      </div>
                      <div className="channel-arrow">←</div>
                    </a>

                    {/* 3. Clinic Support Email */}
                    <a href="mailto:support@nutri-shift.com" className="contact-channel-card email">
                      <div className="channel-icon-wrap email">
                        <svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                          <rect x="2" y="4" width="20" height="16" rx="3" /><path d="m22 7-8.97 5.7a1.94 1.94 0 0 1-2.06 0L2 7" />
                        </svg>
                      </div>
                      <div className="channel-info">
                        <h3 className="channel-title" data-ns-i18n="channel_mail_title">البريد الإلكتروني للعيادات</h3>
                        <div className="channel-handle" dir="ltr">support@nutri-shift.com</div>
                        <p className="channel-desc" data-ns-i18n="channel_mail_desc">لرفع نتائج الفحوصات والتحاليل الدورية بصيغة PDF، والاستفسارات الإدارية المفصلة.</p>
                      </div>
                      <div className="channel-arrow">←</div>
                    </a>

                  </div>

                  {/* Working Hours Card */}
                  <div className="clinic-hours-box">
                    <div className="hours-icon-wrap">
                      <svg width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                        <circle cx="12" cy="12" r="10" /><polyline points="12 6 12 12 16 14" />
                      </svg>
                    </div>
                    <div className="hours-info">
                      <h4 className="hours-title" data-ns-i18n="hours_box_title">مواعيد العمل والرد الطبي</h4>
                      <p className="hours-text" data-ns-i18n="hours_box_desc">يومياً من 10:00 صباحاً حتى 10:00 مساءً (بتوقيت مكة المكرمة والقاهرة).</p>
                    </div>
                  </div>
                </div>

              </section>

            </div>
          </div>
        </div>

      </main>

      {/* 3. Footer */}
      <Footer onTabChange={handleTabChange} currentLang={currentLang} />

      {/* 4. Modals */}
      <MeasurementModal
        isOpen={measurementModalOpen}
        onClose={() => setMeasurementModalOpen(false)}
        defaultHeight={latestVital?.height || 172}
        onSuccess={() => {
          setMeasurementModalOpen(false);
          window.location.reload();
        }}
      />

      <NutriAuthModal
        isOpen={authModalOpen}
        initialTab={authModalTab}
        onClose={() => setAuthModalOpen(false)}
      />

      <InvoiceReceiptModal
        isOpen={receiptModalOpen}
        invoice={selectedInvoice}
        onClose={() => {
          setReceiptModalOpen(false);
          setSelectedInvoice(null);
        }}
      />
    </>
  );
}
