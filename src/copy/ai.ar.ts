export interface AICopyDictionary {
  readonly title: string;
  readonly subtitle: string;
  readonly nav: {
    readonly providers: string;
    readonly accounts: string;
    readonly profiles: string;
    readonly usage: string;
  };
  readonly protocols: {
    readonly google_gemini: string;
    readonly openai_compatible: string;
    readonly anthropic_messages: string;
    readonly custom_http: string;
  };
  readonly capabilities: {
    readonly text_completion: string;
    readonly chat_stream: string;
    readonly structured_json: string;
    readonly vision: string;
    readonly pdf: string;
  };
  readonly profileCapabilities: {
    readonly chat_stream: string;
    readonly structured_extraction: string;
    readonly multimodal_extraction: string;
    readonly text_completion: string;
  };
  readonly ownershipScopes: {
    readonly tenant: string;
    readonly shared_assigned: string;
    readonly platform_global: string;
    readonly user_byok: string;
  };
  readonly healthStatuses: {
    readonly healthy: string;
    readonly degraded: string;
    readonly failing: string;
    readonly unconfigured: string;
  };
  readonly providersPage: {
    readonly heading: string;
    readonly description: string;
    readonly addButton: string;
    readonly editButton: string;
    readonly builtInBadge: string;
    readonly customBadge: string;
    readonly activeLabel: string;
    readonly inactiveLabel: string;
    readonly testMappingButton: string;
    readonly syncModelsButton: string;
    readonly deleteButton: string;
    readonly deleteConfirm: string;
    readonly emptyState: string;
    readonly modelsCountLabel: string;
    readonly fieldsCountLabel: string;
  };
  readonly providerDialog: {
    readonly createTitle: string;
    readonly editTitle: string;
    readonly providerKeyLabel: string;
    readonly displayNameEnLabel: string;
    readonly displayNameArLabel: string;
    readonly protocolFamilyLabel: string;
    readonly descriptionLabel: string;
    readonly capabilitiesLabel: string;
    readonly credentialSchemaLabel: string;
    readonly modelConfigSchemaLabel: string;
    readonly mappingConfigLabel: string;
    readonly availableModelsLabel: string;
    readonly addFieldButton: string;
    readonly fieldKeyLabel: string;
    readonly fieldLabelEn: string;
    readonly fieldLabelAr: string;
    readonly fieldTypeLabel: string;
    readonly fieldSecretLabel: string;
    readonly fieldRequiredLabel: string;
    readonly fieldDefaultLabel: string;
    readonly saveButton: string;
    readonly cancelButton: string;
  };
  readonly accountsPage: {
    readonly heading: string;
    readonly description: string;
    readonly addButton: string;
    readonly editButton: string;
    readonly testConnectionButton: string;
    readonly assignmentsButton: string;
    readonly deleteButton: string;
    readonly deleteConfirm: string;
    readonly cooldownBadge: string;
    readonly emptyState: string;
    readonly hintsLabel: string;
    readonly priorityLabel: string;
    readonly limitsLabel: string;
    readonly superAdminOnlyHint: string;
  };
  readonly accountDialog: {
    readonly createTitle: string;
    readonly editTitle: string;
    readonly providerLabel: string;
    readonly accountNameLabel: string;
    readonly ownershipScopeLabel: string;
    readonly ownerTenantLabel: string;
    readonly branchIdLabel: string;
    readonly ownerUserIdLabel: string;
    readonly defaultModelLabel: string;
    readonly allowedModelsLabel: string;
    readonly priorityLabel: string;
    readonly dailyRequestLimitLabel: string;
    readonly dailyTokenLimitLabel: string;
    readonly monthlyTokenLimitLabel: string;
    readonly isEnabledLabel: string;
    readonly secretRotationHint: string;
    readonly immutableScopeHint: string;
    readonly dynamicCredentialsTitle: string;
    readonly dynamicModelConfigTitle: string;
    readonly saveButton: string;
    readonly cancelButton: string;
  };
  readonly assignmentsDialog: {
    readonly title: string;
    readonly subtitle: string;
    readonly tenantTab: string;
    readonly userAccessTab: string;
    readonly selectTenantLabel: string;
    readonly priorityLabel: string;
    readonly allowedModelsLabel: string;
    readonly dailyRequestLimitLabel: string;
    readonly dailyTokenLimitLabel: string;
    readonly monthlyTokenLimitLabel: string;
    readonly addOrUpdateButton: string;
    readonly revokeButton: string;
    readonly userIdLabel: string;
    readonly grantUserButton: string;
    readonly emptyAssignments: string;
    readonly emptyUserAccess: string;
    readonly loadingLabel: string;
    readonly tenantRequired: string;
    readonly userIdRequired: string;
    readonly priorityShort: string;
    readonly reqDayShort: string;
    readonly tokDayShort: string;
    readonly tokMonthShort: string;
    readonly closeButton: string;
  };
  readonly profilesPage: {
    readonly heading: string;
    readonly description: string;
    readonly addButton: string;
    readonly editButton: string;
    readonly deleteButton: string;
    readonly deleteConfirm: string;
    readonly platformBadge: string;
    readonly tenantOverrideBadge: string;
    readonly routeOrderLabel: string;
    readonly pinnedAccountLabel: string;
    readonly dynamicAccountLabel: string;
    readonly emptyState: string;
  };
  readonly profileDialog: {
    readonly createTitle: string;
    readonly editTitle: string;
    readonly profileKeyLabel: string;
    readonly displayNameEnLabel: string;
    readonly displayNameArLabel: string;
    readonly capabilityLabel: string;
    readonly systemPromptLabel: string;
    readonly temperatureLabel: string;
    readonly maxOutputTokensLabel: string;
    readonly timeoutMsLabel: string;
    readonly maxRetriesLabel: string;
    readonly isActiveLabel: string;
    readonly routesTitle: string;
    readonly addRouteButton: string;
    readonly providerLabel: string;
    readonly accountLabel: string;
    readonly modelLabel: string;
    readonly saveButton: string;
    readonly cancelButton: string;
  };
  readonly usagePage: {
    readonly heading: string;
    readonly description: string;
    readonly filterProfileLabel: string;
    readonly filterAccountLabel: string;
    readonly filterFromLabel: string;
    readonly filterToLabel: string;
    readonly applyFiltersButton: string;
    readonly totalRequestsLabel: string;
    readonly totalTokensLabel: string;
    readonly estimatedCostLabel: string;
    readonly avgLatencyLabel: string;
    readonly errorCountLabel: string;
    readonly emptyState: string;
    readonly columns: {
      readonly hour: string;
      readonly profile: string;
      readonly model: string;
      readonly requests: string;
      readonly tokens: string;
      readonly latency: string;
      readonly costUsd: string;
    };
  };
  readonly workflowInspector: {
    readonly title: string;
    readonly actionLabel: string;
    readonly routingProfileLabel: string;
    readonly accountOverrideLabel: string;
    readonly useProfileDefault: string;
    readonly promptTemplateLabel: string;
    readonly outputKeyLabel: string;
    readonly outputVariablesHint: string;
    readonly variableBindingHint: string;
    readonly generateAstPlaceholder: string;
    readonly generateAstButton: string;
  };
  readonly errors: {
    readonly forbidden: string;
    readonly providerNotFound: string;
    readonly accountNotFound: string;
    readonly builtInDeleteBlocked: string;
    readonly immutableScopeError: string;
    readonly ssrfBlocked: string;
    readonly invalidMappingSchema: string;
    readonly noEligibleAccount: string;
    readonly quotaExceeded: string;
    readonly unexpectedFailure: string;
  };
  readonly feedback: {
    readonly saved: string;
    readonly deleted: string;
    readonly connectionHealthy: string;
    readonly connectionFailed: string;
    readonly modelsSynced: string;
  };
}

export const AI_COPY_AR: AICopyDictionary = {
  title: 'منصة الذكاء الاصطناعي الديناميكية',
  subtitle: 'إدارة مزودي الذكاء الاصطناعي، خزينة المفاتيح المشفرة، حصص العيادات، وسلاسل التوجيه البديلة.',
  nav: {
    providers: 'المزودون والمخططات',
    accounts: 'الحسابات وخزينة المفاتيح',
    profiles: 'ملفات التوجيه والبدائل',
    usage: 'الاستهلاك والتكلفة',
  },
  protocols: {
    google_gemini: 'Google Gemini (SDK)',
    openai_compatible: 'OpenAI-Compatible (REST / SSE)',
    anthropic_messages: 'Anthropic Messages',
    custom_http: 'Custom HTTP (Mapping-Driven)',
  },
  capabilities: {
    text_completion: 'توليد النصوص',
    chat_stream: 'البث الحي للمحادثات',
    structured_json: 'استخراج JSON مهيكل',
    vision: 'تحليل الصور',
    pdf: 'تحليل مستندات PDF',
  },
  profileCapabilities: {
    chat_stream: 'محادثات البث الحي',
    structured_extraction: 'استخراج بيانات مهيكل',
    multimodal_extraction: 'استخراج وسائط متعددة (صور وPDF)',
    text_completion: 'إكمال النصوص والأتمتة',
  },
  ownershipScopes: {
    tenant: 'مخصص للعيادة / الفرع',
    shared_assigned: 'مشترك ومعين لعيادات محددة',
    platform_global: 'افتراضي على مستوى المنصة',
    user_byok: 'مفتاح شخصي للممارس (BYOK)',
  },
  healthStatuses: {
    healthy: 'متصل وسليم',
    degraded: 'متذبذب / بطيء',
    failing: 'فشل الاتصال',
    unconfigured: 'غير مختبر بعد',
  },
  providersPage: {
    heading: 'كتالوج مزودي الذكاء الاصطناعي ومخططات البيانات',
    description: 'أضف أي مزود جديد وحدد حقول الاعتماد وتعيينات الطلب والاستجابة دون تعديل الكود.',
    addButton: 'إضافة مزود جديد',
    editButton: 'تعديل المخطط',
    builtInBadge: 'مدمج بالمنصة',
    customBadge: 'مزود مخصص',
    activeLabel: 'نشط',
    inactiveLabel: 'معطل',
    testMappingButton: 'اختبار التعيين',
    syncModelsButton: 'مزامنة النماذج',
    deleteButton: 'حذف',
    deleteConfirm: 'هل أنت متأكد من حذف هذا المزود المخصص؟ لا يمكن الحذف إذا كان مرتبطاً بحسابات أو مسارات.',
    emptyState: 'لا يوجد مزودو ذكاء اصطناعي مسجلون بعد.',
    modelsCountLabel: 'النماذج المتاحة',
    fieldsCountLabel: 'حقول الاعتماد',
  },
  providerDialog: {
    createTitle: 'إضافة مخطط مزود ذكاء اصطناعي',
    editTitle: 'تعديل مخطط المزود وتعيينات الواجهة',
    providerKeyLabel: 'معرف المزود الفريد (Slug)',
    displayNameEnLabel: 'الاسم بالإنجليزية',
    displayNameArLabel: 'الاسم بالعربية',
    protocolFamilyLabel: 'عائلة البروتوكول التنفيذي',
    descriptionLabel: 'الوصف التشغيلي',
    capabilitiesLabel: 'القدرات المدعومة',
    credentialSchemaLabel: 'مخطط حقول الاعتماد (JSON)',
    modelConfigSchemaLabel: 'مخطط إعدادات النموذج (JSON)',
    mappingConfigLabel: 'تعيينات الطلب والاستجابة والأخطاء وفحص الاتصال (JSON)',
    availableModelsLabel: 'كتالوج النماذج المتاحة والأسعار (JSON)',
    addFieldButton: 'إضافة حقل اعتماد',
    fieldKeyLabel: 'المفتاح (dot-path)',
    fieldLabelEn: 'التسمية (EN)',
    fieldLabelAr: 'التسمية (AR)',
    fieldTypeLabel: 'نوع الحقل',
    fieldSecretLabel: 'سري (مشفر)',
    fieldRequiredLabel: 'إلزامي',
    fieldDefaultLabel: 'قيمة افتراضية',
    saveButton: 'حفظ مخطط المزود',
    cancelButton: 'إلغاء',
  },
  accountsPage: {
    heading: 'خزينة حسابات ومفاتيح الذكاء الاصطناعي',
    description: 'توليد نماذج الإدخال ديناميكياً من مخطط المزود، مع تشفير AES-256-GCM وتوزيع الحصص لكل عيادة.',
    addButton: 'إضافة حساب مزود',
    editButton: 'تعديل / تدوير المفاتيح',
    testConnectionButton: 'اختبار الاتصال',
    assignmentsButton: 'تعيين العيادات والمستخدمين',
    deleteButton: 'حذف',
    deleteConfirm: 'هل أنت متأكد من حذف هذا الحساب المشفر؟',
    cooldownBadge: 'فترة تهدئة (429)',
    emptyState: 'لا توجد حسابات مزودين مرئية لهذه العيادة حالياً.',
    hintsLabel: 'المفاتيح المرمزة',
    priorityLabel: 'الأولوية',
    limitsLabel: 'الحدود اليومية / الشهرية',
    superAdminOnlyHint: 'إنشاء الحسابات المشتركة أو العالمية متاح لمدير النظام فقط.',
  },
  accountDialog: {
    createTitle: 'إضافة حساب مزود مشفر',
    editTitle: 'تحديث بيانات الحساب وتدوير المفاتيح',
    providerLabel: 'مزود الذكاء الاصطناعي',
    accountNameLabel: 'الاسم التعريفي للحساب',
    ownershipScopeLabel: 'نطاق الملكية والمشاركة',
    ownerTenantLabel: 'العيادة المالكة',
    branchIdLabel: 'معرف الفرع (اختياري)',
    ownerUserIdLabel: 'معرف الممارس / المستخدم',
    defaultModelLabel: 'النموذج الافتراضي',
    allowedModelsLabel: 'النماذج المسموح بها (مفصولة بفاصلة)',
    priorityLabel: 'أولوية الاختيار (الأقل يُنفذ أولاً)',
    dailyRequestLimitLabel: 'حد الطلبات اليومي',
    dailyTokenLimitLabel: 'حد التوكنز اليومي',
    monthlyTokenLimitLabel: 'حد التوكنز الشهري',
    isEnabledLabel: 'الحساب مفعل وجاهز للتنفيذ',
    secretRotationHint: 'اترك حقول المفاتيح السرية فارغة للإبقاء على القيم المشفرة الحالية دون تغيير.',
    immutableScopeHint: 'نطاق الملكية والعيادة المالكة غير قابلين للتعديل للحفاظ على سلامة التشفير المرتبط بالنطاق (AAD).',
    dynamicCredentialsTitle: 'بيانات الاعتماد المطلوبة حسب مخطط المزود',
    dynamicModelConfigTitle: 'إعدادات النموذج المخصصة حسب مخطط المزود',
    saveButton: 'حفظ وتشفير الحساب',
    cancelButton: 'إلغاء',
  },
  assignmentsDialog: {
    title: 'إدارة صلاحيات وتعيينات الحساب المشترك',
    subtitle: 'حدد العيادات والمستخدمين المخولين باستخدام هذا الحساب مع حصص مستقلة.',
    tenantTab: 'تعيين العيادات',
    userAccessTab: 'صلاحيات المستخدمين',
    selectTenantLabel: 'العيادة المستهدفة',
    priorityLabel: 'أولوية العيادة',
    allowedModelsLabel: 'النماذج المسموحة لهذه العيادة (اختياري)',
    dailyRequestLimitLabel: 'حد الطلبات اليومي للعيادة',
    dailyTokenLimitLabel: 'حد التوكنز اليومي للعيادة',
    monthlyTokenLimitLabel: 'حد التوكنز الشهري للعيادة',
    addOrUpdateButton: 'حفظ التعيين',
    revokeButton: 'إلغاء الصلاحية',
    userIdLabel: 'معرف المستخدم',
    grantUserButton: 'منح / تحديث صلاحية المستخدم',
    emptyAssignments: 'لم يتم تعيين هذا الحساب المشترك لأي عيادة بعد.',
    emptyUserAccess: 'لا توجد قيود أو صلاحيات فردية مسجلة على هذا الحساب.',
    loadingLabel: 'جارٍ التحميل...',
    tenantRequired: 'معرف العيادة مطلوب',
    userIdRequired: 'معرف المستخدم مطلوب',
    priorityShort: 'الأولوية',
    reqDayShort: 'طلب/يوم',
    tokDayShort: 'توكن/يوم',
    tokMonthShort: 'توكن/شهر',
    closeButton: 'إغلاق',
  },
  profilesPage: {
    heading: 'ملفات التوجيه حسب القدرة وسلاسل البدائل',
    description: 'اربط كل مهمة سريرية أو مسار عمل بسلسلة مرتبة من المزودين والنماذج للانتقال الفوري عند الضغط أو الأعطال.',
    addButton: 'إضافة ملف توجيه',
    editButton: 'تعديل المسارات',
    deleteButton: 'حذف',
    deleteConfirm: 'هل أنت متأكد من حذف ملف التوجيه هذا؟',
    platformBadge: 'افتراضي للمنصة',
    tenantOverrideBadge: 'تخصيص العيادة',
    routeOrderLabel: 'مسار',
    pinnedAccountLabel: 'حساب مثبت',
    dynamicAccountLabel: 'اختيار ديناميكي (5 مستويات)',
    emptyState: 'لا توجد ملفات توجيه مسجلة بعد.',
  },
  profileDialog: {
    createTitle: 'إنشاء ملف توجيه جديد',
    editTitle: 'تعديل ملف التوجيه ومسارات البديل',
    profileKeyLabel: 'مفتاح الملف (Profile Key)',
    displayNameEnLabel: 'الاسم بالإنجليزية',
    displayNameArLabel: 'الاسم بالعربية',
    capabilityLabel: 'القدرة المطلوبة',
    systemPromptLabel: 'تعليمات النظام الأساسية (System Prompt)',
    temperatureLabel: 'درجة الحرارة (Temperature)',
    maxOutputTokensLabel: 'الحد الأقصى لمخرجات التوكنز',
    timeoutMsLabel: 'مهلة التنفيذ (مللي ثانية)',
    maxRetriesLabel: 'محاولات الأعطال المؤقتة (5xx)',
    isActiveLabel: 'ملف التوجيه نشط',
    routesTitle: 'سلسلة التنفيذ والبدائل المرتبة',
    addRouteButton: 'إضافة مسار بديل',
    providerLabel: 'المزود',
    accountLabel: 'تثبيت حساب (اختياري)',
    modelLabel: 'اسم النموذج',
    saveButton: 'حفظ ملف التوجيه',
    cancelButton: 'إلغاء',
  },
  usagePage: {
    heading: 'تحليلات الاستهلاك والحصص والتكلفة التقديرية',
    description: 'متابعة عدد الطلبات والتوكنز ومتوسط زمن الاستجابة والتكلفة لكل عيادة وحساب ونموذج.',
    filterProfileLabel: 'تصفية حسب ملف التوجيه',
    filterAccountLabel: 'تصفية حسب الحساب',
    filterFromLabel: 'من تاريخ',
    filterToLabel: 'إلى تاريخ',
    applyFiltersButton: 'تطبيق التصفية',
    totalRequestsLabel: 'إجمالي الطلبات',
    totalTokensLabel: 'إجمالي التوكنز',
    estimatedCostLabel: 'التكلفة التقديرية (USD)',
    avgLatencyLabel: 'متوسط الاستجابة',
    errorCountLabel: 'الأخطاء المسجلة',
    emptyState: 'لا توجد سجلات استخدام مطابقة لمعايير التصفية الحالية.',
    columns: {
      hour: 'الساعة (توقيت العيادة)',
      profile: 'ملف التوجيه',
      model: 'النموذج',
      requests: 'الطلبات (أخطاء)',
      tokens: 'التوكنز (إدخال / إخراج)',
      latency: 'متوسط الزمن',
      costUsd: 'التكلفة',
    },
  },
  workflowInspector: {
    title: 'فاحص الإجراء التنفيذي',
    actionLabel: 'الإجراء التنفيذي',
    routingProfileLabel: 'ملف توجيه الذكاء الاصطناعي',
    accountOverrideLabel: 'تثبيت حساب مخصص (اختياري)',
    useProfileDefault: 'استخدام توجيه الملف الديناميكي (الافتراضي)',
    promptTemplateLabel: 'قالب الأمر النصي ({{variable}})',
    outputKeyLabel: 'اسم متغير المخرجات في السياق',
    outputVariablesHint: 'المخرجات المتاحة للعقد التالية',
    variableBindingHint: 'يدعم المتغيرات المتداخلة مثل $aiExtracted.riskLevel أو {{variable}}.',
    generateAstPlaceholder: 'صف مسار العمل المطلوب بالعربية أو الإنجليزية لبناء العقد والمسارات بالذكاء الاصطناعي...',
    generateAstButton: 'توليد بالذكاء الاصطناعي',
  },
  errors: {
    forbidden: 'ليس لديك صلاحية تنفيذ هذا الإجراء في نظام الذكاء الاصطناعي.',
    providerNotFound: 'مخطط مزود الذكاء الاصطناعي المطلوب غير موجود.',
    accountNotFound: 'حساب مزود الذكاء الاصطناعي غير موجود أو لا ينتمي لنطاق عيادتك.',
    builtInDeleteBlocked: 'لا يمكن حذف مزود مدمج بالمنصة؛ يمكنك تعطيله بدلاً من ذلك.',
    immutableScopeError: 'لا يمكن تغيير نطاق الملكية أو العيادة المالكة بعد إنشاء الحساب.',
    ssrfBlocked: 'تم حظر الرابط لأسباب أمنية (روابط محلية أو داخلية غير مصرح بها).',
    invalidMappingSchema: 'بنية التعيين أو المخطط غير صالحة أو تحتوي على مفاتيح محظورة.',
    noEligibleAccount: 'لا يوجد حساب مفعل متاح يلبي القدرات أو الحصص المطلوبة.',
    quotaExceeded: 'تم تجاوز الحد اليومي أو الشهري المخصص للطلبات أو التوكنز.',
    unexpectedFailure: 'حدث خطأ غير متوقع أثناء تنفيذ عملية الذكاء الاصطناعي.',
  },
  feedback: {
    saved: 'تم الحفظ بنجاح.',
    deleted: 'تم الحذف بنجاح.',
    connectionHealthy: 'الاتصال بالحساب ناجح وسليم.',
    connectionFailed: 'فشل التحقق من اتصال الحساب.',
    modelsSynced: 'تمت مزامنة قائمة النماذج بنجاح.',
  },
};
