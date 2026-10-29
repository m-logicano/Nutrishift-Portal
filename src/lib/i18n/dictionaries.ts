import { SupportedLocale } from './types';

export interface PortalTopicArticle {
  id: string;
  title: string;
  excerpt: string;
  readTime: string;
  tag: string;
  slug: string;
}

export interface PortalTranslations {
  sidebar: {
    hub: string;
    profile: string;
    packages: string;
    products: string;
    topics: string;
    contact: string;
    demoMode: string;
    demoExit: string;
    hello: string;
    activeMember: string;
    guestUser: string;
    signOut: string;
    signIn: string;
    openAccount: string;
    brandTagline: string;
  };
  packagesTab: {
    badge: string;
    title: string;
    desc: string;
    activePlanPill: string;
    activePlanDefaultName: string;
    activePlanDefaultDesc: string;
    msgDoctor: string;
    manageUpgrade: string;
    choosePlan: string;
    starterName: string;
    starterPeriod: string;
    starterFeature1: string;
    starterFeature2: string;
    starterFeature3: string;
    starterFeature4: string;
    vipName: string;
    vipBadge: string;
    vipPeriod: string;
    vipFeature1: string;
    vipFeature2: string;
    vipFeature3: string;
    vipFeature4: string;
    vipFeature5: string;
    vipFeature6: string;
    intensiveName: string;
    intensiveBadge: string;
    intensivePeriod: string;
    intensiveFeature1: string;
    intensiveFeature2: string;
    intensiveFeature3: string;
    intensiveFeature4: string;
    intensiveFeature5: string;
  };
  productsTab: {
    title: string;
    desc: string;
    downloadGuide: string;
    pages: string;
    rating: string;
    categoryClinical: string;
    categoryProtocols: string;
    categoryApplied: string;
    categorySupplements: string;
    guide1Title: string;
    guide1Desc: string;
    guide2Title: string;
    guide2Desc: string;
    guide3Title: string;
    guide3Desc: string;
    guide4Title: string;
    guide4Desc: string;
    badgeMostPopular: string;
  };
  contactTab: {
    title: string;
    desc: string;
    waTitle: string;
    waDesc: string;
    waBtn: string;
    tgTitle: string;
    tgDesc: string;
    tgBtn: string;
    mailTitle: string;
    mailDesc: string;
    hoursTitle: string;
    hoursDesc: string;
  };
  hubTab: {
    welcomePrefix: string;
    welcomeSubtitle: string;
    statusActive: string;
    statusGuest: string;
    latestBmi: string;
    waistRatio: string;
    metabolicState: string;
    viewFullProfile: string;
    recentPrescriptions: string;
    activeClinicalPlan: string;
    cardWeightTitle: string;
    cardWeightGoal: string;
    cardWaterTitle: string;
    cardWaterUnit: string;
    cardWaterCupsSuffix: string;
    addCupBtn: string;
    resetWaterBtn: string;
    cardCaloriesTitle: string;
    cardCaloriesUnit: string;
    cardProtein: string;
    cardFat: string;
    cardCarb: string;
    cardMetabolicTitle: string;
    cardMetabolicVal: string;
    cardFastingLabel: string;
    cardFastingVal: string;
    appointmentTitle: string;
    appointmentSubtitle: string;
    doctorLabel: string;
    doctorVal: string;
    appointmentDateLabel: string;
    appointmentDateVal: string;
    rescheduleBtn: string;
    guidesBoxTitle: string;
    guidesBoxSubtitle: string;
    viewAllGuidesBtn: string;
    guideItem1Title: string;
    guideItem1Desc: string;
    guideItem2Title: string;
    guideItem2Desc: string;
    openBtn: string;
    readBtn: string;
  };
  profileTab: {
    title: string;
    desc: string;
    formTitle: string;
    weightLabel: string;
    weightPh: string;
    waistLabel: string;
    waistPh: string;
    glucoseLabel: string;
    glucosePh: string;
    notesLabel: string;
    notesPh: string;
    submitBtn: string;
    successMsg: string;
    historyTitle: string;
    thDate: string;
    thWeight: string;
    thWaist: string;
    thGlucose: string;
    thNotes: string;
    defaultNote: string;
  };
  topicsTab: {
    title: string;
    desc: string;
    searchPh: string;
    readMoreBtn: string;
    articles: PortalTopicArticle[];
  };
  authGate: {
    badge: string;
    title: string;
    desc: string;
    emailPlaceholder: string;
    sendLinkBtn: string;
    noAccount: string;
    createAccountBtn: string;
    exploreDemoBtn: string;
    featuresDiagnosis: string;
    featuresDiagnosisDesc: string;
  };
}

const baseTopicsAr: PortalTopicArticle[] = [
  {
    id: '1',
    title: 'لماذا يفشل حساب السعرات التقليدي مع مرضى مقاومة الأنسولين؟',
    excerpt: 'تأثير هرمونات الشبع وحرق الدهون في التحكم بمعدل الأيض الأساسي (BMR) بغض النظر عن عجز السعرات الحسابي.',
    readTime: '6 دقائق قراءة',
    tag: 'مقاومة الأنسولين',
    slug: '/insulin-resistance-calories-myth/',
  },
  {
    id: '2',
    title: 'بروتوكول التعامل مع ثبات الوزن الهرموني (Weight Loss Plateau)',
    excerpt: 'الخطوات الإكلينيكية لإعادة ضبط إشارات هرمون الليبتين والغدة الدرقية عند توقف النزول لأكثر من أسبوعين.',
    readTime: '8 دقائق قراءة',
    tag: 'ثبات الوزن',
    slug: '/weight-loss-plateau-protocol/',
  },
  {
    id: '3',
    title: 'الكبد الدهني غير الكحولي (NAFLD): كيف تعكسه بتغيير بسيط في غذائك؟',
    excerpt: 'أحدث التوصيات الإكلينيكية لإزالة تراكم الدهون الثلاثية من خلايا الكبد وتخفيض إنزيمات ALT و AST.',
    readTime: '7 دقائق قراءة',
    tag: 'صحة الكبد',
    slug: '/fatty-liver-reversal-guide/',
  },
  {
    id: '4',
    title: 'التحاليل الدورية الأساسية التي يجب أن يجريها كل متبع لنظام غذائي',
    excerpt: 'قائمة بالفحوصات الأيضية (HOMA-IR, Lipid Profile, TSH, Ferritin) لتحديد خطتك بدقة إكلينيكية.',
    readTime: '5 دقائق قراءة',
    tag: 'فحوصات وتحاليل',
    slug: '/essential-metabolic-lab-tests/',
  },
];

const baseProfileAr = {
  title: 'ملفي الصحي وتطور القياسات',
  desc: 'سجّل أسبوعياً قياسات الوزن ومحيط الخصر وسكر الصائم لمتابعة كفاءة الحرق ومقاومة الأنسولين.',
  formTitle: 'تسجيل قياس جديد',
  weightLabel: 'الوزن بالكيلوجرام (كجم)*',
  weightPh: 'مثال: 78.5',
  waistLabel: 'محيط الخصر (سم)*',
  waistPh: 'مثال: 88.0',
  glucoseLabel: 'سكر الصائم (اختياري - mg/dL)',
  glucosePh: 'مثال: 95',
  notesLabel: 'ملاحظات أو أعراض هذا الأسبوع',
  notesPh: 'كيف كان مستوى الطاقة والشبع؟ هل واجهت أي صعوبات؟',
  submitBtn: '💾 حفظ وإرسال القياس للطبيب',
  successMsg: '✓ تم حفظ القياس وإرساله لسجلك الطبي في العيادة بنجاح!',
  historyTitle: 'سجل القياسات السابقة',
  thDate: 'التاريخ',
  thWeight: 'الوزن (كجم)',
  thWaist: 'الخصر (سم)',
  thGlucose: 'السكر (mg/dL)',
  thNotes: 'ملاحظات المتابعة',
  defaultNote: 'تسجيل دوري عبر البوابة',
};

const saTranslations: PortalTranslations = {
  sidebar: {
    hub: 'لوحة التحكم (الملخص)',
    profile: 'ملفي وتقدمي',
    packages: 'الاشتراكات',
    products: 'المتجر',
    topics: 'الموضوعات الطبية',
    contact: 'تواصل معنا',
    demoMode: 'وضع المعاينة (Demo Mode)',
    demoExit: 'خروج',
    hello: 'مرحباً،',
    activeMember: 'عضوية نشطة (السعودية)',
    guestUser: 'زائر محترم',
    signOut: 'تسجيل الخروج',
    signIn: 'تسجيل الدخول',
    openAccount: 'فتح حساب جديد',
    brandTagline: 'بوابة المشتركين - السعودية',
  },
  packagesTab: {
    badge: 'خطط ورعاية إكلينيكية مخصصة بالمملكة',
    title: 'اختر باقة العلاج الأنسب لأهدافك الصحية',
    desc: 'جميع باقاتنا تشمل إشرافاً طبياً مباشراً وتفصيلاً دقيقاً لنمط حياتك بالمملكة والأطعمة المتوفرة بالسوق السعودي.',
    activePlanPill: '✓ خطتك الحالية النشطة',
    activePlanDefaultName: 'عضوية المتابعة الأساسية',
    activePlanDefaultDesc: 'حسابك معتمد في قاعدة بيانات عيادات نيوتري شيفت بالسعودية.',
    msgDoctor: 'مراسلة الطبيب المعالج',
    manageUpgrade: 'ترقية الباقة وتجديد الاشتراك',
    choosePlan: 'اشترك الآن في الباقة',
    starterName: 'باقة المتابعة الأساسية',
    starterPeriod: 'شهرياً',
    starterFeature1: 'خطة تغذية علاجية مخصصة حسب تحاليلك وأسلوب حياتك بالسعودية',
    starterFeature2: 'متابعة أسبوعية دقيقة للوزن ومقاس الخصر عبر البوابة',
    starterFeature3: 'الوصول لقوائم التسوق بالأغذية والبدائل بالماركت السعودي',
    starterFeature4: 'دعم واستفسارات أسبوعية عبر منصة المشتركين',
    vipName: 'باقة الرعاية الشاملة VIP 🌟',
    vipBadge: 'الأكثر اختياراً بالمملكة',
    vipPeriod: 'شهرياً',
    vipFeature1: 'جميع مزايا الباقة الأساسية',
    vipFeature2: 'متابعة يومية مباشرة مع أطباء العيادة عبر واتساب مخصص',
    vipFeature3: 'تعديل فوري للبروتوكول عند العزائم أو السفر أو ثبات الوزن',
    vipFeature4: 'جلسة استشارة فيديو نصف شهرية مع استشاري التغذية',
    vipFeature5: 'قراءة دورية لتحاليل السكر التراكمي، الغدة، ومقاومة الأنسولين',
    vipFeature6: 'تحميل فوري لكافة الأدلة والكتيبات العلاجية مجاناً',
    intensiveName: 'المعسكر الأيضي المكثف (90 يوماً)',
    intensiveBadge: 'تحول جذري شامل',
    intensivePeriod: 'لمدة 3 أشهر كاملة',
    intensiveFeature1: 'برنامج مكثف لعكس مقاومة الأنسولين وإعادة ضبط الحرق الأيضي',
    intensiveFeature2: 'إشراف استشاري فردي مستمر طوال فترة المعسكر',
    intensiveFeature3: 'مراقبة هرمونية وأيضية متواصلة للطاقة وسكر الدم',
    intensiveFeature4: 'دعم طبي مخصص 7 أيام في الأسبوع',
    intensiveFeature5: 'عضوية دائمة في مجتمع NutriShift النخبوي',
  },
  productsTab: {
    title: 'مكتبة الأدلة الرقمية والكتب الإكلينيكية',
    desc: 'أدلة إكلينيكية أعدها فريق NutriShift الطبي لتساعدك على التطبيق العملي اليومي بالمملكة.',
    downloadGuide: 'تحميل وقراءة الدليل',
    pages: 'صفحة',
    rating: 'تقييم',
    categoryClinical: 'أدلة إكلينيكية',
    categoryProtocols: 'بروتوكولات علاجية',
    categoryApplied: 'أدلة تطبيقية',
    categorySupplements: 'المكملات والعقاقير',
    guide1Title: 'دليل المائدة الخليجية والسعودية المتوازنة (50 وجبة علاجية)',
    guide1Desc: 'كتيب إكلينيكي مفصل بالجرامات والماكروز يضم الأكلات السعودية والخليجية المحبوبة بأسلوب علاجي يخفض مقاومة الأنسولين.',
    guide2Title: 'بروتوكول عكس مقاومة الأنسولين والكبد الدهني',
    guide2Desc: 'خارطة طريق طبية خطوة بخطوة لاستعادة حساسية الأنسولين بدون تجويع أو هبوط طاقة.',
    guide3Title: 'دليل الصيام المتقطع الإكلينيكي وجداول الـ Meal Prep',
    guide3Desc: 'كيف تختار نظام الصيام المناسب لنمط دوامك وحياتك بالمملكة مع جداول تحضير وجبات سريعة.',
    guide4Title: 'الدليل الصيدلاني للمكملات وفيتامينات الأيض بالصيدليات السعودية',
    guide4Desc: 'المكملات المتوفرة محلياً والجرعات المثبتة علمياً والمكملات التي يجب تجنبها لتوفير أموالك.',
    badgeMostPopular: 'الأكثر تحميلاً بالسعودية',
  },
  contactTab: {
    title: 'التواصل المباشر مع عيادات السعودية',
    desc: 'فريقنا الطبي مستعد للإجابة على استفساراتك ومتابعة خطتك خطوة بخطوة.',
    waTitle: 'واتساب العيادات المباشر بالمملكة',
    waDesc: 'رد سريع وتواصل فوري مع أطباء العيادة طوال ساعات العمل اليومية.',
    waBtn: 'محادثة الطبيب عبر واتساب 🟢',
    tgTitle: 'بوت المتابعة عبر تيليجرام',
    tgDesc: 'تحديثات البروتوكول وتذكير القياسات الدورية والتنبيهات الطبية.',
    tgBtn: 'فتح بوت تيليجرام ✈️',
    mailTitle: 'البريد الإلكتروني للعيادات',
    mailDesc: 'لإرسال ملفات التحاليل المخبرية والتقارير الطبية بصيغة PDF.',
    hoursTitle: 'ساعات العمل والدعم الطبي',
    hoursDesc: 'يومياً من 10:00 صباحاً حتى 10:00 مساءً (بتوقيت مكة المكرمة).',
  },
  hubTab: {
    welcomePrefix: 'مرحباً بك مجدداً دكتور/أستاذ',
    welcomeSubtitle: 'ملخص مؤشراتك الحيوية وخطتك العلاجية النشطة اليوم بالسعودية',
    statusActive: 'عضوية نشطة بالسعودية',
    statusGuest: 'وضع المعاينة',
    latestBmi: 'مؤشر كتلة الجسم (BMI)',
    waistRatio: 'نسبة الخصر إلى الطول',
    metabolicState: 'الحالة الأيضية العامة',
    viewFullProfile: 'عرض الملف وقياسات المتابعة ←',
    recentPrescriptions: 'التوصيات الطبية الأخيرة',
    activeClinicalPlan: 'الخطة الغذائية الحالية',
    cardWeightTitle: 'الوزن الحالي',
    cardWeightGoal: 'الهدف المستهدف:',
    cardWaterTitle: 'شرب الماء اليومي',
    cardWaterUnit: 'لتر',
    cardWaterCupsSuffix: 'أكواب',
    addCupBtn: '+كوب (250ml)',
    resetWaterBtn: 'تصفير',
    cardCaloriesTitle: 'السعرات المستهدفة',
    cardCaloriesUnit: 'سعرة / يوم',
    cardProtein: 'بروتين:',
    cardFat: 'دهون:',
    cardCarb: 'كارب:',
    cardMetabolicTitle: 'النمط الأيضي',
    cardMetabolicVal: 'مرونة أيضية عالية',
    cardFastingLabel: 'صيام متقطع:',
    cardFastingVal: '16/8 ساعات',
    appointmentTitle: 'الموعد والاستشارة القادمة',
    appointmentSubtitle: 'متابعة تحليل مقاومة الأنسولين ونسب الحرق بالمملكة',
    doctorLabel: 'الطبيب المعالج:',
    doctorVal: 'د. محمود & الفريق الإكلينيكي',
    appointmentDateLabel: 'الموعد:',
    appointmentDateVal: 'الخميس القادم • الساعة 8:00 مساءً (توقيت مكة)',
    rescheduleBtn: 'إعادة جدولة أو إرسال استفسار مسبق',
    guidesBoxTitle: 'الأدلة الإكلينيكية المعتمدة',
    guidesBoxSubtitle: 'كتيبات وقوائم طعام سعودية وخليجية مخصصة لحالتك',
    viewAllGuidesBtn: 'عرض الكل',
    guideItem1Title: 'دليل المائدة الخليجية والسعودية المتوازنة (50 وجبة)',
    guideItem1Desc: 'حسابات دقيقة للماكروز والمؤشر الجلايسيمي للمطبخ السعودي',
    guideItem2Title: 'بروتوكول كسر ثبات الوزن وعلاج خمول الحرق الأيضي',
    guideItem2Desc: 'إعادة ضبط هرمونات الليبتين والغدة الدرقية',
    openBtn: 'فتح',
    readBtn: 'قراءة',
  },
  profileTab: baseProfileAr,
  topicsTab: {
    title: 'الموسوعة الطبية الإكلينيكية',
    desc: 'مقالات وأبحاث طبية مدققة ومبسطة لمساعدتك في فهم لغة جسدك وإشاراته الأيضية بالمملكة.',
    searchPh: 'ابحث في الموضوعات، مثل: الأنسولين، الغدة، ثبات الوزن...',
    readMoreBtn: 'قراءة المقال الطبي بالكامل ←',
    articles: baseTopicsAr,
  },
  authGate: {
    badge: 'بوابة المشتركين الرسمية - المملكة العربية السعودية',
    title: 'سجّل دخولك للوصول إلى خطتك العلاجية',
    desc: 'متابعة قياساتك الأسبوعية، التواصل المباشر مع أطبائك، والوصول الفوري لكافة أدلة التغذية العلاجية.',
    emailPlaceholder: 'أدخل بريدك الإلكتروني...',
    sendLinkBtn: 'إرسال رابط الدخول السريع',
    noAccount: 'ليس لديك حساب بعد؟',
    createAccountBtn: 'فتح حساب جديد',
    exploreDemoBtn: 'استكشاف واجهة المشترك (وضع المعاينة)',
    featuresDiagnosis: 'التشخيص أولاً',
    featuresDiagnosisDesc: 'نعالج الجذور الهرمونية والأيضية ولا نكتفي بالأعراض السطحية.',
  },
};

const egTranslations: PortalTranslations = {
  ...saTranslations,
  sidebar: {
    ...saTranslations.sidebar,
    activeMember: 'عضوية نشطة (مصر)',
    brandTagline: 'بوابة المشتركين - مصر',
  },
  packagesTab: {
    badge: 'خطط ورعاية إكلينيكية متخصصة في مصر',
    title: 'اختر باقة العلاج الأنسب لأهدافك الصحية',
    desc: 'جميع باقاتنا تشمل إشرافاً طبياً مباشراً وتفصيلاً دقيقاً للاحتياجات الأيضية بأكلات البيت المصري بدون حرمان.',
    activePlanPill: '✓ خطتك الحالية النشطة',
    activePlanDefaultName: 'عضوية المتابعة الأساسية',
    activePlanDefaultDesc: 'حسابك معتمد في قاعدة بيانات عيادات نيوتري شيفت بمصر.',
    msgDoctor: 'مراسلة الطبيب المعالج',
    manageUpgrade: 'ترقية الباقة وتجديد الاشتراك',
    choosePlan: 'اشترك الآن في الباقة',
    starterName: 'باقة المتابعة الأساسية',
    starterPeriod: 'شهرياً',
    starterFeature1: 'خطة تغذية علاجية مخصصة حسب تحاليلك بأكلات المطبخ المصري',
    starterFeature2: 'متابعة أسبوعية دقيقة للوزن ومقاس الخصر عبر البوابة',
    starterFeature3: 'الوصول الكامل لمكتبة الوصفات والأدلة المصرية',
    starterFeature4: 'دعم واستفسارات أسبوعية عبر منصة المشتركين',
    vipName: 'باقة الرعاية الشاملة VIP 🌟',
    vipBadge: 'الأكثر اختياراً بمصر',
    vipPeriod: 'شهرياً',
    vipFeature1: 'كل مزايا الباقة الأساسية',
    vipFeature2: 'متابعة يومية مباشرة مع أطباء العيادة عبر واتساب',
    vipFeature3: 'إعادة تصميم الخطة فوراً عند حدوث أي ثبات وزن أو عزومات',
    vipFeature4: 'جلسة استشارة فيديو دورية نصف شهرية مع استشاري التغذية',
    vipFeature5: 'تحليل دوري لنتائج فحص مقاومة الأنسولين والغدة والدهون',
    vipFeature6: 'تحميل مجاني لجميع الأدلة الرقمية والكتب الإكلينيكية المصرية',
    intensiveName: 'المعسكر الأيضي المكثف (90 يوماً)',
    intensiveBadge: 'تحول جذري شامل',
    intensivePeriod: 'لمدة 3 أشهر كاملة',
    intensiveFeature1: 'برنامج مكثف لكسر مقاومة الأنسولين وتنشيط الحرق',
    intensiveFeature2: 'جلسات فردية مع استشاري التغذية العلاجية طوال المعسكر',
    intensiveFeature3: 'مراقبة مستمرة لمستويات سكر الدم والطاقة',
    intensiveFeature4: 'ضمان التزام ومتابعة طبية دقيقة 7 أيام بالأسبوع',
    intensiveFeature5: 'عضوية دائمة في مجتمع NutriShift النخبوي',
  },
  productsTab: {
    title: 'مكتبة الأدلة الرقمية والكتب الإكلينيكية',
    desc: 'أدلة علمية مبسطة أعدها فريق NutriShift الطبي لتساعدك على التطبيق العملي اليومي بأكلات البيت المصري.',
    downloadGuide: 'تحميل وقراءة الدليل',
    pages: 'صفحة',
    rating: 'تقييم',
    categoryClinical: 'أدلة إكلينيكية',
    categoryProtocols: 'بروتوكولات علاجية',
    categoryApplied: 'أدلة تطبيقية',
    categorySupplements: 'المكملات والعقاقير',
    guide1Title: 'دليل الوجبات المصرية الأيضية (50 وجبة مختارة للرجل المصري)',
    guide1Desc: 'كتيب إكلينيكي مفصل بالجرامات والماكروز يضم أكلات البيت المصري المحبوبة بأسلوب علاجي يخفض مقاومة الأنسولين.',
    guide2Title: 'بروتوكول عكس مقاومة الأنسولين والكبد الدهني',
    guide2Desc: 'خارطة طريق طبية خطوة بخطوة لاستعادة حساسية الأنسولين بدون تجويع أو هبوط طاقة.',
    guide3Title: 'دليل الصيام المتقطع الإكلينيكي وجداول الـ Meal Prep',
    guide3Desc: 'كيف تختار نظام الصيام المناسب لروتين يومك مع جداول تسوق وتحضير وجبات اقتصادية وذكية بمصر.',
    guide4Title: 'الدليل الصيدلاني للمكملات وفيتامينات الأيض بالصيدليات المصرية',
    guide4Desc: 'المكملات التي تحتاجها فعلاً والبدائل الاقتصادية المتاحة محلياً لتوفير أموالك.',
    badgeMostPopular: 'الأكثر تحميلاً بمصر',
  },
  contactTab: {
    title: 'التواصل المباشر مع عيادات مصر',
    desc: 'فريقنا الطبي مستعد للإجابة على استفساراتك ومتابعة خطتك خطوة بخطوة.',
    waTitle: 'واتساب عيادات مصر المباشر',
    waDesc: 'رد سريع وتواصل مباشر مع أطباء العيادة طوال ساعات العمل اليومية.',
    waBtn: 'محادثة الطبيب عبر واتساب 🟢',
    tgTitle: 'بوت المتابعة عبر تيليجرام',
    tgDesc: 'تحديثات البروتوكول وتذكير القياسات الدورية والتنبيهات الطبية.',
    tgBtn: 'فتح بوت تيليجرام ✈️',
    mailTitle: 'البريد الإلكتروني للعيادات',
    mailDesc: 'لإرسال ملفات التحاليل المعملية والتقارير الطبية بصيغة PDF.',
    hoursTitle: 'ساعات العمل والدعم الطبي',
    hoursDesc: 'يومياً من 10:00 صباحاً حتى 10:00 مساءً (بتوقيت القاهرة).',
  },
  hubTab: {
    ...saTranslations.hubTab,
    welcomeSubtitle: 'ملخص مؤشراتك الحيوية وخطتك العلاجية النشطة اليوم بمصر',
    statusActive: 'عضوية نشطة بمصر',
    appointmentDateVal: 'الخميس القادم • الساعة 7:00 مساءً (بتوقيت القاهرة)',
    guidesBoxSubtitle: 'كتيبات وقوائم طعام مصرية مخصصة لحالتك',
    guideItem1Title: 'دليل الوجبات المصرية الأيضية (50 وجبة)',
    guideItem1Desc: 'حسابات دقيقة للماكروز والمؤشر الجلايسيمي بأكلات البيت المصري',
  },
  profileTab: baseProfileAr,
  topicsTab: {
    ...saTranslations.topicsTab,
    desc: 'مقالات وأبحاث طبية مدققة ومبسطة لمساعدتك في فهم لغة جسدك وإشاراته الأيضية بمصر.',
  },
  authGate: {
    ...saTranslations.authGate,
    badge: 'بوابة المشتركين الرسمية - جمهورية مصر العربية',
  },
};

const aeTranslations: PortalTranslations = {
  ...saTranslations,
  sidebar: {
    ...saTranslations.sidebar,
    activeMember: 'عضوية نشطة (الإمارات)',
    brandTagline: 'بوابة المشتركين - الإمارات',
  },
  packagesTab: {
    ...saTranslations.packagesTab,
    badge: 'خطط ورعاية إكلينيكية متقدمة بالإمارات',
    desc: 'جميع باقاتنا تشمل إشرافاً طبياً مباشراً وتفصيلاً دقيقاً للاحتياجات الأيضية ونمط الحياة العصري بدولة الإمارات.',
    activePlanDefaultDesc: 'حسابك معتمد في قاعدة بيانات عيادات نيوتري شيفت بدولة الإمارات.',
    starterFeature1: 'خطة تغذية علاجية مخصصة حسب تحاليلك وأسلوب حياتك بالإمارات',
    starterFeature3: 'الوصول لقوائم التسوق بالأغذية والبدائل بالماركت الإماراتي',
    vipBadge: 'الأكثر اختياراً بالإمارات',
  },
  productsTab: {
    ...saTranslations.productsTab,
    desc: 'أدلة إكلينيكية أعدها فريق NutriShift الطبي لتساعدك على التطبيق العملي اليومي بدولة الإمارات.',
    guide1Title: 'دليل المائدة الخليجية والإماراتية المتوازنة (50 وجبة علاجية)',
    guide4Title: 'الدليل الصيدلاني للمكملات وفيتامينات الأيض بالصيدليات الإماراتية',
    badgeMostPopular: 'الأكثر تحميلاً بالإمارات',
  },
  contactTab: {
    ...saTranslations.contactTab,
    title: 'التواصل المباشر مع عيادات الإمارات',
    waTitle: 'واتساب عيادات الإمارات المباشر',
    hoursDesc: 'يومياً من 11:00 صباحاً حتى 11:00 مساءً (بتوقيت دولة الإمارات).',
  },
  hubTab: {
    ...saTranslations.hubTab,
    welcomeSubtitle: 'ملخص مؤشراتك الحيوية وخطتك العلاجية النشطة اليوم بالإمارات',
    statusActive: 'عضوية نشطة بالإمارات',
    appointmentDateVal: 'الخميس القادم • الساعة 9:00 مساءً (بتوقيت الإمارات)',
    guidesBoxSubtitle: 'كتيبات وقوائم طعام إماراتية وخليجية مخصصة لحالتك',
    guideItem1Title: 'دليل المائدة الخليجية والإماراتية المتوازنة',
  },
  profileTab: baseProfileAr,
  topicsTab: saTranslations.topicsTab,
  authGate: {
    ...saTranslations.authGate,
    badge: 'بوابة المشتركين الرسمية - دولة الإمارات العربية المتحدة',
  },
};

const arTranslations: PortalTranslations = {
  sidebar: {
    hub: 'لوحة التحكم (الملخص)',
    profile: 'ملفي وتقدمي',
    packages: 'الاشتراكات',
    products: 'المتجر',
    topics: 'الموضوعات الطبية',
    contact: 'تواصل معنا',
    demoMode: 'وضع المعاينة (Demo Mode)',
    demoExit: 'خروج',
    hello: 'مرحباً،',
    activeMember: 'عضوية نشطة (دولياً)',
    guestUser: 'زائر محترم',
    signOut: 'تسجيل الخروج',
    signIn: 'تسجيل الدخول',
    openAccount: 'فتح حساب جديد',
    brandTagline: 'بوابة المشتركين',
  },
  packagesTab: {
    badge: 'خطط ورعاية إكلينيكية دولية متخصصة',
    title: 'اختر باقة العلاج الأنسب لأهدافك الصحية',
    desc: 'جميع باقاتنا تشمل إشرافاً طبياً مباشراً وتفصيلاً دقيقاً للاحتياجات الأيضية الفردية (الدفع بالدولار الأمريكي USD).',
    activePlanPill: '✓ خطتك الحالية النشطة',
    activePlanDefaultName: 'عضوية المتابعة الأساسية',
    activePlanDefaultDesc: 'حسابك معتمد في قاعدة بيانات عيادات نيوتري شيفت الدولية.',
    msgDoctor: 'مراسلة الطبيب المعالج',
    manageUpgrade: 'ترقية الباقة وتجديد الاشتراك',
    choosePlan: 'اشترك الآن في الباقة (USD)',
    starterName: 'باقة المتابعة الأساسية',
    starterPeriod: 'شهرياً',
    starterFeature1: 'خطة تغذية علاجية مخصصة حسب تحاليلك ونمط حياتك',
    starterFeature2: 'متابعة أسبوعية دقيقة للوزن ومقاس الخصر عبر البوابة',
    starterFeature3: 'الوصول الكامل لمكتبة الوصفات والأدلة الرقمية الدولية',
    starterFeature4: 'دعم واستفسارات أسبوعية عبر منصة المشتركين',
    vipName: 'باقة الرعاية الشاملة VIP 🌟',
    vipBadge: 'الأكثر اختياراً ونتائج',
    vipPeriod: 'شهرياً',
    vipFeature1: 'كل مزايا الباقة الأساسية',
    vipFeature2: 'متابعة يومية مباشرة مع أطباء العيادة عبر واتساب',
    vipFeature3: 'إعادة تصميم الخطة فوراً عند حدوث أي ثبات وزن أو سفر',
    vipFeature4: 'جلسة استشارة فيديو دورية نصف شهرية مع استشاري التغذية',
    vipFeature5: 'تحليل دوري لنتائج فحص مقاومة الأنسولين والغدة والدهون',
    vipFeature6: 'تحميل مجاني لجميع الأدلة الرقمية والكتب الإكلينيكية',
    intensiveName: 'المعسكر الأيضي المكثف (90 يوماً)',
    intensiveBadge: 'تحول جذري شامل',
    intensivePeriod: 'لمدة 3 أشهر كاملة',
    intensiveFeature1: 'برنامج مكثف لكسر مقاومة الأنسولين وتنشيط الحرق الأيضي',
    intensiveFeature2: 'جلسات فردية مع استشاري التغذية العلاجية طوال المعسكر',
    intensiveFeature3: 'مراقبة مستمرة لمستويات سكر الدم والطاقة',
    intensiveFeature4: 'ضمان التزام ومتابعة طبية دقيقة 7 أيام بالأسبوع',
    intensiveFeature5: 'عضوية دائمة في مجتمع NutriShift النخبوي',
  },
  productsTab: {
    title: 'مكتبة الأدلة الرقمية والكتب الإكلينيكية',
    desc: 'أدلة علمية مبسطة أعدها فريق NutriShift الطبي لتساعدك على التطبيق العملي اليومي لنمط حياتك الصحي.',
    downloadGuide: 'تحميل وقراءة الدليل',
    pages: 'صفحة',
    rating: 'تقييم',
    categoryClinical: 'أدلة إكلينيكية',
    categoryProtocols: 'بروتوكولات علاجية',
    categoryApplied: 'أدلة تطبيقية',
    categorySupplements: 'المكملات والعقاقير',
    guide1Title: 'دليل الوجبات الأيضية المتوازنة (50 وجبة علاجية مختارة)',
    guide1Desc: 'كتيب إكلينيكي مفصل بالجرامات والماكروز يضم أكلات عربية محبوبة بأسلوب علاجي يخفض مقاومة الأنسولين.',
    guide2Title: 'بروتوكول عكس مقاومة الأنسولين والكبد الدهني',
    guide2Desc: 'خارطة طريق طبية خطوة بخطوة لاستعادة حساسية الأنسولين بدون تجويع أو هبوط طاقة.',
    guide3Title: 'دليل الصيام المتقطع الإكلينيكي وجداول الـ Meal Prep',
    guide3Desc: 'كيف تختار نظام الصيام المناسب لنمط حياتك مع جداول تسوق وتحضير وجبات ذكية.',
    guide4Title: 'الدليل الصيدلاني للمكملات الغذائية وفيتامينات الأيض',
    guide4Desc: 'المكملات التي تحتاجها فعلاً والجرعات المثبتة علمياً لتوفير أموالك وتجنب المنتجات غير الفعالة.',
    badgeMostPopular: 'الأكثر تحميلاً',
  },
  contactTab: {
    title: 'التواصل المباشر مع العيادات',
    desc: 'فريقنا الطبي متاح لخدمتك ومتابعة خطتك أينما كنت حول العالم.',
    waTitle: 'واتساب الدعم الطبي الدولي',
    waDesc: 'رد سريع وتواصل مباشر مع أطباء العيادة طوال ساعات العمل اليومية.',
    waBtn: 'محادثة الطبيب عبر واتساب 🟢',
    tgTitle: 'بوت المتابعة عبر تيليجرام',
    tgDesc: 'تحديثات البروتوكول وتذكير القياسات الدورية والتنبيهات الطبية.',
    tgBtn: 'فتح بوت تيليجرام ✈️',
    mailTitle: 'البريد الإلكتروني للعيادات',
    mailDesc: 'لإرسال ملفات التحاليل المعملية والتقارير الطبية بصيغة PDF.',
    hoursTitle: 'ساعات العمل والدعم الطبي',
    hoursDesc: 'يومياً من 10:00 صباحاً حتى 10:00 مساءً (بتوقيت مكة والقاهرة).',
  },
  hubTab: {
    ...saTranslations.hubTab,
    welcomeSubtitle: 'ملخص مؤشراتك الحيوية وخطتك العلاجية النشطة اليوم',
    statusActive: 'عضوية نشطة (دولياً)',
    appointmentDateVal: 'الخميس القادم • الساعة 8:00 مساءً (توقيت مكة)',
  },
  profileTab: baseProfileAr,
  topicsTab: saTranslations.topicsTab,
  authGate: {
    badge: 'بوابة المشتركين الرسمية - التغذية العلاجية وإعادة التوازن الأيضي',
    title: 'سجّل دخولك للوصول إلى خطتك العلاجية',
    desc: 'متابعة قياساتك الأسبوعية، التواصل المباشر مع أطبائك، والوصول الفوري لكافة أدلة التغذية العلاجية.',
    emailPlaceholder: 'أدخل بريدك الإلكتروني...',
    sendLinkBtn: 'إرسال رابط الدخول السريع',
    noAccount: 'ليس لديك حساب بعد؟',
    createAccountBtn: 'فتح حساب جديد',
    exploreDemoBtn: 'استكشاف واجهة المشترك (وضع المعاينة)',
    featuresDiagnosis: 'التشخيص أولاً',
    featuresDiagnosisDesc: 'نعالج الجذور الهرمونية والأيضية ولا نكتفي بالأعراض السطحية.',
  },
};

const enTopicArticles: PortalTopicArticle[] = [
  {
    id: '1',
    title: 'Why Traditional Calorie Counting Fails with Insulin Resistance',
    excerpt: 'How satiety hormones and metabolic adaptations dictate basal metabolic rate (BMR) regardless of arithmetic deficits.',
    readTime: '6 min read',
    tag: 'Insulin Resistance',
    slug: '/insulin-resistance-calories-myth/',
  },
  {
    id: '2',
    title: 'Clinical Protocol for Managing Weight Loss Plateaus',
    excerpt: 'Evidence-based strategies to reset leptin sensitivity and thyroid feedback loops when weight remains stagnant for >2 weeks.',
    readTime: '8 min read',
    tag: 'Weight Plateau',
    slug: '/weight-loss-plateau-protocol/',
  },
  {
    id: '3',
    title: 'Non-Alcoholic Fatty Liver Disease (NAFLD): How to Reverse It',
    excerpt: 'Latest clinical dietary guidelines for clearing hepatic triglycerides and normalizing liver enzymes (ALT & AST).',
    readTime: '7 min read',
    tag: 'Liver Health',
    slug: '/fatty-liver-reversal-guide/',
  },
  {
    id: '4',
    title: 'Essential Periodic Lab Panels for Clinical Nutrition Patients',
    excerpt: 'Comprehensive panel checklist (HOMA-IR, Lipid Profile, TSH, Ferritin) for precise clinical customization.',
    readTime: '5 min read',
    tag: 'Lab Panels',
    slug: '/essential-metabolic-lab-tests/',
  },
];

const enProfileTranslations = {
  title: 'My Health File & Biometric Tracking',
  desc: 'Log weekly weight, waist circumference, and fasting glucose to monitor metabolic efficiency and insulin sensitivity.',
  formTitle: 'Log New Measurement',
  weightLabel: 'Weight in Kilograms (kg)*',
  weightPh: 'e.g. 78.5',
  waistLabel: 'Waist Circumference (cm)*',
  waistPh: 'e.g. 88.0',
  glucoseLabel: 'Fasting Glucose (optional - mg/dL)',
  glucosePh: 'e.g. 95',
  notesLabel: 'Weekly Notes & Adherence',
  notesPh: 'How were your energy and hunger levels? Any challenges faced?',
  submitBtn: '💾 Save & Submit to Clinic Record',
  successMsg: '✓ Measurements saved and submitted to your clinic medical record successfully!',
  historyTitle: 'Historical Measurement Log',
  thDate: 'Date',
  thWeight: 'Weight (kg)',
  thWaist: 'Waist (cm)',
  thGlucose: 'Glucose (mg/dL)',
  thNotes: 'Clinical Follow-up Notes',
  defaultNote: 'Periodic portal log',
};

const enTranslations: PortalTranslations = {
  sidebar: {
    hub: 'Dashboard (Summary)',
    profile: 'My File & Progress',
    packages: 'Packages & Plans',
    products: 'Digital Store',
    topics: 'Medical Topics',
    contact: 'Contact Clinic',
    demoMode: 'Demo Preview Mode',
    demoExit: 'Exit Demo',
    hello: 'Hello,',
    activeMember: 'Active Member (International)',
    guestUser: 'Valued Guest',
    signOut: 'Sign Out',
    signIn: 'Sign In',
    openAccount: 'Create New Account',
    brandTagline: 'Member Portal',
  },
  packagesTab: {
    badge: 'Personalized Clinical Care Plans',
    title: 'Choose the Clinical Plan Best Suited for Your Health Goals',
    desc: 'All packages include direct medical supervision and precise metabolic personalization, not generic diet sheets (Billed in USD).',
    activePlanPill: '✓ Your Current Active Plan',
    activePlanDefaultName: 'Essential Care Membership',
    activePlanDefaultDesc: 'Active verified account in NutriShift Clinic international database.',
    msgDoctor: 'Message Attending Physician',
    manageUpgrade: 'Manage Subscription & Upgrade',
    choosePlan: 'Subscribe to Plan (USD)',
    starterName: 'Essential Care Plan',
    starterPeriod: 'monthly',
    starterFeature1: 'Therapeutic nutritional plan tailored to your laboratory markers',
    starterFeature2: 'Weekly weight and waist monitoring via the portal',
    starterFeature3: 'Full access to clinical guides and curated international recipes',
    starterFeature4: 'Weekly clinical support and Q&A via member platform',
    vipName: 'VIP Comprehensive Care Plan 🌟',
    vipBadge: 'Most Popular & Best Outcomes',
    vipPeriod: 'monthly',
    vipFeature1: 'All Essential Plan benefits included',
    vipFeature2: 'Daily direct access to clinic physicians via dedicated WhatsApp',
    vipFeature3: 'Immediate protocol adjustments for travel, events, or plateau phases',
    vipFeature4: 'Bi-weekly dedicated 1-on-1 video clinical consultation',
    vipFeature5: 'Ongoing evaluation of insulin resistance, lipid panels, and thyroid',
    vipFeature6: 'Complimentary downloads of all clinical e-books and handbooks',
    intensiveName: 'Intensive Metabolic Camp (90 Days)',
    intensiveBadge: 'Complete Transformation',
    intensivePeriod: 'for 3 full months',
    intensiveFeature1: 'Intensive protocol to reverse insulin resistance and reset metabolism',
    intensiveFeature2: 'Continuous 1-on-1 supervision by clinical nutrition consultants',
    intensiveFeature3: 'Continuous glycemic and energetic biometric tracking',
    intensiveFeature4: 'Dedicated clinical support 7 days a week',
    intensiveFeature5: 'Lifetime membership in elite NutriShift alumni community',
  },
  productsTab: {
    title: 'Digital Library & Clinical Guides',
    desc: 'Evidence-based therapeutic handbooks authored by NutriShift clinicians for daily practical execution.',
    downloadGuide: 'Download & Read Guide',
    pages: 'Pages',
    rating: 'Rating',
    categoryClinical: 'Clinical Handbooks',
    categoryProtocols: 'Therapeutic Protocols',
    categoryApplied: 'Practical Execution',
    categorySupplements: 'Supplements & Bioactive Agents',
    guide1Title: 'Clinical Metabolic Nutrition Guide (50 Selected Therapeutic Dishes)',
    guide1Desc: 'Detailed macro and gram-by-gram handbook designed to restore insulin sensitivity with delicious, familiar dishes.',
    guide2Title: 'Reversing Insulin Resistance & Fatty Liver Protocol',
    guide2Desc: 'Step-by-step clinical roadmap to restore insulin sensitivity without hunger, crashes, or severe restriction.',
    guide3Title: 'Clinical Intermittent Fasting & Smart Meal Prep Guide',
    guide3Desc: 'Selecting the optimal fasting window for your hormonal rhythm with smart weekly meal preparation schedules.',
    guide4Title: 'Pharmacological Guide to Metabolic Supplements & Vitamins',
    guide4Desc: 'Evidence-based supplements with clinically verified doses and commercial products to avoid.',
    badgeMostPopular: 'Most Downloaded',
  },
  contactTab: {
    title: 'Direct Clinical Contact',
    desc: 'Our medical team is ready to answer your inquiries and oversee your progression wherever you are.',
    waTitle: 'Direct Clinics WhatsApp Support',
    waDesc: 'Prompt responses and direct physician communications during daily operating hours.',
    waBtn: 'Chat with Physician on WhatsApp 🟢',
    tgTitle: 'Clinics Telegram Bot',
    tgDesc: 'Protocol updates, recurring measurement reminders, and clinical alerts.',
    tgBtn: 'Open Telegram Bot ✈️',
    mailTitle: 'Clinics Medical Support Email',
    mailDesc: 'Submit periodic laboratory reports and clinical questions in PDF format.',
    hoursTitle: 'Operating Hours & Support',
    hoursDesc: 'Daily from 10:00 AM to 10:00 PM (GMT+3 / Makkah & Cairo Time).',
  },
  hubTab: {
    welcomePrefix: 'Welcome back,',
    welcomeSubtitle: 'Summary of your clinical biometric markers and active therapy plan',
    statusActive: 'Active International Membership',
    statusGuest: 'Preview Mode',
    latestBmi: 'Body Mass Index (BMI)',
    waistRatio: 'Waist-to-Height Ratio',
    metabolicState: 'General Metabolic Status',
    viewFullProfile: 'View Full Medical Profile & Progress ←',
    recentPrescriptions: 'Latest Clinical Directives',
    activeClinicalPlan: 'Current Nutritional Protocol',
    cardWeightTitle: 'Current Weight',
    cardWeightGoal: 'Target Goal:',
    cardWaterTitle: 'Daily Hydration',
    cardWaterUnit: 'Liters',
    cardWaterCupsSuffix: 'cups',
    addCupBtn: '+Cup (250ml)',
    resetWaterBtn: 'Reset',
    cardCaloriesTitle: 'Target Calories',
    cardCaloriesUnit: 'kcal / day',
    cardProtein: 'Protein:',
    cardFat: 'Fats:',
    cardCarb: 'Carbs:',
    cardMetabolicTitle: 'Metabolic State',
    cardMetabolicVal: 'High Flexibility',
    cardFastingLabel: 'Intermittent Fasting:',
    cardFastingVal: '16/8 Hours',
    appointmentTitle: 'Next Clinical Consultation',
    appointmentSubtitle: 'Review of HOMA-IR & metabolic burn rate',
    doctorLabel: 'Attending Physician:',
    doctorVal: 'Dr. Mahmoud & Clinical Team',
    appointmentDateLabel: 'Date & Time:',
    appointmentDateVal: 'Next Thursday • 7:00 PM (GMT+3)',
    rescheduleBtn: 'Reschedule or Submit Pre-consultation Question',
    guidesBoxTitle: 'Approved Clinical Handbooks',
    guidesBoxSubtitle: 'Handbooks and menus customized for your condition',
    viewAllGuidesBtn: 'View All',
    guideItem1Title: 'Metabolic Nutrition Guide (50 Selected Dishes)',
    guideItem1Desc: 'Accurate macros and glycemic index calculations',
    guideItem2Title: 'Weight Loss Plateau & Metabolic Reset Protocol',
    guideItem2Desc: 'Resetting leptin and thyroid hormones feedback loops',
    openBtn: 'Open',
    readBtn: 'Read',
  },
  profileTab: enProfileTranslations,
  topicsTab: {
    title: 'Clinical Medical Encyclopedia',
    desc: 'Peer-reviewed, simplified clinical research to help you interpret your metabolic signals and lab tests.',
    searchPh: 'Search clinical topics, e.g., Insulin, Thyroid, Weight Plateau...',
    readMoreBtn: 'Read Full Clinical Article →',
    articles: enTopicArticles,
  },
  authGate: {
    badge: 'Official Member Portal - NutriShift Clinical Nutrition',
    title: 'Sign In to Access Your Clinical Plan',
    desc: 'Log weekly measurements, consult directly with your physicians, and access all therapeutic guides.',
    emailPlaceholder: 'Enter your email address...',
    sendLinkBtn: 'Send Quick Magic Link',
    noAccount: "Don't have an account yet?",
    createAccountBtn: 'Create New Account',
    exploreDemoBtn: 'Explore Member Area (Preview Mode)',
    featuresDiagnosis: 'Root-Cause Diagnosis',
    featuresDiagnosisDesc: 'We treat underlying hormonal and metabolic dysfunctions, never superficial symptoms.',
  },
};

export const DICTIONARIES: Record<SupportedLocale, PortalTranslations> = {
  sa: saTranslations,
  eg: egTranslations,
  ae: aeTranslations,
  ar: arTranslations,
  en: enTranslations,
};

export function getPortalTranslations(locale: SupportedLocale): PortalTranslations {
  return DICTIONARIES[locale] || DICTIONARIES.sa;
}
