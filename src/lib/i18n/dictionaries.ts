import { SupportedLocale } from './types';

export interface AdminShellTranslations {
  roles: {
    admin: string;
    clinic_manager: string;
    receptionist: string;
    dietitian: string;
    nurse: string;
    accountant: string;
    staff: string;
  };
  groups: {
    dailyOps: string;
    caseFollowups: string;
    communications: string;
    referrals: string;
    financial: string;
    catalog: string;
    clinicalVault: string;
    systemConfig: string;
  };
  nav: {
    dashboard: string;
    appointments: string;
    queue: string;
    patients: string;
    onlineCare: string;
    onlineCareSessions: string;
    onlineCareAssessments: string;
    onlineCarePlans: string;
    clinicCare: string;
    clinicCareSessions: string;
    clinicCareAssessments: string;
    clinicCarePlans: string;
    vitalsHub: string;
    notifications: string;
    notificationsInbox: string;
    notificationsBroadcast: string;
    notificationsSent: string;
    notificationsPreferences: string;
    communications: string;
    commsChat: string;
    commsCampaigns: string;
    commsLogs: string;
    commsProviders: string;
    workflows: string;
    aiPlatform: string;
    aiAccounts: string;
    aiProviders: string;
    aiProfiles: string;
    aiUsage: string;
    referrals: string;
    referralsOutbound: string;
    referralsInbound: string;
    referralsDirectory: string;
    referralsAnalytics: string;
    invoices: string;
    payments: string;
    refunds: string;
    closeout: string;
    insurance: string;
    accruals: string;
    subscriptions: string;
    subscriptionsPending: string;
    subscriptionsActive: string;
    catalogServices: string;
    catalogPackages: string;
    catalogPractitioners: string;
    catalogDiscounts: string;
    clinicalDocuments: string;
    settingsFacility: string;
    settingsGeneral: string;
    settingsBranches: string;
    settingsQueueDisplay: string;
    settingsBookingPolicies: string;
    settingsCurrencies: string;
    settingsStaff: string;
    settingsPrivileges: string;
    settingsStaffAccounts: string;
    settingsPortalUsers: string;
    settingsStaffRoster: string;
    settingsHolidays: string;
    settingsSecurity: string;
    settingsAudit: string;
    settingsIntegrations: string;
    settingsSystem: string;
  };
  badges: {
    live: string;
    newBadge: string;
    remote: string;
    adminBadge: string;
  };
  routes: {
    appointments: string;
    queue: string;
    patients: string;
    financial: string;
    notifications: string;
    communications: string;
    catalog: string;
    documents: string;
    staff: string;
    security: string;
    settings: string;
    ops: string;
    dashboard: string;
  };
  topBar: {
    connectedServer: string;
    patientPortalLink: string;
    shiftHoursPrefix: string;
    commandPaletteTrigger: string;
    commandPalettePlaceholder: string;
    commandPaletteTitle: string;
    commandPaletteEmpty: string;
    commandPaletteLoading: string;
    commandPaletteError: string;
    commandPaletteRetry: string;
    languageToggleAria: string;
    languageArabic: string;
    languageEnglish: string;
    branchPrefix: string;
    minutesShort: string;
    visitShort: string;
    logout: string;
  };
  drawer: {
    activeUserPrefix: string;
    openMenuAria: string;
    closeMenuAria: string;
    consoleTagline: string;
    adminConsoleBadge: string;
    brandName: string;
  };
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
    subStatusLabel: string;
    manageAccountTitle: string;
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
    // starter
    starterName: string;
    starterBadge: string;
    starterSub: string;
    starterPeriod: string;
    starterFeature1: string;
    starterFeature2: string;
    starterFeature3: string;
    starterFeature4: string;
    starterWaText: string;
    // vip
    vipName: string;
    vipBadge: string;
    vipSub: string;
    vipPeriod: string;
    vipFeature1: string;
    vipFeature2: string;
    vipFeature3: string;
    vipFeature4: string;
    vipFeature5: string;
    vipFeature6: string;
    vipWaText: string;
    // intensive
    intensiveName: string;
    intensiveBadge: string;
    intensiveSub: string;
    intensivePeriod: string;
    intensiveFeature1: string;
    intensiveFeature2: string;
    intensiveFeature3: string;
    intensiveFeature4: string;
    intensiveFeature5: string;
    intensiveWaText: string;
    // elite
    eliteName: string;
    eliteBadge: string;
    eliteSub: string;
    elitePeriod: string;
    eliteFeature1: string;
    eliteFeature2: string;
    eliteFeature3: string;
    eliteFeature4: string;
    eliteWaText: string;
    // labels
    popularTierTag: string;
    tierMonthlySuffix: string;
    tierIncludesCare: string;
    btnSelectAndSubscribe: string;
    invoicesTitle: string;
    invoicesDesc: string;
    invoicesSyncBadge: string;
    currencyLabel: string;
    availablePlansBadge: string;
    availablePlansTitle: string;
    availablePlansDesc: string;
    tab_1m: string;
    tab_3m: string;
    tab_6m: string;
    tab_12m: string;
    savingsBadge: string;
    bestValueBadge: string;
    approxLabel: string;
    monthSuffix: string;
    discountOff: string;
    subscriptionsTabTitle: string;
    receiptsTabTitle: string;
    subscriptionSectionTitle: string;
    subscriptionSectionDesc: string;
    freeTierTitle: string;
    freeTierDesc: string;
    freeTierBadge: string;
    upgradeToPaidBtn: string;
    noActiveSubscription: string;
    enrolledPlanLabel: string;
    enrolledDoctorLabel: string;
    statusActiveLabel: string;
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
    saveText: string;
    bestsellerBadge: string;
    viewDetailsBtn: string;
    chatOrderBtn: string;
    purchasedSectionTitle: string;
    purchasedBadge: string;
    purchasedDesc: string;
    openBookBtn: string;
    openResourceBtn: string;
    clinicResourceDesc: string;
    emptyLibraryTitle: string;
    emptyLibraryDesc: string;
    browseStoreBtn: string;
    downloadOfflineBtn: string;
    accessTypeIncluded: string;
    accessTypeAdminGrant: string;
    upcomingBadge: string;
    upcomingTitle: string;
    upcomingDesc: string;
    upcomingItem1Title: string;
    upcomingItem1Desc: string;
    upcomingItem1Features: string[];
    upcomingItem2Title: string;
    upcomingItem2Desc: string;
    upcomingItem2Features: string[];
    upcomingItem3Title: string;
    upcomingItem3Desc: string;
    upcomingItem3Features: string[];
    notifyBtn: string;
    badgeMostPopular: string;
    guide1Title: string;
    guide1Sub: string;
    guide1Desc: string;
    guide1Type: string;
    guide1Highlights: string[];
    guide1WaText: string;
    guide2Title: string;
    guide2Sub: string;
    guide2Desc: string;
    guide2Type: string;
    guide2Highlights: string[];
    guide2WaText: string;
    guide3Title: string;
    guide3Sub: string;
    guide3Desc: string;
    guide3Type: string;
    guide3Highlights: string[];
    guide3WaText: string;
    guide4Title: string;
    guide4Desc: string;
  };
  contactTab: {
    title: string;
    desc: string;
    waTitle: string;
    waDesc: string;
    waBtn: string;
    waContactMsg: string;
    tgTitle: string;
    tgDesc: string;
    tgBtn: string;
    mailTitle: string;
    mailDesc: string;
    hoursTitle: string;
    hoursDesc: string;
  };
  hubTab: {
    heroBadgeOngoing: string;
    welcomePrefix: string;
    welcomeSubtitle: string;
    heroPlanNotice: string;
    btnManageBookings: string;
    btnViewProfile: string;
    statLastWeight: string;
    statKg: string;
    statBmi: string;
    statBmiDanger: string;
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
    cardProgressTitle: string;
    metricWaistTitle: string;
    metricWhtrTitle: string;
    metricMetabolicClassTitle: string;
    metricMetabolicClassVal: string;
    btnViewFullHistory: string;
    cardEncyclopediaTitle: string;
    badgeNew: string;
    articleFeaturedTitle: string;
    articleFeaturedDesc: string;
    btnReadArticleMore: string;
    cardSuggestedGuides: string;
    guideFeaturedTitle: string;
    guideFeaturedPrice: string;
    guideFeaturedDesc: string;
    btnBrowseStore: string;
    videoBadge: string;
    videoTitle: string;
    videoDesc: string;
    btnWatchMoreVideos: string;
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
    erpLabelId: string;
    erpLabelName: string;
    erpLabelBlood: string;
    erpLabelCountry: string;
    erpLabelStatus: string;
    filesSectionTitle: string;
    filesUpdatedBadge: string;
    btnDownloadPlan: string;
    filesEmptyNotice: string;
    followUpPhotosEmptyNotice: string;
    followUpPhotosSectionTitle: string;
    followUpPhotosSectionSubtitle: string;
    followUpPhotosUploadButton: string;
    followUpPhotosTakePhotoButton: string;
    followUpPhotosPreviewBtn: string;
    followUpPhotosThumbnailError: string;
    btnUploadDocument: string;
    recentDateFallback: string;
    fileStatusApproved: string;
    fileStatusPending: string;
    tableMeasurementsTitle: string;
    btnLogNewMeasurement: string;
    thUpperWaist: string;
    thLowerWaist: string;
    thBmi: string;
    thAdherence: string;
    adherenceLogged: string;
  };
  topicsTab: {
    title: string;
    desc: string;
    searchPh: string;
    readMoreBtn: string;
    articlesTitle: string;
    ghostHubBadge: string;
    ghostHubDesc: string;
    ghostTopicsCta: string;
    ghostArticlesCta: string;
    ghostGuidesCta: string;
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
    btnPasswordOrGoogle: string;
    dividerOrMagicLink: string;
    sendingText: string;
    magicSuccessMsg: string;
    quoteTitle: string;
    quoteDesc: string;
    quoteAuthor: string;
  };
  customerIntake: {
    heroBadge: string;
    heroTitle: string;
    heroDesc: string;
    heroBtn: string;
    modalTitle: string;
    modalSubtitle: string;
    nameLabel: string;
    namePh: string;
    sexLabel: string;
    male: string;
    female: string;
    dobLabel: string;
    mobileLabel: string;
    mobilePh: string;
    countryLabel: string;
    cityLabel: string;
    cityPh: string;
    goalsLabel: string;
    goalsPh: string;
    submitBtn: string;
    submittingBtn: string;
    successTitle: string;
    successDesc: string;
    closeBtn: string;
  };
  reception: {
    deskTitle: string;
    deskSubtitle: string;
    tabDirectory: string;
    tabCalendar: string;
    tabBooking: string;
    quickAppointmentBtn: string;
    noPatientsYet: string;
    appointmentDateLabel: string;
    doctorScheduleToday: string;
    checkingSchedule: string;
    noWorkingHours: string;
    doctorOffDay: string;
    noSlotsAvailable: string;
    noScheduleRegistered: string;
    availableSlots: string;
    refresh: string;
    loadingSlots: string;
    available: string;
    held: string;
    unavailable: string;
    alreadyBooked: string;
    bookAtTime: string;
    failedToLoadSlots: string;
    patientSearchLabel: string;
    patientSearchPlaceholder: string;
    clearSelection: string;
    registerNewPatientPrompt: string;
    noResultsFor: string;
    registerNewPatient: string;
    patientSelectedPrefix: string;
    recentPatientsTitle: string;
    searchResultsTitle: string;
    loadingRecentPatients: string;
    recentCountBadge: string;
    loadMorePatients: string;
    loadingMorePatients: string;
    allPatientsLoaded: string;
    searchPatientsError: string;
    retryLoadPatients: string;
    bookNewAppointment: string;
    bookingSubtitle: string;
    defaultDurationPrefix: string;
    minutesUnit: string;
    stepPatientTitle: string;
    stepPatientDesc: string;
    badgeSelected: string;
    changePatient: string;
    stepServiceTitle: string;
    stepServiceDesc: string;
    practitionerLabel: string;
    serviceTypeLabel: string;
    categoryAll: string;
    categoryConsultation: string;
    categoryFollowUp: string;
    categoryPackage: string;
    loadingServices: string;
    noServicesFound: string;
    badgeConsultation: string;
    badgeFollowUp: string;
    badgePackage: string;
    stepSlotTitle: string;
    stepSlotDesc: string;
    stepNotesTitle: string;
    notesPlaceholder: string;
    summaryTitle: string;
    badgeReady: string;
    summaryPatient: string;
    summaryDoctor: string;
    summaryDateTime: string;
    summaryFee: string;
    submittingBooking: string;
    confirmBookingBtn: string;
    bookingErrorGeneric: string;
    defaultServiceName: string;
    bookingSuccessTitle: string;
    bookingSuccessSubtitle: string;
    queueNumber: string;
    appointmentCode: string;
    service: string;
    dateTime: string;
    recordedFee: string;
    perCatalog: string;
    today: string;
    viewInSchedule: string;
    bookAnother: string;
    directoryTitle: string;
    searchPlaceholder: string;
    filterAll: string;
    filterScheduled: string;
    filterCheckedIn: string;
    filterClosed: string;
    filterCancelled: string;
    filterNoShow: string;
    presetToday: string;
    presetTomorrow: string;
    presetWeek: string;
    presetCustom: string;
    allDoctors: string;
    queueCol: string;
    timeCol: string;
    patientCol: string;
    doctorCol: string;
    serviceCol: string;
    feeCol: string;
    statusCol: string;
    actionsCol: string;
    noAppointmentsFound: string;
    bookFirstAppointment: string;
    checkInAction: string;
    closeAction: string;
    cancelAction: string;
  };
  financial?: {
    deskTitle: string;
    deskSubtitle: string;
    navLabel: string;
    tabOverview: string;
    tabInvoices: string;
    tabPayments: string;
    tabRefunds: string;
    tabShiftCloseout: string;
    tabInsurance: string;
    tabAccruals: string;
    paymentsLedgerTitle: string;
    refundsTitle: string;
    insuranceTitle: string;
    accrualsTitle: string;
    comingSoonAccrualsTitle: string;
    comingSoonAccrualsDesc: string;
    accrualsSubTitle?: string;
    doctorShare?: string;
    clinicMargin?: string;
    effectiveSplitRate?: string;
    settlePeriod?: string;
    settlementSuccess?: string;
    settledStatus?: string;
    pendingStatus?: string;
    todayCollections: string;
    unpaidInvoices: string;
    mtdRevenue: string;
    creditNotes: string;
    recordPayment: string;
    quickCollect: string;
    closeShift: string;
    printReceipt: string;
    shareWhatsApp: string;
    refundAction: string;
    cashDrawer: string;
    countedCash: string;
    expectedCash: string;
    discrepancy: string;
    paymentMethods: {
      cash: string;
      card: string;
      transfer: string;
      insurance: string;
    };
    invoiceStatus: {
      paid: string;
      unpaid: string;
      partlyPaid: string;
      overdue: string;
      return: string;
    };
  };
  adminShell: AdminShellTranslations;
}

// ============================================================================
// 1. SAUDI ARABIA (sa) - Clean, natural titles + Gulf/Saudi colloquial phrasing
// ============================================================================
const saTranslations: PortalTranslations = {
  sidebar: {
    hub: 'لوحة التحكم',
    profile: 'الملف الطبي',
    packages: 'الحجز والاشتراك',
    products: 'الكتب و المنتجات',
    topics: 'الموسوعة الطبية',
    contact: 'تواصل معنا',
    demoMode: 'وضع المعاينة (Demo Mode)',
    demoExit: 'خروج',
    hello: 'حيّاك الله،',
    activeMember: 'عضوية نشطة (السعودية)',
    guestUser: 'زائر كريم',
    signOut: 'خروج',
    signIn: 'تسجيل الدخول',
    openAccount: 'فتح حساب جديد',
    brandTagline: 'بوابة المشتركين',
    subStatusLabel: 'حالة الاشتراك',
    manageAccountTitle: 'إدارة حسابي',
  },
  packagesTab: {
    badge: 'إدارة المواعيد والاشتراكات',
    title: 'الحجز والاشتراك',
    desc: 'إدارة مواعيدك واستشاراتك الطبية، ومتابعة حالة اشتراكك الحالي وباقات الرعاية والفواتير المعتمدة.',
    activePlanPill: '✓ خطتك الحالية النشطة',
    activePlanDefaultName: 'عضوية المتابعة الأساسية',
    activePlanDefaultDesc: 'حسابك معتمد في قاعدة بيانات عيادات نيوتري شيفت.',
    msgDoctor: 'مراسلة الطبيب المعالج',
    manageUpgrade: 'ترقية الباقة وتجديد الاشتراك',
    choosePlan: 'اشترك الآن في الباقة',
    starterName: 'باقة المتابعة الأساسية',
    starterBadge: 'تنسيق القوام والنزول المستدام',
    starterSub: 'مخصصة لتعديل نمط الحياة وضبط القياسات بوجبات المائدة والماركت بدون حرمان.',
    starterPeriod: 'شهرياً',
    starterFeature1: 'خطة تغذية علاجية مخصصة حسب تحاليلك وأسلوب حياتك والتموينات',
    starterFeature2: 'متابعة أسبوعية دقيقة للوزن ومقاس الخصر عبر البوابة',
    starterFeature3: 'الوصول لقوائم التسوق بالأغذية والبدائل بالماركت والتموينات',
    starterFeature4: 'دعم واستفسارات أسبوعية عبر منصة المشتركين مع الفريق الطبي',
    starterWaText: 'حيّاك الله دكتور، أود الاستفسار والاشتراك في الباقة الأساسية للبدء في خطتي العلاجية.',
    vipName: 'باقة الرعاية الشاملة VIP 🌟',
    vipBadge: 'الأكثر طلباً',
    vipSub: 'مخصصة لمقاومة الأنسولين، خمول الغدة، وتكيس المبايض مع إشراف طبي لصيق ومرونة تامة بالعزائم.',
    vipPeriod: 'شهرياً',
    vipFeature1: 'جميع مزايا الباقة الأساسية مع فحص وتدقيق كامل للتحاليل',
    vipFeature2: 'متابعة يومية مباشرة مع أطباء العيادة عبر واتساب مخصص',
    vipFeature3: 'تعديل فوري للبروتوكول عند العزائم، الطلعات، السفر، أو ثبات الوزن',
    vipFeature4: 'جلسة استشارة فيديو نصف شهرية مع استشاري التغذية العلاجية',
    vipFeature5: 'قراءة دورية لتحاليل السكر التراكمي، الغدة، ومقاومة الأنسولين',
    vipFeature6: 'تحميل فوري لكافة الكتب والأدوات والكتيبات العلاجية وقوائم المطاعم مجاناً',
    vipWaText: 'حيّاك الله دكتور، أود الاشتراك في باقة الرعاية الشاملة VIP وتنسيق جلسة التقييم والبدء.',
    intensiveName: 'المعسكر الأيضي المكثف (90 يوماً)',
    intensiveBadge: 'تحول جذري شامل',
    intensiveSub: 'بروتوكول علاجي مكثف لعكس مقاومة الأنسولين وكسر ثبات الميزان وتثبيت العادات المستدامة.',
    intensivePeriod: 'لمدة 3 أشهر كاملة',
    intensiveFeature1: 'تحديث أسبوعي مستمر للبروتوكول العلاجي لتسريع نزول الدهون الحشوية',
    intensiveFeature2: 'جلستان استشاريتان إكلينيكيتان شهرياً مع الاستشاري المشرف',
    intensiveFeature3: 'مراقبة هرمونية وأيضية متواصلة للطاقة وسكر الدم',
    intensiveFeature4: 'استجابة سريعة ودعم طبي خلال ساعات على مدار الأسبوع',
    intensiveFeature5: 'عضوية دائمة في مجتمع NutriShift النخبوي',
    intensiveWaText: 'حيّاك الله دكتور، أود تفعيل الاشتراك في المعسكر الأيضي المكثف (90 يوماً) لكسر ثبات الوزن وتنسيق الخطة.',
    eliteName: 'باقة النخبة (VIP Elite Concierge)',
    eliteBadge: 'رعاية تنفيذية خاصة لرجال الأعمال',
    eliteSub: 'إشراف يومي متكامل لرجال الأعمال والقيادات مع تنسيق جداول السفر والمطاعم.',
    elitePeriod: 'شهرياً',
    eliteFeature1: 'تنسيق مباشر وخاص مع استشاري العيادة عبر خط ساخن مخصص',
    eliteFeature2: 'جلستان أسبوعياً لمتابعة وتعديل الخطة مع الفريق الإكلينيكي',
    eliteFeature3: 'تنسيق وجبات الفنادق والمطاعم أثناء رحلات السفر والاجتماعات يومياً',
    eliteFeature4: 'استجابة طارئة ودعم خلال ساعة واحدة على مدار اليوم',
    eliteWaText: 'حيّاك الله دكتور، أود حجز وتفعيل باقة النخبة VIP Elite وتنسيق التواصل المباشر مع استشاري العيادة.',
    popularTierTag: 'الخيار الأكثر طلباً بالعيادة ⭐',
    tierMonthlySuffix: '/ شهرياً',
    tierIncludesCare: '✓ شاملة المتابعة الطبية وتحديث الخطة',
    btnSelectAndSubscribe: 'اختيار الخطة والاشتراك',
    invoicesTitle: 'سجل الاشتراكات والفواتير المعتمدة',
    invoicesDesc: 'الفواتير الضريبية وإيصالات السداد الرسمية المعتمدة الصادرة باسمك من الإدارة المالية للعيادة.',
    invoicesSyncBadge: 'مزامنة فورية مع الحسابات المعتمدة ✓',
    currencyLabel: 'العملة:',
    availablePlansBadge: 'خطط الرعاية الإكلينيكية المعتمدة',
    availablePlansTitle: 'باقات المتابعة والعلاج المتاحة',
    availablePlansDesc: 'اختر الخطة العلاجية الأنسب لأهدافك الصحية وابدأ المتابعة المباشرة مع استشاريي العيادة.',
    tab_1m: 'شهر واحد',
    tab_3m: '3 شهور',
    tab_6m: '6 شهور',
    tab_12m: '12 شهر',
    savingsBadge: 'توفير إضافي',
    bestValueBadge: 'أفضل قيمة',
    approxLabel: 'حوالي',
    monthSuffix: 'شهر',
    discountOff: 'خصم',
    subscriptionsTabTitle: 'الاشتراكات وخطط الرعاية',
    receiptsTabTitle: 'الفواتير والإيصالات المعتمدة',
    subscriptionSectionTitle: 'الاشتراك والباقات والفواتير',
    subscriptionSectionDesc: 'حالة اشتراكك الحالي في العيادة، استكشاف باقات الرعاية المتكاملة، ومراجعة الفواتير المعتمدة.',
    freeTierTitle: 'باقة المتابعة الأساسية والملف الطبي المجاني',
    freeTierDesc: 'ملفك الطبي مفعل على الباقة الأساسية المجانية. يمكنك تسجيل مقاساتك ومتابعة مؤشراتك الحيوية مع أطباء العيادة مجاناً، أو الترقية للحصول على أنظمة غذائية مخصصة ومتابعة يومية.',
    freeTierBadge: 'الباقة المجانية ✓',
    upgradeToPaidBtn: 'ترقية إلى باقة رعاية متكاملة ↓',
    noActiveSubscription: 'لا يوجد اشتراك مدفوع مفعل حالياً.',
    enrolledPlanLabel: 'الخطة الحالية:',
    enrolledDoctorLabel: 'الطبيب المعالج:',
    statusActiveLabel: 'نشط ومعتمد ✓',
  },
  productsTab: {
    title: 'مكتبة الكتب والأدوات الرقمية الإكلينيكية',
    desc: 'كتب التغذية المتخصصة و الملفات والادوات و المنتجات المصصمة من نيوتري شيفت',
    downloadGuide: 'تحميل وقراءة الدليل',
    pages: 'صفحة',
    rating: 'تقييم',
    categoryClinical: 'أدلة إكلينيكية',
    categoryProtocols: 'بروتوكولات علاجية',
    categoryApplied: 'أدلة تطبيقية',
    categorySupplements: 'المكملات والعقاقير',
    saveText: 'وفر 80%',
    bestsellerBadge: 'الكتيب الأكثر طلباً 📘',
    viewDetailsBtn: 'عرض التفاصيل والطلب من الموقع الرسمي 🌐',
    chatOrderBtn: '💬 طلب فوري بالتحدث مع الطبيب عبر واتساب',
    purchasedSectionTitle: '📁 كتبي وأدواتي المقتناة (جاهزة للتحميل)',
    purchasedBadge: 'تم الشراء',
    purchasedDesc: 'النسخة الرقمية الكاملة + ضمان الاسترداد والتحديثات المستمرة.',
    openBookBtn: 'فتح الكتاب 📖',
    openResourceBtn: 'فتح المورد ↗',
    clinicResourceDesc: 'دليل أو أداة علاجية أتاحها لك فريق العيادة.',
    emptyLibraryTitle: 'لم تقم باقتناء أي كتب أو أدوات رقمية بعد',
    emptyLibraryDesc: 'تصفح الكتب والأدوات الرقمية المقترحة أدناه لاقتنائها والبدء في تطبيقها فوراً.',
    browseStoreBtn: 'تصفح الكتب والأدوات المقترحة 🛒',
    downloadOfflineBtn: 'تحميل نسخة أوفلاين 📥',
    accessTypeIncluded: 'مشمول باشتراكك ✓',
    accessTypeAdminGrant: 'مُتاح من العيادة',
    upcomingBadge: 'قريباً في المتجر ⏳',
    upcomingTitle: 'إصدارات وكتب وأدوات رقمية قادمة',
    upcomingDesc: 'فريقنا الطبي يعمل باستمرار على إعداد وتدقيق كتب وأدوات علاجية وقوائم مبتكرة لدعم صحتك.',
    upcomingItem1Title: 'دليل مقاومة الإنسولين وتكيس المبايض',
    upcomingItem1Desc: 'بروتوكول علاجي متكامل لتنظيم الهرمونات وتنشيط الحرق ومحاربة تكيسات المبايض.',
    upcomingItem1Features: [
      'خطة وجبات مخصصة لتثبيت مستويات السكر والأنسولين بالدم',
      'دليل المكملات الطبيعية المعتمدة علمياً',
      'استراتيجيات الصيام المتقطع الذكي لضبط الهرمونات',
    ],
    upcomingItem2Title: 'موسوعة 100 وجبة صحية ولذيذة',
    upcomingItem2Desc: 'وصفات شهية بمكونات التموينات وسعرات محسوبة بدقة بدون تعقيد.',
    upcomingItem2Features: [
      '100 وصفة سهلة التحضير في أقل من 20 دقيقة بمكونات الماركت المحلي',
      'جدول السعرات والماكروز (بروتين، كارب، دهون) لكل وجبة',
      'قسم مخصص للحلويات الصحية والبدائل بدون سكر',
    ],
    upcomingItem3Title: 'مفكرة تتبع العادات والقياسات الأسبوعية',
    upcomingItem3Desc: 'دفتر عملي تفاعلي لتوثيق قياساتك والتزامك بعادات الحرق الذكية.',
    upcomingItem3Features: [
      'جداول تفصيلية لتوثيق مقاسات الخصر والبطن أسبوعياً',
      'متتبع شرب الماء، النوم الجيد، والنشاط الحركي اليومي',
      'نظام نقاط التحفيز النفسي للحفاظ على الالتزام والاستمرار',
    ],
    notifyBtn: 'أبلغني عندما يكون متوفراً 🔔',
    badgeMostPopular: 'الأكثر تحميلاً',
    guide1Title: 'أسرار الوصول للوزن المثالي بدون دايت',
    guide1Sub: '49 سراً وحيلة عملية للوصول لوزنك المثالي بوجبات المائدة بدون حرمان',
    guide1Desc: 'كتيب إكلينيكي مفصل بالجرامات والماكروز يضم الأكلات المحبوبة بأسلوب علاجي يخفض مقاومة الأنسولين.',
    guide1Type: 'الكتيب الأكثر طلباً 📘',
    guide1Highlights: [
      '49 سراً وحيلة ذكية لضبط وزنك ومقاساتك بدون حرمان بوجبات المائدة',
      'معتمد ومراجع إكلينيكياً من أطباء واستشاريي نيوتري شيفت',
      'يعمل على كافة الهواتف والآيباد والكمبيوتر في المتصفح',
      'ملف محفوظ معك مدى الحياة بدون أي اشتراك شهري',
    ],
    guide1WaText: 'حيّاك الله دكتور، أود طلب كتيب "أسرار الوصول للوزن المثالي بدون دايت".',
    guide2Title: 'بروتوكول عكس مقاومة الأنسولين والكبد الدهني',
    guide2Sub: 'خارطة طريق إكلينيكية خطوة بخطوة لاستعادة حساسية الأنسولين بدون تجويع',
    guide2Desc: 'خارطة طريق طبية خطوة بخطوة لاستعادة حساسية الأنسولين وتخفيض دهون الكبد بدون هبوط طاقة.',
    guide2Type: 'دليل علاجي تفاعلي (PDF)',
    guide2Highlights: [
      'دليل الـ 49 خطأ وبدائلها العملية لإنقاص الوزن بأمان',
      'حلول ذكية لكسر ثبات الميزان وإعادة تنشيط الحرق الأيضي',
      'تحميل فوري مباشر وملكية دائمة للأبد على جوالك',
    ],
    guide2WaText: 'حيّاك الله دكتور، أود طلب "دليل عكس مقاومة الأنسولين والكبد الدهني".',
    guide3Title: 'الأداة السحرية للتحكم في الأكل العاطفي والطلعات',
    guide3Sub: 'مبنية على الإرشادات العالمية للجمعية البريطانية للتغذية (BDA)',
    guide3Desc: 'كيف تختار نظام الصيام والتعامل مع الشهية ونوبات الأكل المسائية خلال الطلعات والعزائم.',
    guide3Type: 'أداة تفاعلية وتطبيقية 📘',
    guide3Highlights: [
      'طرق واستراتيجيات عملية للتحكم في الجوع العاطفي ونوبات الليل',
      'مبنية على توصيات الجمعية البريطانية للتغذية العلاجية (BDA)',
      'أداة تفاعلية للجوال + نسخة مجهزة للطباعة وتفريغ اليوميات',
      'وصول دائم وتحديثات مجانية مستمرة بدون أي اشتراك',
    ],
    guide3WaText: 'حيّاك الله دكتور، أود طلب كتيب "الأداة السحرية للتحكم في الأكل العاطفي".',
    guide4Title: 'الدليل الصيدلاني للمكملات وفيتامينات الأيض',
    guide4Desc: 'المكملات المتوفرة محلياً والجرعات المثبتة علمياً والمكملات التي يجب تجنبها لتوفير أموالك.',
  },
  contactTab: {
    title: 'تواصل معنا',
    desc: 'فريقنا الطبي مستعد للإجابة على استفساراتك ومتابعة خطتك خطوة بخطوة.',
    waTitle: 'واتساب العيادة المباشر',
    waDesc: 'رد سريع وتواصل فوري مع أطباء العيادة طوال ساعات العمل اليومية.',
    waBtn: 'محادثة الطبيب عبر واتساب 🟢',
    waContactMsg: 'حيّاك%20الله%20دكتور،%20أنا%20مشترك%20في%20بوابة%20نيوتري%20شيفت%20وأحتاج%20استشارة%20بخصوص%20خطتي',
    tgTitle: 'بوت المتابعة عبر تيليجرام',
    tgDesc: 'تحديثات البروتوكول وتذكير القياسات الدورية والتنبيهات الطبية.',
    tgBtn: 'فتح بوت تيليجرام ✈️',
    mailTitle: 'البريد الإلكتروني للعيادة',
    mailDesc: 'لإرسال ملفات التحاليل المخبرية والتقارير الطبية بصيغة PDF.',
    hoursTitle: 'ساعات العمل والدعم الطبي',
    hoursDesc: 'يومياً من 10:00 صباحاً حتى 10:00 مساءً (بتوقيت مكة المكرمة).',
  },
  hubTab: {
    heroBadgeOngoing: 'المتابعة الطبية مستمرة',
    welcomePrefix: 'حيّاك الله،',
    welcomeSubtitle: 'ملخص مؤشراتك الحيوية وخطتك العلاجية النشطة اليوم',
    heroPlanNotice: 'حيّاك الله في بوابتك العلاجية — من هنا تتابع قياساتك الأسبوعية، تستعرض ملفك وخطتك الغذائية بوجبات المائدة، وتدير مواعيدك واشتراكاتك بكل سهولة.',
    btnManageBookings: '📅 إدارة الحجز والاشتراكات',
    btnViewProfile: '📁 عرض ملفك الطبي',
    statLastWeight: 'الوزن الأخير',
    statKg: 'كجم',
    statBmi: 'مؤشر الكتلة (BMI)',
    statBmiDanger: 'سمنة مفرطة (درجة ثالثة)',
    statusActive: 'عضوية نشطة (السعودية)',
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
    appointmentSubtitle: 'متابعة تحليل مقاومة الأنسولين ونسب الحرق',
    doctorLabel: 'الطبيب المعالج:',
    doctorVal: 'د. محمود & الفريق الإكلينيكي',
    appointmentDateLabel: 'الموعد:',
    appointmentDateVal: 'الخميس القادم • الساعة 8:00 مساءً (توقيت مكة المكرمة)',
    rescheduleBtn: 'إعادة جدولة أو إرسال استفسار مسبق',
    guidesBoxTitle: 'الأدلة الإكلينيكية المعتمدة',
    guidesBoxSubtitle: 'كتيبات وقوائم طعام مخصصة لحالتك الصحية',
    viewAllGuidesBtn: 'عرض الكل',
    guideItem1Title: 'دليل المائدة المتوازنة (50 وجبة)',
    guideItem1Desc: 'حسابات دقيقة للماكروز والمؤشر الجلايسيمي للمطبخ والماركت',
    guideItem2Title: 'بروتوكول كسر ثبات الوزن وعلاج خمول الحرق الأيضي',
    guideItem2Desc: 'إعادة ضبط هرمونات الليبتين والغدة الدرقية',
    openBtn: 'فتح',
    readBtn: 'قراءة',
    cardProgressTitle: 'مؤشرات التقدم وحرق الدهون',
    metricWaistTitle: 'محيط الخصر العلوي / السفلي',
    metricWhtrTitle: 'مؤشر الخصر إلى الطول (WHtR)',
    metricMetabolicClassTitle: 'التصنيف الأيضي والدهون الحشوية',
    metricMetabolicClassVal: 'مخاطر حشوية مرتفعة (Elevated Visceral Risk)',
    btnViewFullHistory: 'عرض السجل الطبي وتطور القياسات ←',
    cardEncyclopediaTitle: 'الموسوعة الطبية الإكلينيكية',
    badgeNew: 'جديد',
    articleFeaturedTitle: 'الدليل الشامل لمقاومة الإنسولين وتكيس المبايض',
    articleFeaturedDesc: 'تعرف على الجذور الحقيقية لثبات الوزن وكيفية التعامل معها بوجبات متوازنة بدون حرمان.',
    btnReadArticleMore: 'قراءة المقال والمزيد بالموسوعة ←',
    cardSuggestedGuides: 'أدلة وقوائم مختارة لك',
    guideFeaturedTitle: 'كتيب 49 سراً للوزن المثالي بدون دايت',
    guideFeaturedPrice: '15 ر.س',
    guideFeaturedDesc: 'الدليل الأكثر طلباً لتعديل العادات السلوكية وتنسيق القوام دون الشعور بالحرمان.',
    btnBrowseStore: 'تصفح مكتبة الكتب والأدوات الرقمية ←',
    videoBadge: '#فيديو_نصيحة_طبية',
    videoTitle: 'كيف تتعامل مع الجوع المسائي والطلعات المتأخرة؟',
    videoDesc: 'استراتيجية أطباء نيوتري شيفت للتحكم في هرمون الجريلين واختيار وجبات خفيفة ومناسبة من التموينات.',
    btnWatchMoreVideos: 'مشاهدة المزيد في مكتبة الفيديو الطبية ←',
  },
  profileTab: {
    title: 'ملفي الطبي وسجل القياسات',
    desc: 'سجّل أسبوعياً قياسات الوزن ومحيط الخصر وسكر الصائم لمتابعة كفاءة الحرق ومقاومة الأنسولين.',
    formTitle: 'تسجيل قياس وفحص جديد',
    weightLabel: 'الوزن بالكيلوجرام (كجم)*',
    weightPh: 'مثال: 78.5',
    waistLabel: 'محيط الخصر (سم)*',
    waistPh: 'مثال: 88.0',
    glucoseLabel: 'سكر الصائم (اختياري - mg/dL)',
    glucosePh: 'مثال: 95',
    notesLabel: 'ملاحظاتك وأعراضك هذا الأسبوع',
    notesPh: 'كيف كانت مستويات الطاقة والشبع؟ هل واجهت صعوبات في الالتزام أو العزائم والطلعات؟',
    submitBtn: '💾 حفظ وإرسال القياس للطبيب المعالج',
    successMsg: '✓ تم حفظ القياس وإرساله لسجلك الطبي في العيادة بنجاح!',
    historyTitle: 'سجل القياسات السابقة',
    thDate: 'التاريخ',
    thWeight: 'الوزن (كجم)',
    thWaist: 'الخصر (سم)',
    thGlucose: 'السكر (mg/dL)',
    thNotes: 'ملاحظات المتابعة',
    defaultNote: 'تسجيل دوري عبر البوابة',
    erpLabelId: 'رقم الملف الطبي في العيادة (ERP):',
    erpLabelName: 'الاسم المسجل بالملف:',
    erpLabelBlood: 'فصيلة الدم:',
    erpLabelCountry: 'الدولة:',
    erpLabelStatus: 'حالة المتابعة:',
    filesSectionTitle: 'الملفات والخطط العلاجية المعتمدة',
    filesUpdatedBadge: 'محدثة ومعتمدة من العيادة',
    btnDownloadPlan: 'تحميل الخطة ⬇',
    filesEmptyNotice: '📋 ملف خطتك العلاجية قيد المراجعة الطبية.. سيقوم طبيبك المعالج برفعها هنا فور اعتمادها.',
    followUpPhotosEmptyNotice: '📸 لا توجد صور شخصية للمتابعة بعد.. يمكنك رفع صور المتابعة الدورية ليراجعها فريقك الطبي بسرية تامة.',
    followUpPhotosSectionTitle: 'صور شخصية للمتابعة',
    followUpPhotosSectionSubtitle: 'صور التقدم والمتابعة الدورية — تُحفظ بسرية تامة ليراجعها فريقك الطبي فقط.',
    followUpPhotosUploadButton: '+ رفع صورة متابعة',
    followUpPhotosTakePhotoButton: 'التقاط بالكاميرا',
    followUpPhotosPreviewBtn: 'معاينة',
    followUpPhotosThumbnailError: 'تعذر تحميل المعاينة المصغرة',
    btnUploadDocument: '+ رفع فحص أو تحليل',
    recentDateFallback: 'حديث',
    fileStatusApproved: 'معتمد',
    fileStatusPending: 'قيد التدقيق الطبي',
    tableMeasurementsTitle: 'سجل القياسات الأسبوعية',
    btnLogNewMeasurement: '+ تسجيل قياس جديد',
    thUpperWaist: 'الخصر العلوي (سم)',
    thLowerWaist: 'الخصر السفلي (سم)',
    thBmi: 'مؤشر الكتلة (BMI)',
    thAdherence: 'الالتزام',
    adherenceLogged: 'مسجل ✓',
  },
  topicsTab: {
    title: 'الموسوعة الطبية الإكلينيكية',
    desc: 'مقالات وأبحاث طبية مدققة ومبسطة لمساعدتك في فهم لغة جسدك وإشاراته الأيضية.',
    searchPh: 'ابحث في الموضوعات، مثل: الأنسولين، الغدة، ثبات الوزن، العزائم...',
    readMoreBtn: 'قراءة المقال الطبي بالكامل ←',
    articlesTitle: '📚 أحدث المقالات الإكلينيكية المنشورة',
    ghostHubBadge: '🌿 موسوعة نيوتري شيفت الطبية (Ghost CMS)',
    ghostHubDesc:
      'تصفح جميع الموضوعات الطبية، وأحدث المقالات العلمية، والأدلة التفاعلية المجانية مباشرة عبر منصة المحتوى الطبي لنيوتري شيفت.',
    ghostTopicsCta: 'تصفح الموضوعات والتصنيفات الطبية ↗',
    ghostArticlesCta: 'استعراض أحدث المقالات المنشورة ↗',
    ghostGuidesCta: 'الأدلة والمنتجات المجانية ↗',
  },
  authGate: {
    badge: 'بوابة المشتركين الرسمية',
    title: 'سجّل دخولك للوصول إلى خطتك العلاجية',
    desc: 'متابعة قياساتك الأسبوعية، التواصل المباشر مع استشارييك، والوصول الفوري لكافة أدلة التغذية العلاجية المتوافقة مع المائدة والماركت.',
    emailPlaceholder: 'أدخل بريدك الإلكتروني...',
    sendLinkBtn: 'إرسال رابط الدخول السريع',
    noAccount: 'ليس لديك حساب بعد؟',
    createAccountBtn: 'فتح حساب جديد',
    exploreDemoBtn: 'استكشاف واجهة المشترك (وضع المعاينة)',
    featuresDiagnosis: 'التشخيص وعلاج الجذور أولاً',
    featuresDiagnosisDesc: 'نعالج الجذور الهرمونية والأيضية ولا نكتفي بالأعراض السطحية أو جداول الحرمان.',
    btnPasswordOrGoogle: 'تسجيل الدخول بكلمة المرور أو Google',
    dividerOrMagicLink: 'أو الدخول برابط سريع إلى بريدك الإلكتروني',
    sendingText: 'جارٍ الإرسال...',
    magicSuccessMsg: '✓ تم إرسال رابط الدخول السريع بنجاح إلى بريدك! افتح بريدك الآن واضغط على الرابط لتسجيل الدخول فوراً.',
    quoteTitle: 'علاج الجذور الأيضية أولاً',
    quoteDesc: 'نُعالج مقاومة الأنسولين والخلل الهرموني من جذوره ببروتوكولات علمية دقيقة تناسب نمط حياتك.',
    quoteAuthor: '— الفريق الطبي لعيادات نيوتري شيفت',
  },
  customerIntake: {
    heroBadge: 'تفعيل الرعاية الطبية',
    heroTitle: 'فتح وتفعيل ملفك الطبي كـ مريض (مجاناً)',
    heroDesc: 'أكمل بياناتك الشخصية والسريرية لتسجيل ملفك الطبي الرسمي في قاعدة بيانات العيادة والحصول على رقم ملف PAT- الخاص بك والبدء في متابعة مقاساتك مجاناً.',
    heroBtn: 'تفعيل الملف الطبي الآن (مجاناً)',
    modalTitle: 'استمارة تفعيل الملف الطبي الإكلينيكي',
    modalSubtitle: 'سجل بياناتك الطبية لفتح ملفك المعتمد في منظومة نيوتري شيفت للرعاية الصحية.',
    nameLabel: 'الاسم الثلاثي أو الرباعي *',
    namePh: 'مثال: أحمد محمود علي',
    sexLabel: 'النوع (الجنس) *',
    male: 'ذكر',
    female: 'أنثى',
    dobLabel: 'تاريخ الميلاد *',
    mobileLabel: 'رقم الهاتف المحمول (واتساب) *',
    mobilePh: 'مثال: 01012345678',
    countryLabel: 'دولة الإقامة *',
    cityLabel: 'المدينة / المحافظة',
    cityPh: 'مثال: الرياض / جدة',
    goalsLabel: 'الهدف الصحي أو الحالات الصحية السابقة (اختياري)',
    goalsPh: 'مثال: مقاومة أنسولين، خمول غدة، رغبة في نزول الوزن...',
    submitBtn: 'تأكيد وفتح الملف الطبي رسمياً',
    submittingBtn: 'جارٍ فتح الملف في قاعدة البيانات...',
    successTitle: 'تم فتح وتفعيل ملفك الطبي بنجاح! 🎉',
    successDesc: 'تم ربط ملفك الطبي بحسابك بنجاح. رقم ملفك الطبي هو:',
    closeBtn: 'إغلاق ومتابعة',
  },
  reception: {
    deskTitle: 'مكتب الاستقبال وإدارة الحجوزات',
    deskSubtitle: 'متابعة حضور ومواعيد اليوم، الفلترة والبحث المتقدم، وحجز المواعيد الفورية لفرع',
    tabDirectory: 'جدول وقائمة المواعيد',
    tabCalendar: 'التقويم وسعة الأطباء',
    tabBooking: 'حجز موعد جديد',
    quickAppointmentBtn: 'حجز سريع',
    noPatientsYet: 'لا يوجد مرضى مسجلين حتى الآن',
    appointmentDateLabel: 'تاريخ الموعد *',
    doctorScheduleToday: 'جدول دوام الطبيب اليوم',
    checkingSchedule: 'جاري فحص جدول الطبيب...',
    noWorkingHours: 'لا يوجد دوام في هذا اليوم',
    doctorOffDay: 'لا توجد أوقات متاحة (اليوم عطلة للطبيب المختار)',
    noSlotsAvailable: 'لا توجد أوقات متاحة في هذا اليوم للطبيب المختار',
    noScheduleRegistered: 'لا يوجد دوام مسجل في هذا اليوم',
    availableSlots: 'الأوقات المتاحة',
    refresh: 'تحديث',
    loadingSlots: 'جاري تحميل الأوقات المتاحة...',
    available: 'متاح',
    held: 'محجوز مؤقتاً',
    unavailable: 'غير متاح',
    alreadyBooked: 'مشغول بالفعل',
    bookAtTime: 'حجز عند',
    failedToLoadSlots: 'تعذر تحميل المواعيد المتاحة لهذا الطبيب.',
    patientSearchLabel: 'اسم المريض أو رقم الهاتف *',
    patientSearchPlaceholder: 'ابحث بالاسم أو رقم الهاتف أو PAT-XXXXX...',
    clearSelection: 'مسح الاختيار',
    registerNewPatientPrompt: 'تسجيل مريض جديد (غير موجود في قاعدة البيانات)',
    noResultsFor: 'لا توجد نتائج لـ',
    registerNewPatient: 'تسجيل مريض جديد',
    patientSelectedPrefix: '✓ تم الاختيار:',
    recentPatientsTitle: 'أحدث المرضى المسجلين',
    searchResultsTitle: 'نتائج البحث',
    loadingRecentPatients: 'جاري تحميل أحدث المرضى...',
    recentCountBadge: 'مرضى',
    loadMorePatients: 'تحميل 5 مرضى إضافيين',
    loadingMorePatients: 'جاري تحميل المزيد...',
    allPatientsLoaded: 'تم تحميل جميع المرضى',
    searchPatientsError: 'تعذر تحميل قائمة المرضى. يرجى المحاولة مرة أخرى.',
    retryLoadPatients: 'إعادة المحاولة',
    bookNewAppointment: 'حجز موعد جديد في العيادة',
    bookingSubtitle: 'تسجيل حضور فوري، كشوفات أولى، أو متابعات لفرع',
    defaultDurationPrefix: 'مدة الكشف الافتراضية:',
    minutesUnit: 'دقيقة',
    stepPatientTitle: 'اختيار المريض',
    stepPatientDesc: 'ابحث برقم الهاتف، الاسم، أو كود PAT',
    badgeSelected: 'تم التحديد',
    changePatient: 'تغيير المريض',
    stepServiceTitle: 'الطبيب المعالج والخدمة المطلوبة',
    stepServiceDesc: 'حدد الاستشاري ونوع الكشف أو الباقة السريرية',
    practitionerLabel: 'الطبيب / الاستشاري *',
    serviceTypeLabel: 'نوع الخدمة السريرية *',
    categoryAll: 'الكل',
    categoryConsultation: 'كشوفات واستشارات',
    categoryFollowUp: 'متابعات دورية',
    categoryPackage: 'باقات التغذية',
    loadingServices: 'جاري تحميل الخدمات السريرية المعتمدة...',
    noServicesFound: 'لم يتم العثور على خدمات مسجلة',
    badgeConsultation: 'كشف واستشارة',
    badgeFollowUp: 'متابعة دورية',
    badgePackage: 'باقة علاجية',
    stepSlotTitle: 'اختيار التاريخ والموعد المتاح',
    stepSlotDesc: 'حدد اليوم وموعد الحضور في العيادة',
    stepNotesTitle: 'ملاحظات الزيارة أو الكشف (اختياري)',
    notesPlaceholder: 'أي ملاحظات تخص حالة المريض أو تفاصيل الحضور...',
    summaryTitle: 'ملخص الحجز والتأكيد الفوري',
    badgeReady: 'جاهز للتسجيل',
    summaryPatient: 'المريض:',
    summaryDoctor: 'الطبيب:',
    summaryDateTime: 'الموعد والتاريخ:',
    summaryFee: 'الرسوم المستحقة:',
    submittingBooking: 'جاري تأكيد وتسجيل الحجز...',
    confirmBookingBtn: 'تأكيد وتسجيل الحجز',
    bookingErrorGeneric: 'حدث خطأ أثناء تسجيل الموعد.',
    defaultServiceName: 'كشف عيادة',
    bookingSuccessTitle: 'تم تسجيل وتأكيد الحجز بنجاح!',
    bookingSuccessSubtitle: 'تم إنشاء وتأكيد الحجز بنجاح مع تحديث جدول اليوم',
    queueNumber: 'رقم الدور (Queue)',
    appointmentCode: 'كود الموعد:',
    service: 'الخدمة:',
    dateTime: 'التوقيت والتاريخ:',
    recordedFee: 'الرسوم المسجلة:',
    perCatalog: 'حسب التسعيرة',
    today: 'اليوم',
    viewInSchedule: 'عرض في جدول المواعيد',
    bookAnother: 'تسجيل موعد آخر +',
    directoryTitle: 'جدول وقائمة المواعيد',
    searchPlaceholder: 'ابحث باسم المريض أو الهاتف أو كود الموعد...',
    filterAll: 'كل الحالات',
    filterScheduled: 'مجدول',
    filterCheckedIn: 'حاضر بالعيادة',
    filterClosed: 'مكتمل',
    filterCancelled: 'ملغي',
    filterNoShow: 'لم يحضر',
    presetToday: 'اليوم',
    presetTomorrow: 'غداً',
    presetWeek: 'خلال 7 أيام',
    presetCustom: 'تاريخ مخصص',
    allDoctors: 'جميع الأطباء',
    queueCol: 'الدور',
    timeCol: 'الموعد',
    patientCol: 'المريض',
    doctorCol: 'الطبيب',
    serviceCol: 'نوع الخدمة',
    feeCol: 'الرسوم',
    statusCol: 'الحالة',
    actionsCol: 'الإجراءات',
    noAppointmentsFound: 'لم يتم العثور على أي مواعيد مطابقة لخيارات البحث.',
    bookFirstAppointment: 'تسجيل أول موعد الآن',
    checkInAction: 'تسجيل الحضور',
    closeAction: 'إنهاء الموعد',
    cancelAction: 'إلغاء',
  },
  financial: {
    deskTitle: 'الشؤون المالية والخزينة',
    deskSubtitle: 'متابعة الإيرادات والمقبوضات اليومية، سجل الفواتير، وتقفيل الوردية والخزينة لعيادات نيوتري شيفت',
    navLabel: 'الشؤون المالية والخزينة',
    tabOverview: 'المؤشرات العامة والفواتير',
    tabInvoices: 'سجل الفواتير والمقبوضات',
    tabPayments: 'سجل المقبوضات والمدفوعات',
    tabRefunds: 'المرتجعات والإشعارات الدائنة',
    tabShiftCloseout: 'الخزينة وتقفيل الوردية',
    tabInsurance: 'فواتير ومطالبات التأمين',
    tabAccruals: 'مستحقات الأطباء والعمولات',
    paymentsLedgerTitle: 'سجل المقبوضات وسندات القبض',
    refundsTitle: 'المرتجعات والإشعارات الدائنة',
    insuranceTitle: 'فواتير ومطالبات التأمين الطبي',
    accrualsTitle: 'مستحقات ونسب الأطباء',
    comingSoonAccrualsTitle: 'نظام مستحقات وعمولات الأطباء (قريباً)',
    comingSoonAccrualsDesc: 'جاري ربط العقود ونسب الأطباء والرواتب مع ERPNext للمرحلة الثانية.',
    accrualsSubTitle: 'متابعة مستحقات وعمولات الأطباء والممارسين الصحيين ونسب العيادة ومطابقة التحصيلات النقدية',
    doctorShare: 'مستحقات الطبيب',
    clinicMargin: 'عائد العيادة المتبقي',
    effectiveSplitRate: 'متوسط نسبة الأطباء',
    settlePeriod: 'تسوية المستحقات',
    settlementSuccess: 'تم تسجيل قيد صرف المستحقات في ERPNext بنجاح',
    settledStatus: 'تمت التسوية',
    pendingStatus: 'قيد الصرف',
    todayCollections: 'مقبوضات اليوم',
    unpaidInvoices: 'فواتير غير مسددة',
    mtdRevenue: 'مبيعات الشهر',
    creditNotes: 'إجمالي المرتجعات',
    recordPayment: 'تسجيل سداد',
    quickCollect: 'تحصيل سريع',
    closeShift: 'إغلاق الوردية الحالية',
    printReceipt: 'طباعة إيصال (80mm)',
    shareWhatsApp: 'مشاركة عبر واتساب',
    refundAction: 'إصدار استرداد / إشعار دائن',
    cashDrawer: 'صندوق النقدية (الدرج)',
    countedCash: 'النقدية الفعلية المحصية',
    expectedCash: 'النقدية المتوقعة بالدرج',
    discrepancy: 'الفارق (عجز / فائض)',
    paymentMethods: {
      cash: 'نقداً',
      card: 'بطاقة بنكية / فيزا',
      transfer: 'تحويل بنكي / إنستاباي',
      insurance: 'تأمين طبي',
    },
    invoiceStatus: {
      paid: 'مدفوعة بالكامل',
      unpaid: 'غير مسددة',
      partlyPaid: 'مسددة جزئياً',
      overdue: 'متأخرة السداد',
      return: 'مرتجع / ملغاة',
    },
  },
  adminShell: {
    roles: {
      admin: 'مدير النظام',
      clinic_manager: 'مدير العيادة',
      receptionist: 'مكتب الاستقبال',
      dietitian: 'أخصائي التغذية',
      nurse: 'طاقم التمريض',
      accountant: 'المحاسب المالي',
      staff: 'طاقم العيادة',
    },
    groups: {
      dailyOps: 'العمليات والمتابعة اليومية',
      caseFollowups: 'متابعة الحالات',
      communications: 'مركز التواصل',
      referrals: 'مركز الإحالات الطبية والتوجيه',
      financial: 'مركز الإيرادات والخزينة',
      catalog: 'كتالوج الخدمات والباقات',
      clinicalVault: 'الخطط والمستندات الطبية',
      systemConfig: 'الإعدادات العامة والتحكم',
    },
    nav: {
      dashboard: 'لوحة التحكم والمؤشرات',
      appointments: 'مكتب الاستقبال والحجوزات',
      queue: 'شاشة انتظار المرضى',
      patients: 'سجل المرضى والمشتركين',
      onlineCare: 'المتابعات الأونلاين',
      onlineCareSessions: 'جلسات الفيديو المباشرة',
      onlineCareAssessments: 'تدقيق الاستبيانات',
      onlineCarePlans: 'الخطط الغذائية المستحقة',
      clinicCare: 'متابعات العيادات',
      clinicCareSessions: 'كشوفات وجلسات العيادة',
      clinicCareAssessments: 'استبيانات وفحوصات العيادة',
      clinicCarePlans: 'الخطط الغذائية للعيادات',
      vitalsHub: 'السجل الصحي والقياسات',
      notifications: 'الاشعارات و التنبيهات',
      notificationsInbox: 'صندوق الإشعارات والوارد',
      notificationsBroadcast: 'استوديو إرسال الإشعارات',
      notificationsSent: 'سجل الإشعارات المرسلة',
      notificationsPreferences: 'إعدادات القنوات والتفضيلات',
      communications: 'الحملات و المراسلات',
      commsChat: 'المحادثات المباشرة',
      commsCampaigns: 'الحملات والرسائل الجماعية',
      commsLogs: 'سجل الرسائل والتسليم',
      commsProviders: 'بوابات ومزودي الخدمة',
      workflows: 'مسارات العمل والأتمتة',
      aiPlatform: 'منصة الذكاء الاصطناعي',
      aiAccounts: 'الحسابات والخزينة المشفرة',
      aiProviders: 'المزودون والمخططات',
      aiProfiles: 'ملفات التوجيه والبدائل',
      aiUsage: 'الاستهلاك والحصص',
      referrals: 'مركز الإحالات والتوجيه',
      referralsOutbound: 'الإحالات الصادرة والمتابعة',
      referralsInbound: 'منصة فحص واستقبال الإحالات',
      referralsDirectory: 'دليل المراكز والشبكة الطبية',
      referralsAnalytics: 'مؤشرات الإنجاز وزمن الاستجابة',
      invoices: 'سجل الفواتير',
      payments: 'سجل المقبوضات',
      refunds: 'المرتجعات',
      closeout: 'تقفيل الوردية',
      insurance: 'التأمين الطبي',
      accruals: 'مستحقات الأطباء',
      subscriptions: 'الاشتراكات وتدقيق التحويل',
      subscriptionsPending: 'طلبات التحويل المعلقة',
      subscriptionsActive: 'سجل الاشتراكات الفعالة',
      catalogServices: 'الخدمات الإكلينيكية',
      catalogPackages: 'الباقات العلاجية',
      catalogPractitioners: 'تخصيصات الأطباء',
      catalogDiscounts: 'الخصومات والعروض المؤقتة',
      clinicalDocuments: 'خزينة الخطط والمستندات',
      settingsFacility: 'إعدادات المنشأة والتشغيل',
      settingsGeneral: 'الملف التعريفي والمنشأة',
      settingsBranches: 'فروع ومقرات المنشأة',
      settingsQueueDisplay: 'صالة الانتظار والشاشات',
      settingsBookingPolicies: 'سياسات وقواعد الحجز',
      settingsCurrencies: 'العملات وأسعار الصرف',
      settingsStaff: 'إدارة الطاقم والصلاحيات',
      settingsPrivileges: 'مصفوفة الأدوار والصلاحيات',
      settingsStaffAccounts: 'إدارة حسابات الطاقم',
      settingsPortalUsers: 'حسابات بوابة العملاء',
      settingsStaffRoster: 'جدول دوام الطاقم والورديات',
      settingsHolidays: 'العطلات الرسمية والإجازات',
      settingsSecurity: 'الأمان والتكاملات والنظام',
      settingsAudit: 'سجل العمليات والأمان',
      settingsIntegrations: 'بوابات الربط والتكاملات',
      settingsSystem: 'ملف التكوين والتشخيص',
    },
    badges: {
      live: 'مباشر',
      newBadge: 'جديد',
      remote: 'عن بُعد',
      adminBadge: 'مدير',
    },
    routes: {
      appointments: 'مكتب الاستقبال المباشر',
      queue: 'شاشة انتظار المرضى',
      patients: 'سجل المرضى والمشتركين',
      financial: 'مركز الإيرادات والخزينة',
      notifications: 'الاشعارات و التنبيهات',
      communications: 'مركز التواصل والمراسلات',
      catalog: 'كتالوج الخدمات والباقات',
      documents: 'خزينة الخطط والمستندات',
      staff: 'إدارة الطاقم والصلاحيات',
      security: 'الأمان والتكاملات والنظام',
      settings: 'إعدادات المنشأة والتشغيل',
      ops: 'حالة العمليات والخوادم',
      dashboard: 'لوحة التحكم والمؤشرات',
    },
    topBar: {
      connectedServer: 'متصل بالخادم',
      patientPortalLink: 'بوابة المرضى',
      shiftHoursPrefix: 'الدوام:',
      commandPaletteTrigger: 'بحث سريع...',
      commandPalettePlaceholder: 'ابحث بالاسم، رقم الهاتف، البريد، أو كود المريض...',
      commandPaletteTitle: 'بحث سريع عن مريض (Ctrl+K)',
      commandPaletteEmpty: 'لم يتم العثور على مريض يطابق هذا البحث.',
      commandPaletteLoading: 'جاري تحميل سجل المرضى...',
      commandPaletteError: 'تعذر تحميل سجل المرضى. يرجى المحاولة مرة أخرى.',
      commandPaletteRetry: 'إعادة المحاولة',
      languageToggleAria: 'تغيير اللغة',
      languageArabic: 'العربية',
      languageEnglish: 'English',
      branchPrefix: 'الفرع:',
      minutesShort: 'دقيقة',
      visitShort: 'كشف',
      logout: 'تسجيل الخروج',
    },
    drawer: {
      activeUserPrefix: 'المستخدم الحالي:',
      openMenuAria: 'فتح القائمة الرئيسية',
      closeMenuAria: 'إغلاق القائمة',
      consoleTagline: 'Nutrishift Clinic Console',
      adminConsoleBadge: 'لوحة الإدارة',
      brandName: 'نيوتري شيفت',
    },
  },
};

// ============================================================================
// 2. EGYPT (eg) - Clean natural titles + authentic Egyptian colloquial warmth
// ============================================================================
const egTranslations: PortalTranslations = {
  sidebar: {
    hub: 'لوحة التحكم',
    profile: 'الملف الطبي',
    packages: 'الحجز والاشتراك',
    products: 'الكتب و المنتجات',
    topics: 'المواضيع الطبية',
    contact: 'تواصل معانا',
    demoMode: 'وضع المعاينة (Demo Mode)',
    demoExit: 'خروج',
    hello: 'أهلاً بيك،',
    activeMember: 'عضوية نشطة (مصر)',
    guestUser: 'منوّر البوابة',
    signOut: 'خروج',
    signIn: 'تسجيل الدخول',
    openAccount: 'فتح حساب جديد',
    brandTagline: 'بوابة المشتركين',
    subStatusLabel: 'حالة اشتراكك',
    manageAccountTitle: 'تعديل بياناتي',
  },
  packagesTab: {
    badge: 'إدارة المواعيد والاشتراكات',
    title: 'الحجز والاشتراك',
    desc: 'إدارة مواعيدك واستشاراتك الطبية، ومتابعة حالة اشتراكك الحالي وباقات الرعاية والفواتير المعتمدة.',
    activePlanPill: '✓ خطتك النشطة حالياً',
    activePlanDefaultName: 'عضوية المتابعة وتظبيط المقاسات',
    activePlanDefaultDesc: 'حسابك معتمد ومسجل في قاعدة بيانات عيادات نيوتري شيفت.',
    msgDoctor: 'كلمنا وراسل الدكتور المعالج',
    manageUpgrade: 'ترقية الباقة وتجديد الاشتراك',
    choosePlan: 'اشترك الآن في الباقة',
    starterName: 'باقة المتابعة الأساسية وتظبيط المقاسات',
    starterBadge: 'أكلات البيت وتظبيط اللبس',
    starterSub: 'مخصصة للراغبين في تعديل أسلوب حياتهم وتظبيط مقاسات الخصر والبطن بدون حرمان.',
    starterPeriod: 'شهرياً',
    starterFeature1: 'خطة تغذية علاجية متفصلة على تحاليلك بأكلات المطبخ اللي بتحبها',
    starterFeature2: 'متابعة أسبوعية دقيقة للوزن ومقاسات الوسط والبطن على البوابة',
    starterFeature3: 'الوصول الكامل لمكتبة الوصفات والبدائل الذكية بأكلات البيت',
    starterFeature4: 'دعم وإجابة استفساراتك الطبية من دكاترتنا خلال 48 ساعة',
    starterWaText: 'أهلاً دكتور، حابب أستفسر وأشترك في "باقة المتابعة الأساسية" علشان أبدأ خطتي العلاجية.',
    vipName: 'باقة الرعاية الشاملة VIP 🌟',
    vipBadge: 'الأكتر اختياراً ونتائج',
    vipSub: 'مخصصة لكسر ثبات الميزان، علاج مقاومة الإنسولين، وتكيس المبايض بمتابعة دقيقة مع دكاترة العيادة.',
    vipPeriod: 'شهرياً',
    vipFeature1: 'كل مميزات الباقة الأساسية مع فحص وتدقيق كامل لكل تحاليلك',
    vipFeature2: 'متابعة يومية مباشرة مع دكاترة العيادة على واتساب مخصص ليك',
    vipFeature3: 'تعديل فوري لنظامك مع عزومات البيت، الخروجات، والمناسبات',
    vipFeature4: 'جلسة استشارة فيديو كل أسبوعين مع استشاري التغذية العلاجية',
    vipFeature5: 'تحليل دوري لنتائج فحص مقاومة الإنسولين، الغدة، والدهون الثلاثية',
    vipFeature6: 'تحميل فوري ومجاني لكل الكتب والأدوات الرقمية الإكلينيكية',
    vipWaText: 'أهلاً دكتور، عايز أشترك في "باقة الرعاية الشاملة VIP" وأبدأ المتابعة المباشرة وتظبيط الخطة.',
    intensiveName: 'معسكر الـ 90 يوم الأيضي المكثف',
    intensiveBadge: 'تغيير جذري لمقاومة الإنسولين',
    intensiveSub: 'بروتوكول طبي مكثف لكسر ثبات الوزن العنيد وإعادة ضبط الحرق وهرمونات الشبع.',
    intensivePeriod: 'لمدة 3 شهور كاملة',
    intensiveFeature1: 'تحديث أسبوعي مستمر لبروتوكول الأكل علشان تسرع حرق الدهون العنيدة',
    intensiveFeature2: 'جلستان شهرياً مع استشاري التغذية المشرف على حالتك بالعيادة',
    intensiveFeature3: 'متابعة مستمرة لمستويات سكر الدم والطاقة بدون أي هبوط أو دوخة',
    intensiveFeature4: 'دعم طبي سريع ومباشر 7 أيام في الأسبوع بدون تأخير',
    intensiveFeature5: 'عضوية دائمة في مجتمع NutriShift النخبوي',
    intensiveWaText: 'أهلاً دكتور، حابب أنضم لـ "معسكر الـ 90 يوم المكثف" لكسر ثبات الميزان وتظبيط الحرق.',
    eliteName: 'باقة النخبة (VIP Elite Concierge)',
    eliteBadge: 'رعاية يومية خاصة لرجال الأعمال',
    eliteSub: 'إشراف يومي متكامل لرجال الأعمال وصعوبة الالتزام مع تنسيق كامل لجداول السفر والمطاعم.',
    elitePeriod: 'شهرياً',
    eliteFeature1: 'تنسيق خاص ومباشر مع استشاري العيادة عبر خط ساخن مخصص',
    eliteFeature2: 'جلستان أسبوعياً لمتابعة وتعديل الخطة مع الفريق الطبي',
    eliteFeature3: 'تنسيق يومي لوجبات الفنادق والمطاعم أثناء السفر والاجتماعات',
    eliteFeature4: 'استجابة طارئة ودعم خلال ساعة واحدة على مدار اليوم',
    eliteWaText: 'أهلاً دكتور، أود الاشتراك في باقة النخبة VIP Elite وتنسيق التواصل المباشر مع استشاري العيادة.',
    popularTierTag: 'الخيار الأكتر طلباً بالعيادة ⭐',
    tierMonthlySuffix: '/ شهرياً',
    tierIncludesCare: '✓ شاملة المتابعة الطبية وتحديث الخطة بأكلات البيت',
    btnSelectAndSubscribe: 'اختيار الخطة والاشتراك',
    invoicesTitle: 'سجل الاشتراكات والفواتير المعتمدة',
    invoicesDesc: 'فواتيرك الضريبية وإيصالات السداد الرسمية الصادرة باسمك من الإدارة المالية للعيادة.',
    invoicesSyncBadge: 'مزامنة فورية مع الحسابات المعتمدة ✓',
    currencyLabel: 'العملة:',
    availablePlansBadge: 'خطط الرعاية الإكلينيكية المعتمدة',
    availablePlansTitle: 'باقات المتابعة والعلاج المتاحة',
    availablePlansDesc: 'اختر الخطة العلاجية الأنسب لأهدافك وابدأ المتابعة المباشرة مع دكاترة العيادة.',
    tab_1m: 'شهر واحد',
    tab_3m: '3 شهور',
    tab_6m: '6 شهور',
    tab_12m: '12 شهر',
    savingsBadge: 'توفير إضافي',
    bestValueBadge: 'أفضل قيمة',
    approxLabel: 'حوالي',
    monthSuffix: 'شهر',
    discountOff: 'خصم',
    subscriptionsTabTitle: 'الاشتراكات وخطط الرعاية',
    receiptsTabTitle: 'الفواتير والإيصالات المعتمدة',
    subscriptionSectionTitle: 'الاشتراك والباقات والفواتير',
    subscriptionSectionDesc: 'حالة اشتراكك الحالي بالعيادة، استكشاف باقات الرعاية المتكاملة، ومراجعة الفواتير المعتمدة.',
    freeTierTitle: 'باقة المتابعة الأساسية والملف الطبي المجاني',
    freeTierDesc: 'ملفك الطبي مفعل على الباقة الأساسية المجانية. يمكنك تسجيل مقاساتك ومتابعة مؤشراتك الحيوية مع أطباء العيادة مجاناً، أو الترقية للحصول على أنظمة غذائية مخصصة ومتابعة يومية.',
    freeTierBadge: 'الباقة المجانية ✓',
    upgradeToPaidBtn: 'ترقية إلى باقة رعاية متكاملة ↓',
    noActiveSubscription: 'لا يوجد اشتراك مدفوع مفعل حالياً.',
    enrolledPlanLabel: 'الخطة الحالية:',
    enrolledDoctorLabel: 'الطبيب المعالج:',
    statusActiveLabel: 'نشط ومعتمد ✓',
  },
  productsTab: {
    title: 'مكتبة الكتب والأدوات الرقمية الإكلينيكية',
    desc: 'كتب التغذية المتخصصة و الملفات والادوات و المنتجات المصصمة من نيوتري شيفت',
    downloadGuide: 'تحميل وقراءة الدليل',
    pages: 'صفحة',
    rating: 'تقييم',
    categoryClinical: 'أدلة إكلينيكية',
    categoryProtocols: 'بروتوكولات علاجية',
    categoryApplied: 'أدلة تطبيقية',
    categorySupplements: 'المكملات والعقاقير',
    saveText: 'خصم 80%',
    bestsellerBadge: 'الكتيب الأكثر مبيعاً 📘',
    viewDetailsBtn: 'شوف التفاصيل واطلب من الموقع 🌐',
    chatOrderBtn: '💬 اطلب علطول وكلم الدكتور واتساب',
    purchasedSectionTitle: '📁 كتبي وأدواتي المقتناة (جاهزة للتحميل)',
    purchasedBadge: 'تم الشراء',
    purchasedDesc: 'النسخة الرقمية الكاملة + ضمان الاسترداد والتحديثات المستمرة.',
    openBookBtn: 'فتح الكتاب 📖',
    openResourceBtn: 'فتح المورد ↗',
    clinicResourceDesc: 'دليل أو أداة علاجية أتاحها لك فريق العيادة.',
    emptyLibraryTitle: 'لم تقم باقتناء أي كتب أو أدوات رقمية بعد',
    emptyLibraryDesc: 'تصفح الكتب والأدوات الرقمية المقترحة أدناه لاقتنائها والبدء في تطبيقها فوراً.',
    browseStoreBtn: 'تصفح الكتب والأدوات المقترحة 🛒',
    downloadOfflineBtn: 'تحميل نسخة أوفلاين 📥',
    accessTypeIncluded: 'مشمول باشتراكك ✓',
    accessTypeAdminGrant: 'مُتاح من العيادة',
    upcomingBadge: 'قريباً في المتجر ⏳',
    upcomingTitle: 'كتب وأدوات رقمية هتنزل قريب',
    upcomingDesc: 'دكاترتنا بيجهزوا أدلة ووصفات جديدة بأكلات البيت وحلول لمقاومة الإنسولين هتنزل قريب جداً.',
    upcomingItem1Title: 'دليل مقاومة الإنسولين وتكيس المبايض بأكلات البيت',
    upcomingItem1Desc: 'بروتوكول علاجي متكامل لتنظيم الهرمونات وتنشيط الحرق ومحاربة تكيسات المبايض بدون حرمان.',
    upcomingItem1Features: [
      'خطة وجبات مخصصة لتثبيت مستويات السكر والإنسولين في الدم',
      'دليل المكملات الطبيعية والبدائل الاقتصادية المتاحة بالصيدليات',
      'استراتيجيات الصيام المتقطع الذكي المناسب لهرمونات المرأة',
    ],
    upcomingItem2Title: 'موسوعة 100 وجبة صحية وسريعة ولذيذة',
    upcomingItem2Desc: 'وصفات شهية بمكونات البيت وسعرات محسوبة بدقة بدون تعقيد أو تكلفة إضافية.',
    upcomingItem2Features: [
      '100 وصفة سهلة التحضير في أقل من 20 دقيقة بمكونات البيت',
      'جدول السعرات والماكروز (بروتين، كارب، دهون) لكل وجبة',
      'قسم مخصص للحلويات الصحية وبدائل الشوكولاتة بدون سكر',
    ],
    upcomingItem3Title: 'مفكرة تتبع العادات والمقاسات الأسبوعية',
    upcomingItem3Desc: 'دفتر عملي تفاعلي لتوثيق مقاساتك الأسبوعية والتزامك بعادات الحرق الذكية.',
    upcomingItem3Features: [
      'جداول تفصيلية لتوثيق مقاسات الخصر والبطن والأرداف أسبوعياً',
      'متتبع شرب الماء، النوم الجيد، والنشاط الحركي اليومي',
      'نظام نقاط التحفيز النفسي لمنع الانتكاس والحفاظ على الشغف',
    ],
    notifyBtn: 'عرفني أول ما ينزل 🔔',
    badgeMostPopular: 'الأكثر تحميلاً',
    guide1Title: 'أسرار الوصول للوزن المثالي بدون دايت (أكلات البيت)',
    guide1Sub: '49 سر وحيلة عملية للوصول لوزنك المثالي بدون دايت قاسي وبأكلات بيتك',
    guide1Desc: 'كتيب إكلينيكي مفصل بالجرامات والماكروز يضم أكلات البيت المحبوبة بأسلوب علاجي يخفض مقاومة الإنسولين.',
    guide1Type: 'الكتيب الأكتر مبيعاً 📘',
    guide1Highlights: [
      '49 سر وحيلة ذكية لضبط وزنك ومقاساتك بدون حرمان بأكلات البيت',
      'معتمد ومراجع إكلينيكياً من أطباء واستشاريي نيوتري شيفت',
      'بيشتغل على كل الموبايلات والتابلت والكمبيوتر في المتصفح',
      'الملف هيفضل معاك مدى الحياة بدون أي اشتراك شهري',
    ],
    guide1WaText: 'أهلاً دكتور، حابب أطلب كتيب "أسرار الوصول للوزن المثالي بدون دايت".',
    guide2Title: 'بروتوكول كسر ثبات الميزان وعلاج مقاومة الإنسولين',
    guide2Sub: 'خارطة طريق طبية خطوة بخطوة لاستعادة حساسية الإنسولين بدون تجويع',
    guide2Desc: 'خارطة طريق طبية خطوة بخطوة لاستعادة حساسية الإنسولين بدون تجويع أو هبوط طاقة.',
    guide2Type: 'دليل علاجي تفاعلي (PDF)',
    guide2Highlights: [
      'دليل الـ 49 خطأ وبدائلها العملية لإنقاص الوزن وتظبيط المقاسات',
      'حلول ذكية لكسر ثبات الميزان وإعادة تنشيط الحرق بدون حرمان',
      'تحميل فوري مباشر وملكية دائمة للأبد على موبايلك',
    ],
    guide2WaText: 'أهلاً دكتور، حابب أطلب "بروتوكول كسر ثبات الميزان وعلاج مقاومة الإنسولين".',
    guide3Title: 'الأداة السحرية للتحكم في الأكل العاطفي وعزومات الليل',
    guide3Sub: 'مبنية على الإرشادات العالمية للجمعية البريطانية للتغذية (BDA)',
    guide3Desc: 'طرق عملية وذكية للتعامل مع نوبات الجوع بالليل وعزومات البيت والأكل العاطفي بدون ما تبوظ الدايت.',
    guide3Type: 'أداة تفاعلية وتطبيقية 📘',
    guide3Highlights: [
      'طرق واستراتيجيات عملية للتحكم في الجوع العاطفي ونوبات الليل',
      'مبنية على توصيات الجمعية البريطانية للتغذية العلاجية (BDA)',
      'أداة تفاعلية للموبايل + نسخة جاهزة للطباعة وتفريغ اليوميات',
      'وصول دائم وتحديثات مجانية مستمرة بدون أي اشتراك',
    ],
    guide3WaText: 'أهلاً دكتور، حابب أطلب كتيب "الأداة السحرية للتحكم في الأكل العاطفي".',
    guide4Title: 'الدليل الصيدلاني للمكملات وفيتامينات الأيض',
    guide4Desc: 'المكملات التي تحتاجها فعلاً والبدائل الاقتصادية المتاحة محلياً لتوفير أموالك وتجنب المنتجات غير الفعالة.',
  },
  contactTab: {
    title: 'تواصل معانا',
    desc: 'دكاترتنا مستعدين يجاوبوك على أي سؤال ويتابعوا خطتك خطوة بخطوة.',
    waTitle: 'واتساب العيادة المباشر',
    waDesc: 'رد سريع وتواصل مباشر مع أطباء العيادة طوال ساعات العمل اليومية.',
    waBtn: 'محادثة الدكتور على الواتساب 🟢',
    waContactMsg: 'أهلاً%20يا%20دكتور،%20أنا%20مشترك%20في%20بوابة%20نيوتري%20شيفت%20وعندي%20استفسار%20عن%20نظامي',
    tgTitle: 'بوت المتابعة عبر تيليجرام',
    tgDesc: 'تحديثات البروتوكول وتذكير القياسات الدورية والتنبيهات الطبية.',
    tgBtn: 'فتح بوت تيليجرام ✈️',
    mailTitle: 'البريد الإلكتروني للعيادة',
    mailDesc: 'لإرسال ملفات التحاليل المعملية والتقارير الطبية بصيغة PDF.',
    hoursTitle: 'ساعات العمل والدعم الطبي',
    hoursDesc: 'يومياً من 10:00 صباحاً حتى 10:00 مساءً (بتوقيت القاهرة ومكة).',
  },
  hubTab: {
    heroBadgeOngoing: 'دكاترتك متابعينك خطوة بخطوة',
    welcomePrefix: 'منوّر يا،',
    welcomeSubtitle: 'ملخص مؤشراتك الحيوية وخطتك العلاجية النشطة اليوم',
    heroPlanNotice: 'أهلاً بيك في بوابتك العلاجية — من هنا تقدر تتابع مقاساتك، تطّلع على ملفك الطبي وخطتك بأكلات البيت بدون حرمان، وتدير مواعيدك واشتراكاتك بسهولة.',
    btnManageBookings: '📅 إدارة الحجز والاشتراكات',
    btnViewProfile: '📁 عرض ملفك الطبي',
    statLastWeight: 'آخر ميزان',
    statKg: 'كجم',
    statBmi: 'مؤشر الكتلة (BMI)',
    statBmiDanger: 'سمنة مفرطة (درجة ثالثة)',
    statusActive: 'عضوية نشطة (مصر)',
    statusGuest: 'وضع المعاينة',
    latestBmi: 'مؤشر كتلة الجسم (BMI)',
    waistRatio: 'نسبة الخصر إلى الطول',
    metabolicState: 'حالة الحرق والمرونة الأيضية',
    viewFullProfile: 'عرض الملف وقياسات المتابعة ←',
    recentPrescriptions: 'نظام أكلك وتوصيات الدكتور الأخيرة',
    activeClinicalPlan: 'الخطة الغذائية الحالية',
    cardWeightTitle: 'الوزن الحالي بالميزان',
    cardWeightGoal: 'الهدف المستهدف:',
    cardWaterTitle: 'شرب المية النهاردة',
    cardWaterUnit: 'لتر',
    cardWaterCupsSuffix: 'كوباية',
    addCupBtn: '+كوباية (250ml)',
    resetWaterBtn: 'تصفير',
    cardCaloriesTitle: 'السعرات المستهدفة',
    cardCaloriesUnit: 'سعرة / يوم',
    cardProtein: 'بروتين:',
    cardFat: 'دهون:',
    cardCarb: 'كارب:',
    cardMetabolicTitle: 'حالة الحرق والمرونة الأيضية',
    cardMetabolicVal: 'حرقك شغال بكفاءة عالية',
    cardFastingLabel: 'ساعات الصيام المتقطع:',
    cardFastingVal: '16/8 ساعات',
    appointmentTitle: 'ميعاد استشارتك الجاية مع الدكتور',
    appointmentSubtitle: 'مراجعة تحاليل مقاومة الإنسولين ومعدل نزول الدهون',
    doctorLabel: 'الطبيب المعالج:',
    doctorVal: 'د. محمود & الفريق الإكلينيكي',
    appointmentDateLabel: 'الميعاد:',
    appointmentDateVal: 'الخميس القادم • الساعة 7:00 مساءً',
    rescheduleBtn: 'تغيير الميعاد أو سؤال الدكتور مسبقاً',
    guidesBoxTitle: 'الأدلة والوصفات المعتمدة ليك',
    guidesBoxSubtitle: 'كتيبات وقوائم طعام مخصصة لحالتك بأكلات البيت بدون حرمان',
    viewAllGuidesBtn: 'عرض الكل',
    guideItem1Title: 'دليل الوجبات الأيضية (50 وجبة)',
    guideItem1Desc: 'حسابات دقيقة للماكروز والمؤشر الجلايسيمي بأكلات البيت',
    guideItem2Title: 'بروتوكول كسر ثبات الميزان وتنشيط الحرق الأيضي',
    guideItem2Desc: 'إعادة ضبط هرمونات الليبتين والغدة الدرقية من غير جوع',
    openBtn: 'فتح',
    readBtn: 'قراءة',
    cardProgressTitle: 'تطور مقاساتك ونزول الدهون',
    metricWaistTitle: 'مقاس البطن والوسط',
    metricWhtrTitle: 'نسبة مقاس وسطك لطولك (WHtR)',
    metricMetabolicClassTitle: 'تقييم الحرق والدهون الحشوية',
    metricMetabolicClassVal: 'مخاطر حشوية مرتفعة (Elevated Visceral Risk)',
    btnViewFullHistory: 'شوف كل قياساتك وتطور وزنك ←',
    cardEncyclopediaTitle: 'مقالات طبية تفيدك',
    badgeNew: 'مهم تقراه',
    articleFeaturedTitle: 'إزاي تتعامل مع عزومات البيت وتكسر ثبات الميزان؟',
    articleFeaturedDesc: 'حلول ذكية تاكل بيها من أكل البيت مع العيلة وماتحسش بحرمان ولا وزنك يثبت.',
    btnReadArticleMore: 'اقرأ المقال وباقي المواضيع ←',
    cardSuggestedGuides: 'أدلة ووصفات مقترحة ليك',
    guideFeaturedTitle: 'كتيب 49 سراً للوزن المثالي بدون دايت',
    guideFeaturedPrice: '199 ج.م',
    guideFeaturedDesc: 'أكتر كتيب مبيعاً لتعديل العادات وتظبيط المقاسات بدون أي حرمان.',
    btnBrowseStore: 'شوف باقي الكتب والأدوات والكتيبات ←',
    videoBadge: '#فيديو_دقيقة_مع_الدكتور',
    videoTitle: 'بتجوع بالليل وعايز تاكل وماتلخبطش الدايت؟ الحل هنا',
    videoDesc: 'فيديو قصير من دكاترة نيوتري شيفت هيقولك على حيل بسيطة تهدي بيها الجوع بليل من غير ما تبوظ خطتك.',
    btnWatchMoreVideos: 'شوف باقي الفيديوهات في المكتبة ←',
  },
  profileTab: {
    title: 'ملفي الصحي وتطور مقاساتي',
    desc: 'سجّل هنا كل أسبوع ميزانك ومحيط بطنك ووسطك وسكر الصايم عشان الدكتور يتابع كفاءة الحرق معاك خطوة بخطوة.',
    formTitle: 'تسجيل مقاسات وميزان جديد',
    weightLabel: 'الوزن بالميزان (كجم)*',
    weightPh: 'مثال: 78.5',
    waistLabel: 'محيط الوسط والبطن (سم)*',
    waistPh: 'مثال: 88.0',
    glucoseLabel: 'سكر الصايم (اختياري - mg/dL)',
    glucosePh: 'مثال: 95',
    notesLabel: 'ملاحظاتك وإحساسك الأسبوع ده',
    notesPh: 'إيه أخبار الطاقة والشبع؟ لخبطت في أي أكل أو حسيت بصعوبة؟',
    submitBtn: '💾 احفظ وابعت القياسات للدكتور',
    successMsg: '✓ تمام! اتحفظت قياساتك ووصلت لسجلك الطبي في العيادة بنجاح.',
    historyTitle: 'سجل القياسات والمتابعات السابقة',
    thDate: 'التاريخ',
    thWeight: 'الميزان (كجم)',
    thWaist: 'الوسط (سم)',
    thGlucose: 'السكر (mg/dL)',
    thNotes: 'ملاحظات المتابعة',
    defaultNote: 'تسجيل دوري عبر البوابة',
    erpLabelId: 'رقم ملفك الطبي بالعيادة (ERP):',
    erpLabelName: 'اسمك المسجل بالملف:',
    erpLabelBlood: 'فصيلة الدم:',
    erpLabelCountry: 'الدولة:',
    erpLabelStatus: 'حالة المتابعة:',
    filesSectionTitle: 'ملفات خطتي العلاجية المعتمدة',
    filesUpdatedBadge: 'محدثة ومعتمدة من العيادة',
    btnDownloadPlan: 'تحميل الخطة ⬇',
    filesEmptyNotice: '📋 ملف خطتك الغذائية بيتراجع حالياً من دكاترتنا.. وهينزل هنا أول ما يعتمد فوراً.',
    followUpPhotosEmptyNotice: '📸 مفيش صور شخصية للمتابعة مرفوعة لسه.. تقدر ترفع صور المتابعة من هنا وهيتابعها دكتورك بسرية تامة.',
    followUpPhotosSectionTitle: 'صور شخصية للمتابعة',
    followUpPhotosSectionSubtitle: 'صور المتابعة الدورية — بتتحفظ بسرية تامة عشان يتابعها دكتورك بس.',
    followUpPhotosUploadButton: '+ رفع صورة متابعة',
    followUpPhotosTakePhotoButton: 'التقاط بالكاميرا',
    followUpPhotosPreviewBtn: 'معاينة',
    followUpPhotosThumbnailError: 'تعذر تحميل الصورة المصغرة',
    btnUploadDocument: '+ رفع فحص أو تحليل',
    recentDateFallback: 'حديث',
    fileStatusApproved: 'معتمد',
    fileStatusPending: 'قيد المراجعة الطبية',
    tableMeasurementsTitle: 'سجل الميزان والمقاسات الأسبوعية',
    btnLogNewMeasurement: '+ تسجيل ميزان ومقاس جديد',
    thUpperWaist: 'الوسط العلوي (سم)',
    thLowerWaist: 'الوسط السفلي (سم)',
    thBmi: 'مؤشر الكتلة (BMI)',
    thAdherence: 'الالتزام',
    adherenceLogged: 'مسجل ✓',
  },
  topicsTab: {
    title: 'الموسوعة الطبية الإكلينيكية',
    desc: 'مقالات وأبحاث طبية مدققة ومبسطة علشان تساعدك تفهم إشارات جسمك ومعدل حرقك.',
    searchPh: 'ابحث في المواضيع، مثلاً: الإنسولين، الغدة، ثبات الوزن، أكل البيت...',
    readMoreBtn: 'اقرأ المقال الطبي كامل ←',
    articlesTitle: '📚 أحدث المقالات الطبية المنشورة',
    ghostHubBadge: '🌿 موسوعة نيوتري شيفت الطبية (Ghost CMS)',
    ghostHubDesc:
      'تصفح كل المواضيع الطبية، وأحدث المقالات العلمية، والأدلة والمنتجات المجانية مباشرة على منصة المحتوى الطبي لنيوتري شيفت.',
    ghostTopicsCta: 'تصفح المواضيع والتصنيفات الطبية ↗',
    ghostArticlesCta: 'تصفح أحدث المقالات المنشورة ↗',
    ghostGuidesCta: 'الأدلة والمنتجات المجانية ↗',
  },
  authGate: {
    badge: 'بوابة المشتركين الرسمية',
    title: 'ادخل على ملفك وخطتك الغذائية',
    desc: 'سجّل قياساتك وميزانك الأسبوعي، اتكلم مع دكاترة العيادة، وحمّل أدلة الأكل بدون حرمان.',
    emailPlaceholder: 'اكتب بريدك الإلكتروني...',
    sendLinkBtn: 'ابعت رابط الدخول السريع',
    noAccount: 'لسة معندكش حساب؟',
    createAccountBtn: 'افتح حساب جديد',
    exploreDemoBtn: 'جرّب البوابة بنفسك (معاينة تجريبية)',
    featuresDiagnosis: 'علاج السبب مش مجرد ورقة دايت',
    featuresDiagnosisDesc: 'بنصلح لخبطة الهرمونات ومقاومة الإنسولين من الجذور بأكلات بيتك وبدون حرمان، مش بنجوعك وخلاص.',
    btnPasswordOrGoogle: 'ادخل بكلمة السر أو حساب Google',
    dividerOrMagicLink: 'أو ابعت رابط دخول سريع على إيميلك',
    sendingText: 'ثواني وبنبعتلك...',
    magicSuccessMsg: '✓ تمام! بعتنالك رابط الدخول السريع على إيميلك، افتح إيميلك دلوقتي واضغط عليه عشان تدخل علطول.',
    quoteTitle: 'علاج السبب مش مجرد ورقة دايت',
    quoteDesc: 'بنصلح لخبطة الهرمونات ومقاومة الإنسولين من الجذور بأكلات بيتك وبدون حرمان، مش بنجوعك وخلاص.',
    quoteAuthor: '— دكاترة واستشاريي نيوتري شيفت',
  },
  customerIntake: {
    heroBadge: 'تفعيل الرعاية الطبية',
    heroTitle: 'فتح وتفعيل ملفك الطبي كـ مريض (مجاناً)',
    heroDesc: 'أكمل بياناتك الشخصية والسريرية لتسجيل ملفك الطبي الرسمي في قاعدة بيانات العيادة والحصول على رقم ملف PAT- الخاص بك والبدء في متابعة مقاساتك مجاناً.',
    heroBtn: 'تفعيل الملف الطبي دلوقتي (مجاناً)',
    modalTitle: 'استمارة تفعيل الملف الطبي الإكلينيكي',
    modalSubtitle: 'سجل بياناتك الطبية لفتح ملفك المعتمد في منظومة نيوتري شيفت للرعاية الصحية.',
    nameLabel: 'الاسم الثلاثي أو الرباعي *',
    namePh: 'مثال: أحمد محمود علي',
    sexLabel: 'النوع (الجنس) *',
    male: 'ذكر',
    female: 'أنثى',
    dobLabel: 'تاريخ الميلاد *',
    mobileLabel: 'رقم الموبايل (واتساب) *',
    mobilePh: 'مثال: 01012345678',
    countryLabel: 'دولة الإقامة *',
    cityLabel: 'المدينة / المحافظة',
    cityPh: 'مثال: القاهرة / الإسكندرية',
    goalsLabel: 'الهدف الصحي أو الحالات الصحية السابقة (اختياري)',
    goalsPh: 'مثال: مقاومة إنسولين، خمول غدة، رغبة في نزول الوزن...',
    submitBtn: 'تأكيد وفتح الملف الطبي رسمياً',
    submittingBtn: 'ثواني وبنفتح الملف في قاعدة البيانات...',
    successTitle: 'تم فتح وتفعيل ملفك الطبي بنجاح! 🎉',
    successDesc: 'تم ربط ملفك الطبي بحسابك بنجاح. رقم ملفك الطبي هو:',
    closeBtn: 'إغلاق ومتابعة',
  },
  reception: {
    deskTitle: 'المواعيد و الحجوزات',
    deskSubtitle: 'متابعة حضور ومواعيد النهاردة، والبحث، وحجز المواعيد الفورية لفرع',
    tabDirectory: 'جدول ومواعيد النهاردة',
    tabCalendar: 'التقويم وسعة الأطباء',
    tabBooking: 'حجز ميعاد جديد',
    quickAppointmentBtn: 'حجز سريع',
    noPatientsYet: 'مفيش مرضى مسجلين لحد دلوقتي',
    appointmentDateLabel: 'تاريخ الميعاد *',
    doctorScheduleToday: 'جدول مواعيد الدكتور النهاردة',
    checkingSchedule: 'بنفحص جدول مواعيد الدكتور...',
    noWorkingHours: 'لا يوجد دوام في هذا اليوم',
    doctorOffDay: 'مفيش مواعيد متاحة (النهاردة إجازة للدكتور المختار)',
    noSlotsAvailable: 'مفيش مواعيد متاحة في اليوم ده للدكتور المختار',
    noScheduleRegistered: 'لا يوجد دوام مسجل في هذا اليوم',
    availableSlots: 'المواعيد المتاحة',
    refresh: 'تحديث',
    loadingSlots: 'بنحمّل المواعيد المتاحة حالاً...',
    available: 'متاح',
    held: 'محجوز مؤقتاً',
    unavailable: 'غير متاح',
    alreadyBooked: 'مشغول بالفعل',
    bookAtTime: 'حجز في ميعاد',
    failedToLoadSlots: 'تعذر تحميل المواعيد المتاحة للدكتور ده.',
    patientSearchLabel: 'اسم المريض أو رقم التليفون *',
    patientSearchPlaceholder: 'ابحث بالاسم أو رقم التليفون أو كود PAT...',
    clearSelection: 'مسح الاختيار',
    registerNewPatientPrompt: 'تسجيل مريض جديد (مش موجود في السيستم)',
    noResultsFor: 'مفيش نتائج لـ',
    registerNewPatient: 'تسجيل مريض جديد',
    patientSelectedPrefix: '✓ تم الاختيار:',
    recentPatientsTitle: 'أحدث المرضى المضافين',
    searchResultsTitle: 'نتائج البحث',
    loadingRecentPatients: 'جاري تحميل أحدث المرضى...',
    recentCountBadge: 'مرضى',
    loadMorePatients: 'تحميل 5 مرضى كمان',
    loadingMorePatients: 'بيحمّل الباقي...',
    allPatientsLoaded: 'تم تحميل كل المرضى',
    searchPatientsError: 'حصلت مشكلة في تحميل المرضى. جرب تاني.',
    retryLoadPatients: 'جرب تاني',
    bookNewAppointment: 'حجز ميعاد جديد في العيادة',
    bookingSubtitle: 'تسجيل حضور فوري أو كشوفات أولى أو استشارات لفرع',
    defaultDurationPrefix: 'مدة الكشف الافتراضية:',
    minutesUnit: 'دقيقة',
    stepPatientTitle: 'اختيار المريض',
    stepPatientDesc: 'ابحث برقم التليفون، الاسم، أو كود PAT',
    badgeSelected: 'تم التحديد',
    changePatient: 'تغيير المريض',
    stepServiceTitle: 'الدكتور المعالج والخدمة المطلوبة',
    stepServiceDesc: 'حدد الاستشاري ونوع الكشف أو الباقة',
    practitionerLabel: 'الدكتور / الاستشاري *',
    serviceTypeLabel: 'نوع الكشف أو الخدمة *',
    categoryAll: 'الكل',
    categoryConsultation: 'كشوفات واستشارات',
    categoryFollowUp: 'متابعات دورية',
    categoryPackage: 'باقات التغذية',
    loadingServices: 'بنحمّل الخدمات المعتمدة...',
    noServicesFound: 'مفيش خدمات مسجلة حالياً',
    badgeConsultation: 'كشف واستشارة',
    badgeFollowUp: 'متابعة دورية',
    badgePackage: 'باقة علاجية',
    stepSlotTitle: 'اختيار التاريخ والميعاد المناسب',
    stepSlotDesc: 'حدد اليوم وميعاد الحضور في العيادة',
    stepNotesTitle: 'ملاحظات الكشف أو الزيارة (اختياري)',
    notesPlaceholder: 'أي ملاحظات تخص حالة المريض أو تفاصيل الحضور...',
    summaryTitle: 'ملخص الحجز والتأكيد الفوري',
    badgeReady: 'جاهز للتسجيل',
    summaryPatient: 'المريض:',
    summaryDoctor: 'الدكتور:',
    summaryDateTime: 'الميعاد والتاريخ:',
    summaryFee: 'الرسوم المستحقة:',
    submittingBooking: 'بنأكد الحجز حالاً...',
    confirmBookingBtn: 'تأكيد وتسجيل الحجز',
    bookingErrorGeneric: 'حصل خطأ أثناء تسجيل الميعاد.',
    defaultServiceName: 'كشف عيادة',
    bookingSuccessTitle: 'تم تسجيل وتأكيد الحجز بنجاح!',
    bookingSuccessSubtitle: 'اتسجل الحجز وحدثنا جدول النهاردة',
    queueNumber: 'رقم الدور (Queue)',
    appointmentCode: 'كود الميعاد:',
    service: 'الخدمة:',
    dateTime: 'الميعاد والتاريخ:',
    recordedFee: 'الرسوم المسجلة:',
    perCatalog: 'حسب التسعيرة',
    today: 'النهاردة',
    viewInSchedule: 'عرض في جدول المواعيد',
    bookAnother: 'تسجيل ميعاد تاني +',
    directoryTitle: 'جدول وقائمة المواعيد',
    searchPlaceholder: 'ابحث باسم المريض أو التليفون أو كود الميعاد...',
    filterAll: 'كل الحالات',
    filterScheduled: 'مجدول',
    filterCheckedIn: 'حاضر بالعيادة',
    filterClosed: 'تم بنجاح',
    filterCancelled: 'ملغي',
    filterNoShow: 'مرحش (غائب)',
    presetToday: 'النهاردة',
    presetTomorrow: 'بكرة',
    presetWeek: 'خلال 7 أيام',
    presetCustom: 'تاريخ محدد',
    allDoctors: 'كل الدكاترة',
    queueCol: 'الدور',
    timeCol: 'الميعاد',
    patientCol: 'المريض',
    doctorCol: 'الدكتور',
    serviceCol: 'نوع الخدمة',
    feeCol: 'الرسوم',
    statusCol: 'الحالة',
    actionsCol: 'الإجراءات',
    noAppointmentsFound: 'مفيش مواعيد مطابقة لخيارات البحث دي.',
    bookFirstAppointment: 'سجل أول ميعاد دلوقتي',
    checkInAction: 'تسجيل الحضور',
    closeAction: 'إنهاء الميعاد',
    cancelAction: 'إلغاء',
  },
  financial: {
    deskTitle: 'الشؤون المالية والخزينة',
    deskSubtitle: 'متابعة الإيرادات والمقبوضات اليومية، سجل الفواتير، وتقفيل الوردية والخزينة لعيادات نيوتري شيفت',
    navLabel: 'الشؤون المالية والخزينة',
    tabOverview: 'المؤشرات العامة والفواتير',
    tabInvoices: 'سجل الفواتير والمقبوضات',
    tabPayments: 'سجل المقبوضات والمدفوعات',
    tabRefunds: 'المرتجعات والإشعارات الدائنة',
    tabShiftCloseout: 'الخزينة وتقفيل الوردية',
    tabInsurance: 'فواتير ومطالبات التأمين',
    tabAccruals: 'مستحقات الأطباء والعمولات',
    paymentsLedgerTitle: 'سجل المقبوضات وسندات القبض',
    refundsTitle: 'المرتجعات والإشعارات الدائنة',
    insuranceTitle: 'فواتير ومطالبات التأمين الطبي',
    accrualsTitle: 'مستحقات ونسب الأطباء',
    comingSoonAccrualsTitle: 'نظام مستحقات وعمولات الأطباء (قريباً)',
    comingSoonAccrualsDesc: 'جاري ربط العقود ونسب الأطباء والرواتب مع ERPNext للمرحلة الثانية.',
    accrualsSubTitle: 'متابعة مستحقات وعمولات الأطباء والممارسين الصحيين ونسب العيادة ومطابقة التحصيلات النقدية',
    doctorShare: 'مستحقات الطبيب',
    clinicMargin: 'عائد العيادة المتبقي',
    effectiveSplitRate: 'متوسط نسبة الأطباء',
    settlePeriod: 'تسوية المستحقات',
    settlementSuccess: 'تم تسجيل قيد صرف المستحقات في ERPNext بنجاح',
    settledStatus: 'تمت التسوية',
    pendingStatus: 'قيد الصرف',
    todayCollections: 'مقبوضات اليوم',
    unpaidInvoices: 'فواتير غير مسددة',
    mtdRevenue: 'مبيعات الشهر',
    creditNotes: 'إجمالي المرتجعات',
    recordPayment: 'تسجيل سداد',
    quickCollect: 'تحصيل سريع',
    closeShift: 'إغلاق الوردية الحالية',
    printReceipt: 'طباعة إيصال (80mm)',
    shareWhatsApp: 'مشاركة عبر واتساب',
    refundAction: 'إصدار استرداد / إشعار دائن',
    cashDrawer: 'صندوق النقدية (الدرج)',
    countedCash: 'النقدية الفعلية المحصية',
    expectedCash: 'النقدية المتوقعة بالدرج',
    discrepancy: 'الفارق (عجز / فائض)',
    paymentMethods: {
      cash: 'نقداً',
      card: 'بطاقة بنكية / فيزا',
      transfer: 'تحويل بنكي / إنستاباي / فودافون كاش',
      insurance: 'تأمين طبي',
    },
    invoiceStatus: {
      paid: 'مدفوعة بالكامل',
      unpaid: 'غير مسددة',
      partlyPaid: 'مسددة جزئياً',
      overdue: 'متأخرة السداد',
      return: 'مرتجع / ملغاة',
    },
  },
  adminShell: {
    roles: {
      admin: 'مدير النظام',
      clinic_manager: 'مدير العيادة',
      receptionist: 'مكتب الاستقبال',
      dietitian: 'أخصائي التغذية',
      nurse: 'طاقم التمريض',
      accountant: 'المحاسب المالي',
      staff: 'طاقم العيادة',
    },
    groups: {
      dailyOps: 'العمليات والمتابعة اليومية',
      caseFollowups: 'متابعة الحالات',
      communications: 'مركز التواصل',
      referrals: 'مركز الإحالات الطبية والتوجيه',
      financial: 'مركز الإيرادات والخزينة',
      catalog: 'كتالوج الخدمات والباقات',
      clinicalVault: 'الخطط والمستندات الطبية',
      systemConfig: 'الإعدادات العامة والتحكم',
    },
    nav: {
      dashboard: 'لوحة التحكم والمؤشرات',
      appointments: 'مكتب الاستقبال والحجوزات',
      queue: 'شاشة انتظار المرضى',
      patients: 'سجل المرضى والمشتركين',
      onlineCare: 'المتابعات الأونلاين',
      onlineCareSessions: 'جلسات الفيديو المباشرة',
      onlineCareAssessments: 'تدقيق الاستبيانات',
      onlineCarePlans: 'الخطط الغذائية المستحقة',
      clinicCare: 'متابعات العيادات',
      clinicCareSessions: 'كشوفات وجلسات العيادة',
      clinicCareAssessments: 'استبيانات وفحوصات العيادة',
      clinicCarePlans: 'الخطط الغذائية للعيادات',
      vitalsHub: 'السجل الصحي والقياسات',
      notifications: 'الاشعارات و التنبيهات',
      notificationsInbox: 'صندوق الإشعارات والوارد',
      notificationsBroadcast: 'استوديو إرسال الإشعارات',
      notificationsSent: 'سجل الإشعارات المرسلة',
      notificationsPreferences: 'إعدادات القنوات والتفضيلات',
      communications: 'الحملات و المراسلات',
      commsChat: 'المحادثات المباشرة',
      commsCampaigns: 'الحملات والرسائل الجماعية',
      commsLogs: 'سجل الرسائل والتسليم',
      commsProviders: 'بوابات ومزودي الخدمة',
      workflows: 'مسارات العمل والأتمتة',
      aiPlatform: 'منصة الذكاء الاصطناعي',
      aiAccounts: 'الحسابات والخزينة المشفرة',
      aiProviders: 'المزودون والمخططات',
      aiProfiles: 'ملفات التوجيه والبدائل',
      aiUsage: 'الاستهلاك والحصص',
      referrals: 'مركز الإحالات والتوجيه',
      referralsOutbound: 'الإحالات الصادرة والمتابعة',
      referralsInbound: 'منصة فحص واستقبال الإحالات',
      referralsDirectory: 'دليل المراكز والشبكة الطبية',
      referralsAnalytics: 'مؤشرات الإنجاز وزمن الاستجابة',
      invoices: 'سجل الفواتير',
      payments: 'سجل المقبوضات',
      refunds: 'المرتجعات',
      closeout: 'تقفيل الوردية',
      insurance: 'التأمين الطبي',
      accruals: 'مستحقات الأطباء',
      subscriptions: 'الاشتراكات وتدقيق التحويل',
      subscriptionsPending: 'طلبات التحويل المعلقة',
      subscriptionsActive: 'سجل الاشتراكات الفعالة',
      catalogServices: 'الخدمات الإكلينيكية',
      catalogPackages: 'الباقات العلاجية',
      catalogPractitioners: 'تخصيصات الأطباء',
      catalogDiscounts: 'الخصومات والعروض المؤقتة',
      clinicalDocuments: 'خزينة الخطط والمستندات',
      settingsFacility: 'إعدادات المنشأة والتشغيل',
      settingsGeneral: 'الملف التعريفي والمنشأة',
      settingsBranches: 'فروع ومقرات المنشأة',
      settingsQueueDisplay: 'صالة الانتظار والشاشات',
      settingsBookingPolicies: 'سياسات وقواعد الحجز',
      settingsCurrencies: 'العملات وأسعار الصرف',
      settingsStaff: 'إدارة الطاقم والصلاحيات',
      settingsPrivileges: 'مصفوفة الأدوار والصلاحيات',
      settingsStaffAccounts: 'إدارة حسابات الطاقم',
      settingsPortalUsers: 'حسابات بوابة العملاء',
      settingsStaffRoster: 'جدول دوام الطاقم والورديات',
      settingsHolidays: 'العطلات الرسمية والإجازات',
      settingsSecurity: 'الأمان والتكاملات والنظام',
      settingsAudit: 'سجل العمليات والأمان',
      settingsIntegrations: 'بوابات الربط والتكاملات',
      settingsSystem: 'ملف التكوين والتشخيص',
    },
    badges: {
      live: 'مباشر',
      newBadge: 'جديد',
      remote: 'عن بُعد',
      adminBadge: 'مدير',
    },
    routes: {
      appointments: 'مكتب الاستقبال المباشر',
      queue: 'شاشة انتظار المرضى',
      patients: 'سجل المرضى والمشتركين',
      financial: 'مركز الإيرادات والخزينة',
      notifications: 'الاشعارات و التنبيهات',
      communications: 'مركز التواصل والمراسلات',
      catalog: 'كتالوج الخدمات والباقات',
      documents: 'خزينة الخطط والمستندات',
      staff: 'إدارة الطاقم والصلاحيات',
      security: 'الأمان والتكاملات والنظام',
      settings: 'إعدادات المنشأة والتشغيل',
      ops: 'حالة العمليات والخوادم',
      dashboard: 'لوحة التحكم والمؤشرات',
    },
    topBar: {
      connectedServer: 'متصل بالخادم',
      patientPortalLink: 'بوابة المرضى',
      shiftHoursPrefix: 'الدوام:',
      commandPaletteTrigger: 'بحث سريع...',
      commandPalettePlaceholder: 'ابحث بالاسم، رقم الهاتف، البريد، أو كود المريض...',
      commandPaletteTitle: 'بحث سريع عن مريض (Ctrl+K)',
      commandPaletteEmpty: 'لم يتم العثور على مريض يطابق هذا البحث.',
      commandPaletteLoading: 'جاري تحميل سجل المرضى...',
      commandPaletteError: 'تعذر تحميل سجل المرضى. يرجى المحاولة مرة أخرى.',
      commandPaletteRetry: 'إعادة المحاولة',
      languageToggleAria: 'تغيير اللغة',
      languageArabic: 'العربية',
      languageEnglish: 'English',
      branchPrefix: 'الفرع:',
      minutesShort: 'دقيقة',
      visitShort: 'كشف',
      logout: 'تسجيل الخروج',
    },
    drawer: {
      activeUserPrefix: 'المستخدم الحالي:',
      openMenuAria: 'فتح القائمة الرئيسية',
      closeMenuAria: 'إغلاق القائمة',
      consoleTagline: 'Nutrishift Clinic Console',
      adminConsoleBadge: 'لوحة الإدارة',
      brandName: 'نيوتري شيفت',
    },
  },
};

// ============================================================================
// 3. UAE (ae) - Clean natural titles + UAE lifestyle & currency
// ============================================================================
const aeTranslations: PortalTranslations = {
  ...saTranslations,
  sidebar: {
    ...saTranslations.sidebar,
    hub: 'لوحة التحكم',
    profile: 'الملف الطبي',
    packages: 'الحجز والاشتراك',
    products: 'الكتب و المنتجات',
    topics: 'المقالات الطبية',
    activeMember: 'عضوية نشطة (الإمارات)',
    brandTagline: 'بوابة المشتركين',
  },
  packagesTab: {
    ...saTranslations.packagesTab,
    badge: 'خطط ورعاية إكلينيكية متقدمة',
    desc: 'جميع باقاتنا تشمل إشرافاً طبياً مباشراً وتفصيلاً دقيقاً للاحتياجات الأيضية ونمط الحياة العصري والخيارات المتوفرة بالماركت.',
    activePlanDefaultName: 'عضوية الرعاية الإكلينيكية',
    activePlanDefaultDesc: 'حسابك معتمد في قاعدة بيانات عيادات نيوتري شيفت.',
    starterName: 'باقة المتابعة الأساسية',
    starterFeature1: 'خطة تغذية علاجية مخصصة حسب تحاليلك وأسلوب حياتك',
    starterFeature3: 'الوصول لقوائم التسوق بالأغذية والبدائل بالماركت',
    starterWaText: 'مرحباً دكتور، أود الاستفسار والاشتراك في الباقة الأساسية للبدء بخطتي.',
    vipBadge: 'الأكثر اختياراً',
    vipFeature3: 'تعديل فوري للبروتوكول عند المناسبات أو السفر وخيارات المطاعم',
    vipWaText: 'مرحباً دكتور، أود الاشتراك في باقة الرعاية الشاملة VIP وتنسيق المتابعة.',
    intensiveBadge: 'تحول جذري شامل',
    intensiveWaText: 'مرحباً دكتور، أود تفعيل المعسكر الأيضي المكثف لكسر ثبات الوزن.',
    eliteBadge: 'رعاية تنفيذية لرجال الأعمال',
    eliteWaText: 'مرحباً دكتور، أود الاشتراك بباقة النخبة VIP Elite وتنسيق الرعاية التنفيذية.',
    invoicesDesc: 'الفواتير الضريبية وإيصالات السداد الرسمية المعتمدة الصادرة باسمك من الإدارة المالية.',
    availablePlansBadge: 'خطط الرعاية الإكلينيكية المعتمدة',
    availablePlansTitle: 'باقات المتابعة والعلاج المتاحة',
  },
  productsTab: {
    ...saTranslations.productsTab,
    desc: 'كتب التغذية المتخصصة و الملفات والادوات و المنتجات المصصمة من نيوتري شيفت',
    guide1Title: 'دليل المائدة الخليجية المتوازنة (50 وجبة علاجية)',
    guide4Title: 'الدليل الصيدلاني للمكملات وفيتامينات الأيض',
    badgeMostPopular: 'الأكثر تحميلاً',
    bestsellerBadge: 'الكتيب الأكثر طلباً 📘',
    upcomingTitle: 'إصدارات وكتب وأدوات رقمية قادمة',
    upcomingDesc: 'يعمل فريقنا الطبي على إعداد أدلة علاجية وقوائم مبتكرة تناسب نمط الحياة العصري.',
  },
  contactTab: {
    ...saTranslations.contactTab,
    title: 'تواصل معنا',
    desc: 'فريقنا الطبي مستعد للإجابة على استفساراتك ومتابعة خطتك خطوة بخطوة.',
    waTitle: 'واتساب العيادة المباشر',
    waContactMsg: 'مرحباً%20دكتور،%20مشترك%20ببوابة%20نيوتري%20شيفت%20وعندي%20سؤال%20بخصوص%20الخطة',
    hoursDesc: 'يومياً من 11:00 صباحاً حتى 11:00 مساءً (بتوقيت الخليج).',
  },
  hubTab: {
    ...saTranslations.hubTab,
    heroBadgeOngoing: 'المتابعة الطبية مستمرة',
    welcomeSubtitle: 'ملخص مؤشراتك الحيوية وخطتك العلاجية النشطة اليوم',
    heroPlanNotice: 'حيّاك الله في بوابتك العلاجية — من هنا تتابع قياساتك الأسبوعية، تستعرض ملفك وخطتك الغذائية، وتدير مواعيدك واشتراكاتك بكل سهولة.',
    statusActive: 'عضوية نشطة (الإمارات)',
    appointmentDateVal: 'الخميس القادم • الساعة 9:00 مساءً',
    guidesBoxSubtitle: 'كتيبات وقوائم طعام علاجية مخصصة لحالتك',
    guideItem1Title: 'دليل المائدة المتوازنة',
    cardSuggestedGuides: 'أدلة وقوائم مختارة',
    guideFeaturedPrice: '15 د.إ',
  },
  profileTab: {
    ...saTranslations.profileTab,
    desc: 'سجّل أسبوعياً قياسات الوزن ومحيط الخصر وسكر الصائم لمتابعة كفاءة الحرق ومقاومة الأنسولين.',
    filesUpdatedBadge: 'محدثة ومعتمدة من العيادة',
  },
  topicsTab: {
    ...saTranslations.topicsTab,
    title: 'الموسوعة الطبية الإكلينيكية',
    desc: 'مقالات وأبحاث طبية مدققة ومبسطة لمساعدتك في فهم لغة جسدك وإشاراته الأيضية.',
    articlesTitle: '📚 أحدث المقالات الإكلينيكية المنشورة',
  },
  authGate: {
    ...saTranslations.authGate,
    badge: 'بوابة المشتركين الرسمية',
    quoteAuthor: '— الفريق الطبي لعيادات نيوتري شيفت',
  },
  customerIntake: {
    heroBadge: 'تفعيل الرعاية الطبية',
    heroTitle: 'فتح وتفعيل ملفك الطبي كـ مريض (مجاناً)',
    heroDesc: 'أكمل بياناتك الشخصية والسريرية لتسجيل ملفك الطبي الرسمي في قاعدة بيانات العيادة والحصول على رقم ملف PAT- الخاص بك والبدء في متابعة مقاساتك مجاناً.',
    heroBtn: 'تفعيل الملف الطبي الآن (مجاناً)',
    modalTitle: 'استمارة تفعيل الملف الطبي الإكلينيكي',
    modalSubtitle: 'سجل بياناتك الطبية لفتح ملفك المعتمد في منظومة نيوتري شيفت للرعاية الصحية.',
    nameLabel: 'الاسم الثلاثي أو الرباعي *',
    namePh: 'مثال: أحمد محمود علي',
    sexLabel: 'النوع (الجنس) *',
    male: 'ذكر',
    female: 'أنثى',
    dobLabel: 'تاريخ الميلاد *',
    mobileLabel: 'رقم الهاتف المحمول (واتساب) *',
    mobilePh: 'مثال: 01012345678',
    countryLabel: 'دولة الإقامة *',
    cityLabel: 'المدينة / المحافظة',
    cityPh: 'مثال: الرياض / جدة',
    goalsLabel: 'الهدف الصحي أو الحالات الصحية السابقة (اختياري)',
    goalsPh: 'مثال: مقاومة أنسولين، خمول غدة، رغبة في نزول الوزن...',
    submitBtn: 'تأكيد وفتح الملف الطبي رسمياً',
    submittingBtn: 'جارٍ فتح الملف في قاعدة البيانات...',
    successTitle: 'تم فتح وتفعيل ملفك الطبي بنجاح! 🎉',
    successDesc: 'تم ربط ملفك الطبي بحسابك بنجاح. رقم ملفك الطبي هو:',
    closeBtn: 'إغلاق ومتابعة',
  },
};

// ============================================================================
// 4. INTERNATIONAL ARABIC (ar) - Modern Standard Arabic
// ============================================================================
const arTranslations: PortalTranslations = {
  ...saTranslations,
  sidebar: {
    ...saTranslations.sidebar,
    hello: 'مرحباً،',
    activeMember: 'عضوية نشطة (دولياً)',
    brandTagline: 'بوابة المشتركين الدولية',
    subStatusLabel: 'حالة الاشتراك',
  },
  packagesTab: {
    ...saTranslations.packagesTab,
    badge: 'خطط ورعاية إكلينيكية دولية متخصصة',
    desc: 'جميع باقاتنا تشمل إشرافاً طبياً مباشراً وتفصيلاً دقيقاً للاحتياجات الأيضية الفردية (الدفع بالدولار الأمريكي USD).',
    activePlanDefaultName: 'عضوية الرعاية الإكلينيكية الدولية',
    activePlanDefaultDesc: 'حسابك معتمد في قاعدة بيانات عيادات نيوتري شيفت الدولية.',
    starterName: 'باقة المتابعة الأساسية (USD)',
    starterFeature1: 'خطة تغذية علاجية مخصصة حسب تحاليلك ونمط حياتك الشخصي',
    starterFeature3: 'الوصول الكامل لمكتبة الوصفات والكتب والأدوات الرقمية الدولية',
    starterWaText: 'مرحباً دكتور، أود الاستفسار والاشتراك في باقة المتابعة الأساسية للبدء في خطتي العلاجية.',
    vipBadge: 'الأكثر اختياراً ونتائج',
    vipFeature3: 'إعادة تصميم الخطة فوراً عند حدوث أي ثبات وزن أو سفر أو مناسبات',
    vipFeature6: 'تحميل مجاني لجميع الكتب والأدوات الرقمية والكتب الإكلينيكية الدولية',
    vipWaText: 'مرحباً دكتور، أود الاستفسار والاشتراك في باقة الرعاية الشاملة VIP والبدء في الخطة.',
    intensiveBadge: 'تحول جذري شامل',
    intensiveWaText: 'مرحباً دكتور، أود تفعيل الاشتراك في المعسكر الأيضي المكثف لكسر ثبات الوزن.',
    eliteWaText: 'مرحباً دكتور، أود الاشتراك في باقة النخبة VIP Elite الدولية وتنسيق الرعاية الإكلينيكية.',
    invoicesDesc: 'الفواتير الضريبية وإيصالات السداد الرسمية الصادرة باسمك من الإدارة المالية الدولية.',
    availablePlansBadge: 'خطط الرعاية الإكلينيكية المعتمدة دولياً',
    availablePlansTitle: 'باقات المتابعة والعلاج المتاحة (الدفع بالدولار USD)',
  },
  productsTab: {
    ...saTranslations.productsTab,
    desc: 'كتب التغذية المتخصصة و الملفات والادوات و المنتجات المصصمة من نيوتري شيفت',
    guide1Title: 'دليل الوجبات الأيضية المتوازنة (50 وجبة علاجية مختارة)',
    guide1Sub: '49 سراً وحيلة عملية للوصول لوزنك المثالي بدون دايت وحرمان',
    guide1Desc: 'كتيب إكلينيكي مفصل بالجرامات والماكروز يضم أكلات صحية محبوبة بأسلوب علاجي يخفض مقاومة الأنسولين.',
    guide4Title: 'الدليل الصيدلاني للمكملات الغذائية وفيتامينات الأيض',
    badgeMostPopular: 'الأكثر تحميلاً',
    bestsellerBadge: 'الكتيب الأكثر مبيعاً 📘',
    upcomingTitle: 'إصدارات وكتب وأدوات رقمية قادمة',
    upcomingDesc: 'فريقنا الطبي يعمل باستمرار على إعداد وتدقيق أدلة علاجية وقوائم مبتكرة لدعم صحتك.',
  },
  contactTab: {
    ...saTranslations.contactTab,
    title: 'تواصل معنا',
    desc: 'فريقنا الطبي متاح لخدمتك ومتابعة خطتك أينما كنت حول العالم.',
    waTitle: 'واتساب الدعم الطبي الدولي',
    waContactMsg: 'مرحباً%20دكتور،%20أنا%20مشترك%20في%20بوابة%20نيوتري%20شيفت%20وأحتاج%20استشارة%20بخصوص%20خطتي',
    hoursDesc: 'يومياً من 10:00 صباحاً حتى 10:00 مساءً (بتوقيت مكة والقاهرة).',
  },
  hubTab: {
    ...saTranslations.hubTab,
    heroBadgeOngoing: 'المتابعة الطبية الإكلينيكية مستمرة',
    welcomePrefix: 'أهلاً بك،',
    welcomeSubtitle: 'ملخص مؤشراتك الحيوية وخطتك العلاجية النشطة اليوم',
    heroPlanNotice: 'أهلاً بك في بوابتك العلاجية — من هنا تتابع قياساتك الأسبوعية، تستعرض ملفك الطبي وخطتك الغذائية، وتدير مواعيدك واشتراكاتك أينما كنت.',
    statusActive: 'عضوية نشطة (دولياً)',
    appointmentDateVal: 'الخميس القادم • الساعة 8:00 مساءً (بتوقيت مكة والقاهرة)',
    guidesBoxSubtitle: 'كتيبات وقوائم طعام علاجية مخصصة لحالتك',
    guideItem1Title: 'دليل الوجبات الأيضية المتوازنة (50 وجبة)',
    cardSuggestedGuides: 'أدلة مقترحة لكِ',
    guideFeaturedPrice: '$15',
  },
  profileTab: {
    ...saTranslations.profileTab,
    desc: 'سجّل أسبوعياً قياسات الوزن ومحيط الخصر وسكر الصائم لمتابعة كفاءة الحرق ومقاومة الأنسولين.',
    filesUpdatedBadge: 'محدثة ومعتمدة من العيادات الدولية',
  },
  topicsTab: {
    ...saTranslations.topicsTab,
    title: 'الموسوعة الطبية الإكلينيكية',
    desc: 'مقالات وأبحاث طبية مدققة ومبسطة لمساعدتك في فهم لغة جسدك وإشاراته الأيضية.',
    articlesTitle: '📚 أحدث المقالات الإكلينيكية المنشورة',
  },
  authGate: {
    ...saTranslations.authGate,
    badge: 'بوابة المشتركين الرسمية - التغذية العلاجية وإعادة التوازن الأيضي',
    desc: 'متابعة قياساتك الأسبوعية، التواصل المباشر مع أطبائك، والوصول الفوري لكافة أدلة التغذية العلاجية.',
    quoteAuthor: '— الفريق الطبي لعيادات نيوتري شيفت الدولية',
  },
};

// ============================================================================
// 5. ENGLISH (en) - Comprehensive idiomatic clinical care terminology
// ============================================================================
const enTranslations: PortalTranslations = {
  sidebar: {
    hub: 'Dashboard (Summary)',
    profile: 'My File & Measurements',
    packages: 'Booking & Subscription',
    products: 'Clinical Store',
    topics: 'Medical Topics',
    contact: 'Contact Clinic',
    demoMode: 'Demo Preview Mode',
    demoExit: 'Exit Demo',
    hello: 'Welcome,',
    activeMember: 'Active Member (International)',
    guestUser: 'Valued Guest',
    signOut: 'Sign Out',
    signIn: 'Sign In',
    openAccount: 'Create New Account',
    brandTagline: 'Member Portal',
    subStatusLabel: 'Subscription Status',
    manageAccountTitle: 'Manage My Account',
  },
  packagesTab: {
    badge: 'Appointments & Care Subscriptions',
    title: 'Booking & Subscription',
    desc: 'Manage your clinical appointments, view your active subscription status, explore care packages, and access certified invoices.',
    activePlanPill: '✓ Your Current Active Plan',
    activePlanDefaultName: 'Essential Care Membership',
    activePlanDefaultDesc: 'Active verified account in NutriShift Clinic international database.',
    msgDoctor: 'Message Attending Physician',
    manageUpgrade: 'Manage Subscription & Upgrade',
    choosePlan: 'Subscribe to Plan (USD)',
    starterName: 'Essential Care Plan',
    starterBadge: 'Lifestyle & Steady Toning',
    starterSub: 'Tailored for sustainable lifestyle shift and body recomposition without deprivation.',
    starterPeriod: 'monthly',
    starterFeature1: 'Therapeutic nutritional plan tailored to your laboratory markers and daily routine',
    starterFeature2: 'Weekly weight and waist circumference monitoring via member portal',
    starterFeature3: 'Full access to clinical guides and curated international recipe libraries',
    starterFeature4: 'Weekly clinical support and Q&A via member platform with attending physicians',
    starterWaText: 'Hello doctor, I would like to inquire about subscribing to the Starter Care Plan.',
    vipName: 'VIP Comprehensive Care Plan 🌟',
    vipBadge: 'Most Popular & Best Outcomes',
    vipSub: 'Dedicated for insulin resistance, thyroid sluggishness, and PCOS with close physician oversight.',
    vipPeriod: 'monthly',
    vipFeature1: 'All Essential Plan benefits included with comprehensive lab review',
    vipFeature2: 'Daily direct access to clinic physicians via dedicated WhatsApp',
    vipFeature3: 'Immediate protocol adjustments for travel, events, or weight plateau phases',
    vipFeature4: 'Bi-weekly dedicated 1-on-1 video clinical consultation with your specialist',
    vipFeature5: 'Ongoing evaluation of insulin resistance, lipid panels, and thyroid hormones',
    vipFeature6: 'Complimentary downloads of all clinical e-books and handbooks',
    vipWaText: 'Hello doctor, I would like to subscribe to the VIP Comprehensive Care Plan and schedule my initial clinical evaluation.',
    intensiveName: 'Intensive Metabolic Camp (90 Days)',
    intensiveBadge: 'Complete Transformation',
    intensiveSub: 'Intensive clinical protocol to reverse insulin resistance, break stubborn plateaus, and cement lasting metabolic habits.',
    intensivePeriod: 'for 3 full months',
    intensiveFeature1: 'Continuous weekly protocol updates to accelerate visceral fat reduction',
    intensiveFeature2: 'Two monthly 1-on-1 consultations with the supervising clinical nutritionist',
    intensiveFeature3: 'Continuous glycemic and energetic biometric tracking without crashes',
    intensiveFeature4: 'Dedicated clinical support 7 days a week with prompt response',
    intensiveFeature5: 'Lifetime membership in elite NutriShift alumni community',
    intensiveWaText: 'Hello doctor, I would like to enroll in the 90-Day Intensive Metabolic Camp to break my weight plateau.',
    eliteName: 'VIP Elite Concierge',
    eliteBadge: 'Daily Executive Care',
    eliteSub: 'Comprehensive daily supervision for busy executives and frequent travel schedules.',
    elitePeriod: 'monthly',
    eliteFeature1: 'Direct private physician hotline access with priority turnaround',
    eliteFeature2: 'Bi-weekly clinical reviews and immediate adaptive protocol changes',
    eliteFeature3: 'Daily hotel and restaurant menu curation during travel and business dinners',
    eliteFeature4: 'Emergency response and medical guidance within 1 hour 24/7',
    eliteWaText: 'Hello doctor, I would like to activate the VIP Elite Concierge Care package.',
    popularTierTag: 'Most Popular Clinical Option ⭐',
    tierMonthlySuffix: '/ month',
    tierIncludesCare: '✓ Full medical supervision and ongoing plan customization',
    btnSelectAndSubscribe: 'Select Plan & Subscribe',
    invoicesTitle: 'Subscriptions & Certified Invoices',
    invoicesDesc: 'Official certified tax invoices and payment receipts issued in your name by NutriShift finance department.',
    invoicesSyncBadge: 'Realtime Sync with Clinic Accounting ✓',
    currencyLabel: 'Currency:',
    availablePlansBadge: 'Verified Clinical Care Plans',
    availablePlansTitle: 'Available Care Plans & Memberships',
    availablePlansDesc: 'Choose the optimal clinical plan for your health objectives and start working directly with clinic physicians.',
    tab_1m: '1 Month',
    tab_3m: '3 Months',
    tab_6m: '6 Months',
    tab_12m: '12 Months',
    savingsBadge: 'Extra Savings',
    bestValueBadge: 'Best Value',
    approxLabel: 'approx.',
    monthSuffix: 'month',
    discountOff: 'OFF',
    subscriptionsTabTitle: 'Subscriptions & Care Plans',
    receiptsTabTitle: 'Invoices & Certified Receipts',
    subscriptionSectionTitle: 'Subscription, Packages & Invoices',
    subscriptionSectionDesc: 'Your current clinic subscription status, comprehensive care packages, and certified tax invoices.',
    freeTierTitle: 'Basic Follow-up & Free Medical File',
    freeTierDesc: 'Your medical file is active on the free basic care tier. You can log measurements and track your vitals for free, or upgrade to a comprehensive plan for personalized nutrition protocols and daily medical oversight.',
    freeTierBadge: 'Free Tier ✓',
    upgradeToPaidBtn: 'Upgrade to Full Clinical Care Plan ↓',
    noActiveSubscription: 'No active paid subscription at this moment.',
    enrolledPlanLabel: 'Current Plan:',
    enrolledDoctorLabel: 'Attending Physician:',
    statusActiveLabel: 'Active & Verified ✓',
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
    saveText: 'Save 80%',
    bestsellerBadge: 'Bestseller Handbook 📘',
    viewDetailsBtn: 'View Details & Order on Official Site 🌐',
    chatOrderBtn: '💬 Instant Order via Physician WhatsApp',
    purchasedSectionTitle: '📁 My Purchased Handbooks (Ready to Download)',
    purchasedBadge: 'Purchased',
    purchasedDesc: 'Full digital copy + refund guarantee and continuous updates.',
    openBookBtn: 'Open Handbook 📖',
    openResourceBtn: 'Open Resource ↗',
    clinicResourceDesc: 'A clinical guide or tool shared with you by your care team.',
    emptyLibraryTitle: 'No digital guides purchased yet',
    emptyLibraryDesc: 'Browse the clinical handbooks below to unlock and start applying them immediately.',
    browseStoreBtn: 'Browse Guides Catalog 🛒',
    downloadOfflineBtn: 'Download Offline Copy 📥',
    accessTypeIncluded: 'Included with your plan ✓',
    accessTypeAdminGrant: 'Clinic Assigned',
    upcomingBadge: 'Coming Soon ⏳',
    upcomingTitle: 'Upcoming Clinical Releases & Digital Guides',
    upcomingDesc: 'Our medical team continuously prepares evidence-based therapeutic guides and protocols to support your journey.',
    upcomingItem1Title: 'Insulin Resistance & PCOS Reversal Protocol',
    upcomingItem1Desc: 'Comprehensive therapeutic blueprint for hormonal balance, metabolic stimulation, and ovarian cyst resolution.',
    upcomingItem1Features: [
      'Tailored meal plans to stabilize postprandial glucose and insulin spikes',
      'Clinical guide to bioactive supplements and phytotherapy backed by trials',
      'Smart intermittent fasting strategies harmonized with female hormonal rhythms',
    ],
    upcomingItem2Title: 'Encyclopedia of 100 Fast & Nutritious Dishes',
    upcomingItem2Desc: 'Flavorful recipes with accessible home ingredients and calibrated macros without unnecessary expense.',
    upcomingItem2Features: [
      '100 quick recipes prepared in under 20 minutes with home staples',
      'Complete caloric and macronutrient breakdowns (protein, carb, fat) per serving',
      'Dedicated section for sugar-free desserts and dark chocolate alternatives',
    ],
    upcomingItem3Title: 'Weekly Biometric & Habit Transformation Journal',
    upcomingItem3Desc: 'Practical interactive journal to track your weekly measurements and smart metabolic habits.',
    upcomingItem3Features: [
      'Detailed tracking logs for weekly waist, abdomen, and hip measurements',
      'Daily hydration, sleep hygiene, and physical activity trackers',
      'Motivational positive-reinforcement scoring system to prevent relapses',
    ],
    notifyBtn: 'Notify Me When Available 🔔',
    badgeMostPopular: 'Most Downloaded',
    guide1Title: '49 Secrets to Ideal Weight Without Deprivation',
    guide1Sub: '49 practical clinical hacks to reach your goal weight without restrictive dieting',
    guide1Desc: 'Detailed macro and gram-by-gram handbook designed to restore insulin sensitivity with delicious, familiar dishes.',
    guide1Type: 'Bestseller Handbook 📘',
    guide1Highlights: [
      '49 smart clinical hacks to tune your body composition without feeling restricted',
      'Reviewed and clinically verified by NutriShift senior consultants',
      'Seamlessly accessible on mobile, tablet, and desktop browsers',
      'Permanent lifetime ownership with zero recurring subscription fees',
    ],
    guide1WaText: 'Hello doctor, I would like to order the "49 Secrets to Ideal Weight Without Deprivation" handbook.',
    guide2Title: 'Reversing Insulin Resistance & Fatty Liver Protocol',
    guide2Sub: 'Step-by-step clinical roadmap to restore insulin sensitivity without hunger or crashes',
    guide2Desc: 'Step-by-step clinical roadmap to restore insulin sensitivity and clear hepatic steatosis without crashes.',
    guide2Type: 'Therapeutic Clinical Guide (PDF)',
    guide2Highlights: [
      'The 49 common dietary missteps and safe clinical alternatives',
      'Smart interventions to break plateaus and reset metabolic flexibility',
      'Instant digital download with permanent access on your device',
    ],
    guide2WaText: 'Hello doctor, I would like to order the "Reversing Insulin Resistance & Fatty Liver Protocol".',
    guide3Title: 'Emotional Eating & Late-Night Craving Control Tool',
    guide3Sub: 'Constructed upon British Dietetic Association (BDA) clinical guidelines',
    guide3Desc: 'Practical therapeutic strategies to manage nocturnal snacking, stress cravings, and emotional eating.',
    guide3Type: 'Interactive Therapeutic Tool 📘',
    guide3Highlights: [
      'Practical mechanisms to calm ghrelin spikes and soothe the nervous system',
      'Constructed upon British Dietetic Association (BDA) guidelines',
      'Mobile-friendly interactive module plus printable workbook edition',
      'Permanent lifetime access with complimentary future updates',
    ],
    guide3WaText: 'Hello doctor, I would like to order the "Emotional Eating & Late-Night Craving Control Tool".',
    guide4Title: 'Pharmacological Guide to Metabolic Supplements & Vitamins',
    guide4Desc: 'Evidence-based supplements with clinically verified doses and commercial products to avoid.',
  },
  contactTab: {
    title: 'Contact Clinic',
    desc: 'Our medical team is ready to answer your inquiries and oversee your progression wherever you are.',
    waTitle: 'Direct Clinics WhatsApp Support',
    waDesc: 'Prompt responses and direct physician communications during daily operating hours.',
    waBtn: 'Chat with Physician on WhatsApp 🟢',
    waContactMsg: 'Hello%20doctor,%20I%20am%20a%20NutriShift%20portal%20member%20and%20need%20clinical%20consultation%20regarding%20my%20plan',
    tgTitle: 'Clinics Telegram Bot',
    tgDesc: 'Protocol updates, recurring measurement reminders, and clinical alerts.',
    tgBtn: 'Open Telegram Bot ✈️',
    mailTitle: 'Clinics Medical Support Email',
    mailDesc: 'Submit periodic laboratory reports and clinical questions in PDF format.',
    hoursTitle: 'Operating Hours & Support',
    hoursDesc: 'Daily from 10:00 AM to 10:00 PM (GMT+3 / Makkah & Cairo Time).',
  },
  hubTab: {
    heroBadgeOngoing: 'Continuous Clinical Supervision',
    welcomePrefix: 'Welcome,',
    welcomeSubtitle: 'Summary of your clinical biometric markers and active therapy plan',
    heroPlanNotice: 'Welcome to your clinical portal — track your measurements, review your medical file and nutrition plan, and manage your bookings and subscriptions in one place.',
    btnManageBookings: '📅 Manage Bookings & Subscriptions',
    btnViewProfile: '📁 View Medical File',
    statLastWeight: 'Last Weight',
    statKg: 'kg',
    statBmi: 'Body Mass Index (BMI)',
    statBmiDanger: 'Class III Obesity (Severe)',
    statusActive: 'Active International Membership',
    statusGuest: 'Preview Mode',
    latestBmi: 'Body Mass Index (BMI)',
    waistRatio: 'Waist-to-Height Ratio',
    metabolicState: 'Metabolic Flexibility State',
    viewFullProfile: 'View Full Medical Profile & Progress ←',
    recentPrescriptions: 'Latest Clinical Directives & Diet Plan',
    activeClinicalPlan: 'Current Nutritional Protocol',
    cardWeightTitle: 'Current Scale Weight',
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
    cardMetabolicTitle: 'Metabolic Flexibility',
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
    cardProgressTitle: 'Health Progress Metrics',
    metricWaistTitle: 'Upper / Lower Waist',
    metricWhtrTitle: 'Waist-to-Height Ratio (WHtR)',
    metricMetabolicClassTitle: 'Metabolic Risk Classification',
    metricMetabolicClassVal: 'Elevated Visceral Risk',
    btnViewFullHistory: 'View Complete Medical History ←',
    cardEncyclopediaTitle: 'Clinical Encyclopedia',
    badgeNew: 'New',
    articleFeaturedTitle: 'Comprehensive Guide to Insulin Resistance & PCOS',
    articleFeaturedDesc: 'Understand root hormonal causes of weight plateaus and how to overcome them without hunger.',
    btnReadArticleMore: 'Read Article & More in Encyclopedia ←',
    cardSuggestedGuides: 'Recommended Clinical Guides',
    guideFeaturedTitle: '49 Secrets to Ideal Weight Without Deprivation',
    guideFeaturedPrice: '$15',
    guideFeaturedDesc: 'Bestselling clinical guide for sustainable habit change and body recomposition without starvation.',
    btnBrowseStore: 'Browse Clinical Store ←',
    videoBadge: '#Quick_Clinical_Tip',
    videoTitle: 'How to Manage Late-Night Cravings & Emotional Eating',
    videoDesc: 'Short clinical breakdown from NutriShift physicians on regulating ghrelin and soothing the nervous system without derailing your plan.',
    btnWatchMoreVideos: 'Watch More in Video Library ←',
  },
  profileTab: {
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
    erpLabelId: 'Clinic Medical Record Number (ERP):',
    erpLabelName: 'Registered Patient Name:',
    erpLabelBlood: 'Blood Group:',
    erpLabelCountry: 'Country:',
    erpLabelStatus: 'Follow-up Status:',
    filesSectionTitle: 'My Clinical Care Plans & Files',
    filesUpdatedBadge: 'Verified & Approved by Clinic',
    btnDownloadPlan: 'Download Plan ⬇',
    filesEmptyNotice: '📋 Your customized clinical therapy file is currently under review by your physician and will appear here upon certification.',
    followUpPhotosEmptyNotice: '📸 No follow-up personal photos uploaded yet. Upload your confidential progress photos for your nutrition team to review.',
    followUpPhotosSectionTitle: 'Follow-up Personal Photos',
    followUpPhotosSectionSubtitle: 'Confidential progress photos shared privately with your clinical nutrition team.',
    followUpPhotosUploadButton: '+ Upload Follow-up Photo',
    followUpPhotosTakePhotoButton: 'Take Photo',
    followUpPhotosPreviewBtn: 'Preview',
    followUpPhotosThumbnailError: 'Thumbnail preview unavailable',
    btnUploadDocument: '+ Upload Lab or Report',
    recentDateFallback: 'Recent',
    fileStatusApproved: 'Approved',
    fileStatusPending: 'Pending Clinical Review',
    tableMeasurementsTitle: 'Weekly Biometrics Log',
    btnLogNewMeasurement: '+ Log New Measurement',
    thUpperWaist: 'Upper Waist (cm)',
    thLowerWaist: 'Lower Waist (cm)',
    thBmi: 'Body Mass Index (BMI)',
    thAdherence: 'Adherence',
    adherenceLogged: 'Logged ✓',
  },
  topicsTab: {
    title: 'Clinical Medical Encyclopedia',
    desc: 'Peer-reviewed, simplified clinical research to help you interpret your metabolic signals and lab tests.',
    searchPh: 'Search clinical topics, e.g., Insulin, Thyroid, Weight Plateau...',
    readMoreBtn: 'Read Full Clinical Article →',
    articlesTitle: '📚 Latest Clinical Publications',
    ghostHubBadge: '🌿 NutriShift Medical Hub (Ghost CMS)',
    ghostHubDesc:
      'Browse all clinical topics, newly published articles, and free interactive nutrition guides directly on our editorial hub.',
    ghostTopicsCta: 'Browse Clinical Topics ↗',
    ghostArticlesCta: 'View Latest Articles ↗',
    ghostGuidesCta: 'Explore Free Guides ↗',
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
    btnPasswordOrGoogle: 'Sign In with Password or Google',
    dividerOrMagicLink: 'or send magic sign-in link to your email',
    sendingText: 'Sending magic link...',
    magicSuccessMsg: '✓ Magic sign-in link sent to your email! Click the link in your email to sign in.',
    quoteTitle: 'Treating the Root Cause First',
    quoteDesc: 'We treat underlying hormonal and metabolic dysfunctions, never superficial symptoms.',
    quoteAuthor: '— NutriShift Clinical Team',
  },
  customerIntake: {
    heroBadge: 'Clinical File Activation',
    heroTitle: 'Activate Your Free Patient Medical File',
    heroDesc: 'Complete your essential demographic and clinical baseline to open your certified medical record, receive your official PAT- ID, and unlock vital tracking for free.',
    heroBtn: 'Activate Medical File Now (Free)',
    modalTitle: 'Clinical Patient Intake Form',
    modalSubtitle: 'Register your clinical profile to open your verified record in the NutriShift Healthcare Registry.',
    nameLabel: 'Full Legal Name *',
    namePh: 'e.g. John Doe',
    sexLabel: 'Biological Sex *',
    male: 'Male',
    female: 'Female',
    dobLabel: 'Date of Birth *',
    mobileLabel: 'Mobile / WhatsApp Number *',
    mobilePh: 'e.g. +201012345678',
    countryLabel: 'Country of Residence *',
    cityLabel: 'City / Governorate',
    cityPh: 'e.g. Cairo / Riyadh',
    goalsLabel: 'Health Goals & Medical History (Optional)',
    goalsPh: 'e.g. Insulin resistance, hypothyroidism, weight management...',
    submitBtn: 'Confirm & Open Official Medical File',
    submittingBtn: 'Registering medical record...',
    successTitle: 'Medical Record Successfully Activated! 🎉',
    successDesc: 'Your official medical file has been linked to your account. Your Patient ID is:',
    closeBtn: 'Close & Continue',
  },
  reception: {
    deskTitle: 'Reception Desk & Appointments Management',
    deskSubtitle: "Monitor today's attendance, filter and advanced search, and register instant clinic bookings for branch",
    tabDirectory: 'Appointments Schedule',
    tabCalendar: 'Calendar & Capacity',
    tabBooking: 'Book New Appointment',
    quickAppointmentBtn: 'Quick Appointment',
    noPatientsYet: 'No registered patients found yet',
    appointmentDateLabel: 'Appointment Date *',
    doctorScheduleToday: "Practitioner's Working Hours Today",
    checkingSchedule: 'Checking practitioner schedule...',
    noWorkingHours: 'No working hours on this day',
    doctorOffDay: 'No available slots (Practitioner is off duty)',
    noSlotsAvailable: 'No available slots on this day for the selected practitioner',
    noScheduleRegistered: 'No schedule registered on this day',
    availableSlots: 'Available Slots',
    refresh: 'Refresh',
    loadingSlots: 'Loading available slots...',
    available: 'Available',
    held: 'Held temporarily',
    unavailable: 'Unavailable',
    alreadyBooked: 'Already booked',
    bookAtTime: 'Book at',
    failedToLoadSlots: 'Unable to load available slots for this practitioner.',
    patientSearchLabel: 'Patient Name or Phone Number *',
    patientSearchPlaceholder: 'Search by name, phone number, or PAT-XXXXX...',
    clearSelection: 'Clear selection',
    registerNewPatientPrompt: 'Register new patient (Not found in database)',
    noResultsFor: 'No results for',
    registerNewPatient: 'Register New Patient',
    patientSelectedPrefix: '✓ Selected:',
    recentPatientsTitle: 'Recently Registered Patients',
    searchResultsTitle: 'Search Results',
    loadingRecentPatients: 'Loading recent patients...',
    recentCountBadge: 'patients',
    loadMorePatients: 'Load 5 more patients',
    loadingMorePatients: 'Loading more...',
    allPatientsLoaded: 'All patients loaded',
    searchPatientsError: 'Failed to load patients. Please try again.',
    retryLoadPatients: 'Retry',
    bookNewAppointment: 'Book New Clinic Appointment',
    bookingSubtitle: 'Instant walk-in registration, initial consultations, or follow-ups for branch',
    defaultDurationPrefix: 'Default appointment duration:',
    minutesUnit: 'mins',
    stepPatientTitle: 'Patient Selection',
    stepPatientDesc: 'Search by phone number, name, or PAT code',
    badgeSelected: 'Selected',
    changePatient: 'Change Patient',
    stepServiceTitle: 'Practitioner & Requested Service',
    stepServiceDesc: 'Select consultant and consultation type or clinical package',
    practitionerLabel: 'Practitioner / Consultant *',
    serviceTypeLabel: 'Clinical Service Type *',
    categoryAll: 'All',
    categoryConsultation: 'Consultations',
    categoryFollowUp: 'Follow-ups',
    categoryPackage: 'Nutrition Packages',
    loadingServices: 'Loading approved clinical services...',
    noServicesFound: 'No registered clinical services found',
    badgeConsultation: 'Consultation',
    badgeFollowUp: 'Follow-up',
    badgePackage: 'Package Session',
    stepSlotTitle: 'Select Date & Available Slot',
    stepSlotDesc: 'Choose the day and attendance time at the clinic',
    stepNotesTitle: 'Visit / Consultation Notes (Optional)',
    notesPlaceholder: 'Any notes regarding patient condition or arrival details...',
    summaryTitle: 'Booking Summary & Instant Confirmation',
    badgeReady: 'Ready to Register',
    summaryPatient: 'Patient:',
    summaryDoctor: 'Practitioner:',
    summaryDateTime: 'Date & Time:',
    summaryFee: 'Due Fee:',
    submittingBooking: 'Confirming appointment booking...',
    confirmBookingBtn: 'Confirm & Register Appointment',
    bookingErrorGeneric: 'An error occurred while booking the appointment.',
    defaultServiceName: 'Clinic Consultation',
    bookingSuccessTitle: 'Appointment Successfully Booked & Confirmed!',
    bookingSuccessSubtitle: 'Appointment confirmed and scheduled successfully',
    queueNumber: 'Queue Token',
    appointmentCode: 'Appointment ID:',
    service: 'Service:',
    dateTime: 'Date & Time:',
    recordedFee: 'Recorded Fee:',
    perCatalog: 'As per catalog',
    today: 'Today',
    viewInSchedule: 'View in Appointments Schedule',
    bookAnother: 'Book Another Appointment +',
    directoryTitle: 'Appointments Schedule',
    searchPlaceholder: 'Search by patient name, phone, or appointment ID...',
    filterAll: 'All Statuses',
    filterScheduled: 'Scheduled',
    filterCheckedIn: 'Checked In',
    filterClosed: 'Completed',
    filterCancelled: 'Cancelled',
    filterNoShow: 'No-Show',
    presetToday: 'Today',
    presetTomorrow: 'Tomorrow',
    presetWeek: 'Next 7 Days',
    presetCustom: 'Custom Date',
    allDoctors: 'All Practitioners',
    queueCol: 'Queue',
    timeCol: 'Time',
    patientCol: 'Patient',
    doctorCol: 'Practitioner',
    serviceCol: 'Service',
    feeCol: 'Fee',
    statusCol: 'Status',
    actionsCol: 'Actions',
    noAppointmentsFound: 'No appointments found for the selected criteria.',
    bookFirstAppointment: 'Book First Appointment Now',
    checkInAction: 'Check In',
    closeAction: 'Complete',
    cancelAction: 'Cancel',
  },
  financial: {
    deskTitle: 'Financial Hub & Cashier Desk',
    deskSubtitle: 'Monitor daily clinic revenue, sales invoices, cashier drawer closeout, and ERPNext billing',
    navLabel: 'Financial & Cashier Hub',
    tabOverview: 'Overview & Invoices',
    tabInvoices: 'Invoices & Collections',
    tabPayments: 'Payments Ledger',
    tabRefunds: 'Refunds & Credit Notes',
    tabShiftCloseout: 'Daily Cash Drawer & Shift Closeout',
    tabInsurance: 'Insurance & Claims',
    tabAccruals: 'Doctor Accruals',
    paymentsLedgerTitle: 'Payments Ledger & Vouchers',
    refundsTitle: 'Refunds & Credit Notes',
    insuranceTitle: 'Insurance Invoices & Claims',
    accrualsTitle: 'Doctor Accruals & Commissions',
    comingSoonAccrualsTitle: 'Doctor Accruals & Compensation (Coming Soon)',
    comingSoonAccrualsDesc: 'Integration with ERPNext Doctor Contracts, commissions, and payroll is scheduled for Phase 2.',
    accrualsSubTitle: 'Track doctor commission splits, clinic margin, and cash-realized settlements',
    doctorShare: 'Doctor Share',
    clinicMargin: 'Clinic Margin',
    effectiveSplitRate: 'Avg Commission %',
    settlePeriod: 'Settle Period',
    settlementSuccess: 'Practitioner settlement disbursement posted to ERPNext successfully',
    settledStatus: 'Settled',
    pendingStatus: 'Pending',
    todayCollections: "Today's Collections",
    unpaidInvoices: 'Unpaid Invoices',
    mtdRevenue: 'MTD Revenue',
    creditNotes: 'Total Credit Notes',
    recordPayment: 'Record Payment',
    quickCollect: 'Quick Payment',
    closeShift: 'Close Current Shift',
    printReceipt: 'Print Receipt (80mm)',
    shareWhatsApp: 'Share on WhatsApp',
    refundAction: 'Issue Refund / Credit Note',
    cashDrawer: 'Cash Drawer',
    countedCash: 'Physical Counted Cash',
    expectedCash: 'Expected Drawer Cash',
    discrepancy: 'Discrepancy (Over/Short)',
    paymentMethods: {
      cash: 'Cash',
      card: 'Credit Card / POS',
      transfer: 'Bank Transfer / InstaPay',
      insurance: 'Medical Insurance',
    },
    invoiceStatus: {
      paid: 'Paid',
      unpaid: 'Unpaid',
      partlyPaid: 'Partly Paid',
      overdue: 'Overdue',
      return: 'Returned / Cancelled',
    },
  },
  adminShell: {
    roles: {
      admin: 'System Admin',
      clinic_manager: 'Clinic Manager',
      receptionist: 'Reception Desk',
      dietitian: 'Clinical Dietitian',
      nurse: 'Nursing Staff',
      accountant: 'Accountant',
      staff: 'Clinic Staff',
    },
    groups: {
      dailyOps: 'Daily Operations',
      caseFollowups: 'Case Follow-ups',
      communications: 'Communications Hub',
      referrals: 'Medical Referrals & Routing',
      financial: 'Revenue & Treasury',
      catalog: 'Services & Packages',
      clinicalVault: 'Clinical Plans & Vault',
      systemConfig: 'System Settings & Config',
    },
    nav: {
      dashboard: 'Dashboard & Metrics',
      appointments: 'Reception & Bookings',
      queue: 'Live Patient Queue',
      patients: 'Patients & Subscribers',
      onlineCare: 'Online Care',
      onlineCareSessions: 'Live Video Sessions',
      onlineCareAssessments: 'Intake Assessments',
      onlineCarePlans: 'Due Nutrition Plans',
      clinicCare: 'Clinic Care',
      clinicCareSessions: 'Clinic Consultations',
      clinicCareAssessments: 'Clinic Assessments',
      clinicCarePlans: 'Clinic Nutrition Plans',
      vitalsHub: 'Vitals & Measurements',
      notifications: 'Notifications & Alerts',
      notificationsInbox: 'Notification Inbox',
      notificationsBroadcast: 'Broadcast Studio',
      notificationsSent: 'Sent History',
      notificationsPreferences: 'Channels & Preferences',
      communications: 'Campaigns & Messaging',
      commsChat: 'Live Chat',
      commsCampaigns: 'Broadcast Campaigns',
      commsLogs: 'Delivery Logs',
      commsProviders: 'Gateways & Providers',
      workflows: 'Workflows & Automation',
      aiPlatform: 'Dynamic AI Platform',
      aiAccounts: 'Accounts & Vault',
      aiProviders: 'Providers & Schemas',
      aiProfiles: 'Routing Profiles',
      aiUsage: 'Usage & Quotas',
      referrals: 'Referrals & Routing',
      referralsOutbound: 'Outbound Referrals',
      referralsInbound: 'Inbound Referral Intake',
      referralsDirectory: 'Medical Directory',
      referralsAnalytics: 'Response Time & Metrics',
      invoices: 'Invoices Ledger',
      payments: 'Payments Ledger',
      refunds: 'Refunds & Returns',
      closeout: 'Shift Closeout',
      insurance: 'Medical Insurance',
      accruals: 'Practitioner Accruals',
      subscriptions: 'Subscriptions & Manual Review',
      subscriptionsPending: 'Pending Payment Requests',
      subscriptionsActive: 'Active Subscribers Ledger',
      catalogServices: 'Clinical Services',
      catalogPackages: 'Treatment Packages',
      catalogPractitioners: 'Practitioner Settings',
      catalogDiscounts: 'Temporary Discounts',
      clinicalDocuments: 'Documents & Plans Vault',
      settingsFacility: 'Facility & Operations',
      settingsGeneral: 'Clinic Profile & Info',
      settingsBranches: 'Branches & Facilities',
      settingsQueueDisplay: 'Waiting Area Display',
      settingsBookingPolicies: 'Booking Policies',
      settingsCurrencies: 'Currencies & Exchange',
      settingsStaff: 'Staff & Permissions',
      settingsPrivileges: 'Roles & Privileges Matrix',
      settingsStaffAccounts: 'Staff Accounts',
      settingsPortalUsers: 'Portal Customers & Patients',
      settingsStaffRoster: 'Staff Roster & Shifts',
      settingsHolidays: 'Holidays & Time Off',
      settingsSecurity: 'Security & Integrations',
      settingsAudit: 'Audit & Security Logs',
      settingsIntegrations: 'Integrations & Webhooks',
      settingsSystem: 'System Diagnostics',
    },
    badges: {
      live: 'Live',
      newBadge: 'New',
      remote: 'Remote',
      adminBadge: 'Admin',
    },
    routes: {
      appointments: 'Live Reception Desk',
      queue: 'Live Patient Queue',
      patients: 'Patients & Subscribers',
      financial: 'Revenue & Treasury Hub',
      notifications: 'Notifications & Alerts',
      communications: 'Communications Hub',
      catalog: 'Services & Packages Catalog',
      documents: 'Clinical Plans Vault',
      staff: 'Staff & Privileges',
      security: 'Security & System',
      settings: 'Facility & Settings',
      ops: 'Operations & Server Status',
      dashboard: 'Dashboard & Metrics',
    },
    topBar: {
      connectedServer: 'Server Connected',
      patientPortalLink: 'Patient Portal',
      shiftHoursPrefix: 'Shift:',
      commandPaletteTrigger: 'Quick Search...',
      commandPalettePlaceholder: 'Search by name, phone, email, or PAT-XXXXX...',
      commandPaletteTitle: 'Quick Patient Search (Ctrl+K)',
      commandPaletteEmpty: 'No patients found matching this search.',
      commandPaletteLoading: 'Loading patient registry...',
      commandPaletteError: 'Failed to load patient registry. Please try again.',
      commandPaletteRetry: 'Retry',
      languageToggleAria: 'Change Language',
      languageArabic: 'العربية',
      languageEnglish: 'English',
      branchPrefix: 'Branch:',
      minutesShort: 'mins',
      visitShort: 'visit',
      logout: 'Sign Out',
    },
    drawer: {
      activeUserPrefix: 'Current User:',
      openMenuAria: 'Open main navigation',
      closeMenuAria: 'Close menu',
      consoleTagline: 'Nutrishift Clinic Console',
      adminConsoleBadge: 'Admin Console',
      brandName: 'NutriShift',
    },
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
