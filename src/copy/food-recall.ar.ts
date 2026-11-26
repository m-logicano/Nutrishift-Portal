export const FOOD_RECALL_COPY_AR = {
  scopes: {
    '24-h': 'استدعاء 24 ساعة (يوم واحد)',
    '72-h': 'استدعاء 72 ساعة (3 أيام)',
    '1-week': 'استدعاء أسبوعي (7 أيام)',
    custom: 'استدعاء مخصص',
  },

  scopesShort: {
    '24-h': '24 ساعة',
    '72-h': '72 ساعة',
    '1-week': 'أسبوع',
    custom: 'مخصص',
  },

  mealSlots: {
    breakfast: 'الإفطار',
    snack_1: 'سناك صباحي',
    lunch: 'الغداء',
    snack_2: 'سناك مسائي',
    dinner: 'العشاء',
    snack_3: 'سناك ليلي',
    other: 'وجبة أخرى',
  },

  preparationMethods: {
    raw: 'طازج / نيء',
    boiled: 'مسلوق',
    grilled: 'مشوي',
    baked: 'في الفرن',
    cooked_in_oil_or_ghee: 'مطبوخ بزيت أو سمن',
    fried: 'مقلي',
    deep_fried: 'مقلي غزير',
    ready_made: 'جاهز / مصنع',
    unspecified: 'غير محدد',
  },

  defectCategories: {
    macronutrient_imbalance: 'خلل في توازن المغذيات الكبرى',
    excess_added_sugars: 'إفراط في السكريات المضافة',
    unhealthy_fats_and_frying: 'دهون غير صحية ومقليات',
    micronutrient_and_fiber_deficit: 'نقص في الألياف والمغذيات الدقيقة',
    meal_timing_and_structure: 'توزيع ومواعيد الوجبات',
    hydration_and_beverages: 'السوائل والترطيب',
  },

  severities: {
    high: 'عالي التأثير',
    moderate: 'متوسط التأثير',
    low: 'منخفض التأثير',
  },

  table: {
    title: 'سجل استدعاء الوجبات الغذائية (Food Recall)',
    description: 'السجل التراكمي لتقييم الوجبات المسجلة من المريض عبر النماذج المختلفة',
    dateRange: 'الفترة الزمنية',
    scope: 'النطاق',
    status: 'الحالة',
    avgCalories: 'متوسط السعرات',
    macroSplit: 'توزيع المغذيات (P/C/F)',
    actions: 'الإجراءات',
    emptyTitle: 'لا توجد سجلات استدعاء وجبات',
    emptyDescription: 'لم يتم تسجيل أي استدعاء وجبات لهذا المريض بعد.',
    viewDocument: 'عرض التقرير الإكلينيكي',
    reviewStatus: 'مراجعة الحالة',
    pinAction: 'تثبيت في الملف الطبي',
    unpinAction: 'إلغاء التثبيت',
    pinnedBadge: 'مثبت',
  },

  filters: {
    allScopes: 'جميع النطاقات',
    allStatuses: 'جميع الحالات',
    searchPlaceholder: 'بحث في السجلات...',
    scopeLabel: 'نطاق الاستدعاء',
    statusLabel: 'الحالة الإكلينيكية',
    dateFrom: 'من تاريخ',
    dateTo: 'إلى تاريخ',
    reset: 'إعادة ضبط',
  },

  modal: {
    title: 'التقرير الإكلينيكي لاستدعاء الوجبات',
    printButton: 'طباعة التقرير',
    closeButton: 'إغلاق',
    patientCode: 'كود المريض',
    coverage: 'نسبة التغطية',
    recordedDays: 'الأيام المسجلة',
    dayPrefix: 'اليوم',
    weekday: 'يوم عمل',
    weekend: 'عطلة أسبوعية',
    dailyTotals: 'إجمالي اليوم',
    calories: 'سعرة حرارية',
    protein: 'بروتين',
    carbs: 'كربوهيدرات',
    fat: 'دهون',
    fiber: 'ألياف',
    water: 'ماء',
    eatingWindow: 'نافذة الأكل',
    overnightFast: 'الصيام الليلي',
    nocturnalCalories: 'سعرات ليلية متأخرة',
    overallAveragesTitle: 'المتوسطات التراكمية',
    defectsTitle: 'العيوب التغذوية المرصودة',
    swapsTitle: 'البدائل والحلول الإكلينيكية المقترحة',
    qualityFlagsTitle: 'ملاحظات جودة البيانات',
    summaryTitle: 'الملخص الإكلينيكي للتحليل',
    itemsList: 'الأصناف المتناولة',
    quantity: 'الكمية',
    estimatedGrams: 'الوزن المقدر (جم)',
    preparation: 'طريقة التحضير',
  },

  pinnedCard: {
    cardTitle: 'استدعاء الوجبات الغذائية المعتمد (Food Recall)',
    cardSubtitle: 'ملخص النمط الغذائي النموذجي المثبت في الملف الطبي من قِبل أخصائي التغذية',
    pinnedBy: 'تم التثبيت بواسطة',
    pinnedAt: 'بتاريخ',
    unpinButton: 'إلغاء التثبيت',
    unpinConfirmTitle: 'هل أنت متأكد من إلغاء تثبيت هذا الاستدعاء؟',
    unpinConfirmDesc: 'سيتم إزالة الملخص من واجهة السجل الطبي، مع بقاء السجل كاملاً في قسم التقييمات.',
    cancel: 'إلغاء',
    confirm: 'تأكيد',
    noPinnedTitle: 'لا يوجد استدعاء وجبات مثبت حالياً',
    noPinnedDesc: 'يمكنك تثبيت استدعاء وجبات معتمد من قائمة استدعاء الوجبات ليظهر ملخصه هنا أثناء الاستشارة.',
    goToRecalls: 'الانتقال إلى سجل التقييمات',
    avgDailyTitle: 'المعدل اليومي النموذجي',
    topDefectsTitle: 'أبرز الملاحظات الغذائية المعتمدة',
  },

  units: {
    kcal: 'سعرة',
    grams: 'جم',
    liters: 'لتر',
    pct: '%',
  },

  macroDistribution: {
    title: 'توزيع المغذيات الكبرى (P / C / F)',
    formula: 'من إجمالي السعرات الحرارية',
  },

  messages: {
    pinSuccess: 'تم تثبيت استدعاء الوجبات في السجل الطبي بنجاح',
    unpinSuccess: 'تم إلغاء تثبيت استدعاء الوجبات من السجل الطبي',
    pinError: 'حدث خطأ أثناء تثبيت استدعاء الوجبات',
    unpinError: 'حدث خطأ أثناء إلغاء التثبيت',
    approvedOnlyError: 'لا يمكن تثبيت سوى استدعاءات الوجبات المعتمدة (Approved)',
  },
} as const;

type DeepStringRecord<T> = {
  [K in keyof T]: T[K] extends object ? DeepStringRecord<T[K]> : string;
};

export type FoodRecallCopy = DeepStringRecord<typeof FOOD_RECALL_COPY_AR>;
