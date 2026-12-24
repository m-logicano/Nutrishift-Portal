import { describe, it, expect } from 'vitest';
import { LOCALES_CONFIG, type SupportedLocale } from '../src/lib/i18n/types';
import { DICTIONARIES, getPortalTranslations } from '../src/lib/i18n/dictionaries';

describe('Localization & i18n Suite', () => {
  const supportedLocales: SupportedLocale[] = ['sa', 'eg', 'ae', 'ar', 'en'];

  it('should have correct configuration for all 5 supported locales', () => {
    supportedLocales.forEach((code) => {
      const config = LOCALES_CONFIG[code];
      expect(config).toBeDefined();
      expect(config.code).toBe(code);
      expect(config.name).toBeTruthy();
      expect(config.currency).toMatch(/SAR|EGP|AED|USD/);
      expect(config.currencySymbol).toBeTruthy();
    });

    expect(LOCALES_CONFIG.en.dir).toBe('ltr');
    expect(LOCALES_CONFIG.sa.dir).toBe('rtl');
    expect(LOCALES_CONFIG.eg.dir).toBe('rtl');
    expect(LOCALES_CONFIG.ae.dir).toBe('rtl');
    expect(LOCALES_CONFIG.ar.dir).toBe('rtl');
  });

  it('should return complete dictionaries for each supported locale', () => {
    supportedLocales.forEach((code) => {
      const dict = getPortalTranslations(code);
      expect(dict).toBeDefined();
      expect(dict.sidebar).toBeDefined();
      expect(dict.sidebar.hub).toBeTruthy();
      expect(dict.sidebar.profile).toBeTruthy();
      expect(dict.sidebar.packages).toBeTruthy();
      expect(dict.sidebar.products).toBeTruthy();
      expect(dict.sidebar.topics).toBeTruthy();
      expect(dict.sidebar.contact).toBeTruthy();
      expect(dict.sidebar.subStatusLabel).toBeTruthy();
      expect(dict.sidebar.manageAccountTitle).toBeTruthy();

      expect(dict.packagesTab).toBeDefined();
      expect(dict.packagesTab.title).toBeTruthy();
      expect(dict.packagesTab.starterName).toBeTruthy();
      expect(dict.packagesTab.vipName).toBeTruthy();
      expect(dict.packagesTab.intensiveName).toBeTruthy();
      expect(dict.packagesTab.eliteName).toBeTruthy();
      expect(dict.packagesTab.popularTierTag).toBeTruthy();
      expect(dict.packagesTab.btnSelectAndSubscribe).toBeTruthy();

      expect(dict.productsTab).toBeDefined();
      expect(dict.productsTab.title).toBeTruthy();
      expect(dict.productsTab.saveText).toBeTruthy();
      expect(dict.productsTab.upcomingTitle).toBeTruthy();
      expect(dict.productsTab.guide1Highlights.length).toBeGreaterThan(0);

      expect(dict.contactTab).toBeDefined();
      expect(dict.contactTab.waTitle).toBeTruthy();
      expect(dict.contactTab.waContactMsg).toBeTruthy();

      expect(dict.hubTab).toBeDefined();
      expect(dict.hubTab.welcomePrefix).toBeTruthy();
      expect(dict.hubTab.heroBadgeOngoing).toBeTruthy();
      expect(dict.hubTab.cardProgressTitle).toBeTruthy();
      expect(dict.hubTab.videoTitle).toBeTruthy();

      expect(dict.profileTab).toBeDefined();
      expect(dict.profileTab.title).toBeTruthy();
      expect(dict.profileTab.formTitle).toBeTruthy();
      expect(dict.profileTab.erpLabelId).toBeTruthy();

      expect(dict.topicsTab).toBeDefined();
      expect(dict.topicsTab.ghostHubBadge).toBeTruthy();
      expect(dict.topicsTab.ghostTopicsCta).toBeTruthy();
      expect(dict.topicsTab.ghostArticlesCta).toBeTruthy();
      expect(dict.topicsTab.ghostGuidesCta).toBeTruthy();

      expect(dict.authGate).toBeDefined();
      expect(dict.authGate.title).toBeTruthy();
      expect(dict.authGate.btnPasswordOrGoogle).toBeTruthy();
      expect(dict.authGate.magicSuccessMsg).toBeTruthy();
      expect(dict.reception).toBeDefined();
      expect(dict.reception?.noWorkingHours).toBeTruthy();
      expect(dict.reception?.doctorOffDay).toBeTruthy();
      expect(dict.reception?.noSlotsAvailable).toBeTruthy();
      expect(dict.reception?.deskTitle).toBeTruthy();
      expect(dict.reception?.bookNewAppointment).toBeTruthy();
      expect(dict.reception?.stepPatientTitle).toBeTruthy();
      expect(dict.reception?.confirmBookingBtn).toBeTruthy();
      expect(dict.reception?.bookingSuccessTitle).toBeTruthy();
    });
  });

  it('should have country specification ONLY in activeMember status badge, and clean natural titles', () => {
    const eg = getPortalTranslations('eg');
    const sa = getPortalTranslations('sa');
    const ae = getPortalTranslations('ae');
    const ar = getPortalTranslations('ar');
    const en = getPortalTranslations('en');

    // ONLY the status badge carries the selected country name as requested
    expect(eg.sidebar.subStatusLabel).toBe('حالة اشتراكك');
    expect(eg.sidebar.activeMember).toBe('عضوية نشطة (مصر)');

    expect(sa.sidebar.subStatusLabel).toBe('حالة الاشتراك');
    expect(sa.sidebar.activeMember).toBe('عضوية نشطة (السعودية)');

    expect(ae.sidebar.subStatusLabel).toBe('حالة الاشتراك');
    expect(ae.sidebar.activeMember).toBe('عضوية نشطة (الإمارات)');

    expect(ar.sidebar.subStatusLabel).toBe('حالة الاشتراك');
    expect(ar.sidebar.activeMember).toBe('عضوية نشطة (دولياً)');

    expect(en.sidebar.subStatusLabel).toBe('Subscription Status');
    expect(en.sidebar.activeMember).toBe('Active Member (International)');

    // Titles must be natural and clean, NOT artificially suffixed with "في مصر" or "بالمملكة"
    expect(eg.hubTab.cardEncyclopediaTitle).toBe('مقالات طبية تفيدك');
    expect(eg.hubTab.cardSuggestedGuides).toBe('أدلة ووصفات مقترحة ليك');
    expect(eg.productsTab.upcomingTitle).toBe('كتب وأدوات رقمية هتنزل قريب');
    expect(eg.contactTab.title).toBe('تواصل معانا');
    expect(eg.packagesTab.badge).toBe('إدارة المواعيد والاشتراكات');

    expect(sa.hubTab.cardEncyclopediaTitle).toBe('الموسوعة الطبية الإكلينيكية');
    expect(sa.hubTab.cardSuggestedGuides).toBe('أدلة وقوائم مختارة لك');
    expect(sa.productsTab.upcomingTitle).toBe('إصدارات وكتب وأدوات رقمية قادمة');
    expect(sa.contactTab.title).toBe('تواصل معنا');
  });

  it('should provide authentic Egyptian colloquial warmth for "eg" in tone, phrasing and questions', () => {
    const egDict = getPortalTranslations('eg');

    // Egyptian greetings and tone
    expect(egDict.sidebar.hello).toBe('أهلاً بيك،');

    // Egyptian packages terminology (authentic terms, not forced country names)
    expect(egDict.packagesTab.starterName).toBe('باقة المتابعة الأساسية وتظبيط المقاسات');
    expect(egDict.packagesTab.starterBadge).toBe('أكلات البيت وتظبيط اللبس');
    expect(egDict.packagesTab.starterFeature1).toContain('أكلات المطبخ اللي بتحبها');
    expect(egDict.packagesTab.vipBadge).toBe('الأكتر اختياراً ونتائج');
    expect(egDict.packagesTab.intensiveName).toBe('معسكر الـ 90 يوم الأيضي المكثف');

    // Egyptian Hub & measurement terms
    expect(egDict.hubTab.heroBadgeOngoing).toBe('دكاترتك متابعينك خطوة بخطوة');
    expect(egDict.hubTab.welcomePrefix).toBe('منوّر يا،');
    expect(egDict.hubTab.cardWaterTitle).toBe('شرب المية النهاردة');
    expect(egDict.hubTab.statLastWeight).toBe('آخر ميزان');
    expect(egDict.hubTab.videoTitle).toBe('بتجوع بالليل وعايز تاكل وماتلخبطش الدايت؟ الحل هنا');

    // Egyptian Profile feedback & questions
    expect(egDict.profileTab.notesPh).toContain('إيه أخبار الطاقة والشبع؟');
    expect(egDict.profileTab.successMsg).toContain('تمام! اتحفظت قياساتك');
    expect(egDict.profileTab.title).toBe('ملفي الصحي وتطور مقاساتي');

    // Egyptian Auth Gate
    expect(egDict.authGate.title).toBe('ادخل على ملفك وخطتك الغذائية');
    expect(egDict.authGate.btnPasswordOrGoogle).toBe('ادخل بكلمة السر أو حساب Google');
    expect(egDict.authGate.quoteDesc).toBe('بنصلح لخبطة الهرمونات ومقاومة الإنسولين من الجذور بأكلات بيتك وبدون حرمان، مش بنجوعك وخلاص.');
  });

  it('should provide authentic Saudi / Gulf terminology for "sa"', () => {
    const saDict = getPortalTranslations('sa');

    // Saudi greetings and tone
    expect(saDict.sidebar.hello).toBe('حيّاك الله،');

    // Saudi packages terminology
    expect(saDict.packagesTab.starterName).toBe('باقة المتابعة الأساسية');
    expect(saDict.packagesTab.starterBadge).toBe('تنسيق القوام والنزول المستدام');
    expect(saDict.packagesTab.vipBadge).toBe('الأكثر طلباً');

    // Saudi Hub terms
    expect(saDict.hubTab.welcomePrefix).toBe('حيّاك الله،');
    expect(saDict.hubTab.heroBadgeOngoing).toBe('المتابعة الطبية مستمرة');
    expect(saDict.hubTab.cardWaterTitle).toBe('شرب الماء اليومي');
    expect(saDict.hubTab.statLastWeight).toBe('الوزن الأخير');
    expect(saDict.hubTab.videoTitle).toBe('كيف تتعامل مع الجوع المسائي والطلعات المتأخرة؟');

    // Saudi Profile terms
    expect(saDict.profileTab.notesPh).toContain('العزائم والطلعات');
    expect(saDict.profileTab.successMsg).toContain('تم حفظ القياس');

    // Saudi Auth Gate
    expect(saDict.authGate.btnPasswordOrGoogle).toBe('تسجيل الدخول بكلمة المرور أو Google');
  });

  it('should distinguish clearly between "eg", "sa", and "en" on visible touchpoints', () => {
    const eg = getPortalTranslations('eg');
    const sa = getPortalTranslations('sa');
    const en = getPortalTranslations('en');

    // Greetings differ
    expect(eg.hubTab.welcomePrefix).not.toBe(sa.hubTab.welcomePrefix);
    expect(eg.hubTab.welcomePrefix).not.toBe(en.hubTab.welcomePrefix);

    // Hero notices differ by tone & dialect and do not contain hardcoded 3-day review claims
    expect(eg.hubTab.heroPlanNotice).toContain('أكلات البيت');
    expect(sa.hubTab.heroPlanNotice).toContain('وجبات المائدة');
    expect(en.hubTab.heroPlanNotice).toContain('Welcome to your clinical portal');
    expect(eg.hubTab.heroPlanNotice).not.toContain('3 أيام');
    expect(sa.hubTab.heroPlanNotice).not.toContain('3 أيام');
    expect(en.hubTab.heroPlanNotice).not.toContain('3 days');
    expect(eg.hubTab.btnManageBookings).toBe('📅 إدارة الحجز والاشتراكات');
    expect(en.hubTab.btnManageBookings).toBe('📅 Manage Bookings & Subscriptions');

    // Last weight labels differ
    expect(eg.hubTab.statLastWeight).toBe('آخر ميزان');
    expect(sa.hubTab.statLastWeight).toBe('الوزن الأخير');
    expect(en.hubTab.statLastWeight).toBe('Last Weight');

    // Water titles differ
    expect(eg.hubTab.cardWaterTitle).toBe('شرب المية النهاردة');
    expect(sa.hubTab.cardWaterTitle).toBe('شرب الماء اليومي');
    expect(en.hubTab.cardWaterTitle).toBe('Daily Hydration');

    // Package titles differ
    expect(eg.packagesTab.starterName).toBe('باقة المتابعة الأساسية وتظبيط المقاسات');
    expect(sa.packagesTab.starterName).toBe('باقة المتابعة الأساسية');
    expect(en.packagesTab.starterName).toBe('Essential Care Plan');
  });

  it('should fallback gracefully to sa for unknown locale', () => {
    const fallback = getPortalTranslations('unknown_locale' as Parameters<typeof getPortalTranslations>[0]);
    expect(fallback).toBe(DICTIONARIES.sa);
  });
});
