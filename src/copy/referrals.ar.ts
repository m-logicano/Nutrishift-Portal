/**
 * Referral Center Arabic Localization Copy
 * Location: src/copy/referrals.ar.ts
 */

export const REFERRALS_COPY_AR = {
  hubTitle: 'مركز الإحالات الطبية والتوجيه',
  hubSubtitle: 'إدارة وتتبع مسارات تحويل المرضى، الاستقبال، وإغلاق حلقة الرعاية السريرية',

  nav: {
    outbound: 'الإحالات الصادرة والمتابعة',
    inbound: 'منصة فحص واستقبال الإحالات',
    directory: 'دليل المراكز والشبكة الطبية',
    analytics: 'مؤشرات الإنجاز وزمن الاستجابة',
    dossier: 'ملف الإحالة والسجل الزمني',
  },

  scopes: {
    THIS_TENANT: 'نفس العيادة / طبيب آخر',
    INTERNAL_NETWORK: 'فروع الشبكة الداخلية',
    CONTRACTED: 'مركز طبي متعاقد (شريك)',
    KNOWN_EXTERNAL: 'مركز خارجي مسجل',
    EXTERNAL: 'إحالة خارجية حرة',
  },

  scopesSub: {
    THIS_TENANT: 'تحويل داخلي بين التخصصات',
    INTERNAL_NETWORK: 'تحويل لفرع آخر داخل المؤسسة',
    CONTRACTED: 'شراكة معتمدة وأسعار متفق عليها',
    KNOWN_EXTERNAL: 'قائمة المراكز والمستشفيات المعتمدة',
    EXTERNAL: 'إدخال يدوي لبيانات المركز الخارجي',
  },

  statuses: {
    PENDING: 'قيد التقييم والاستقبال',
    ACCEPTED: 'تم القبول وجارٍ التحديد',
    REJECTED: 'معتذر عنها',
    SCHEDULED: 'تم حجز الموعد',
    ATTENDED: 'تم حضور المريض',
    CLOSED_LOOP: 'مكتملة ومغلقة بالتقرير',
    CANCELLED: 'تم الإلغاء',
  },

  urgencies: {
    ROUTINE: 'عادية (روتينية)',
    URGENT: 'عاجلة (أولوية)',
    EMERGENCY: 'طارئة جداً (فورية)',
  },

  facilityTypes: {
    HOSPITAL: 'مستشفى عام / تخصصي',
    CLINIC: 'مجمع عيادات / مركز طبي',
    LAB: 'معمل تحاليل طبية',
    IMAGING_CENTER: 'مركز أشعة وتشخيص',
    SPECIALIST_CENTER: 'مركز تخصصي متقدم',
    EMERGENCY: 'طوارئ واستقبال حرج',
    PHYSIOTHERAPY: 'علاج طبيعي وتأهيل',
    OTHER: 'أخرى',
  },

  reasons: {
    EQUIPMENT_DEFICIT: 'عدم توفر التجهيزات أو الأجهزة المطلوبة',
    SPECIALIST_CONSULTATION: 'طلب استشارة طبيب أخصائي دقيق',
    ADVANCED_DIAGNOSTICS: 'فحوصات تشخيصية متقدمة',
    SURGICAL_INTERVENTION: 'تدخل جراحي أو مناظير',
    INTENSIVE_CARE: 'حاجة لرعاية حرجة أو عناية مركزة',
    SERVICE_UNAVAILABLE: 'الخدمة غير متوفرة في المركز حالياً',
    PATIENT_REQUEST: 'بناءً على رغبة المريض أو عائلته',
    SECOND_OPINION: 'أخذ رأي طبي استشاري ثانٍ',
    CONTINUED_CARE: 'متابعة علاجية في مركز قريب للمريض',
    OTHER: 'سبب سريري آخر',
  },

  fields: {
    referralNumber: 'رقم الإحالة',
    patient: 'المريض',
    orderingDoctor: 'الطبيب المُحيل',
    destination: 'جهة التحويل',
    scope: 'نطاق الإحالة',
    facilityType: 'نوع المنشأة',
    urgency: 'مستوى الاستعجال',
    status: 'حالة الإحالة',
    goal: 'الهدف من الإحالة والمطلوب إنجازه',
    notes: 'ملاحظات وتوصيات سريرية',
    specialties: 'التخصصات المطلوبة',
    preAuth: 'الموافقة المسبقة للتأمين',
    orderedAt: 'تاريخ الإحالة',
    deadline: 'الموعد الأقصى للاستجابة',
    facilityName: 'اسم المركز / المنشأة',
    contact: 'رقم التواصل',
    address: 'العنوان',
    slaEscalated: 'تجاوزت الحد الزمني المستهدف (SLA Breach)',
  },

  actions: {
    newReferral: 'إصدار إحالة جديدة',
    accept: 'قبول وتحديد موعد',
    reject: 'الاعتذار عن الاستقبال',
    schedule: 'حجز موعد بالجدول',
    closeLoop: 'إرفاق التقرير وإغلاق الإحالة',
    viewDossier: 'عرض ملف الإحالة',
    exportPdf: 'طباعة نموذج الإحالة',
    filterAll: 'كافة الحالات',
    searchPlaceholder: 'بحث باسم المريض، رقم الهاتف أو رقم الإحالة...',
    noSpecialtyRequired: 'لا يشترط تخصص محدد (خدمات تشخيصية)',
  },

  alerts: {
    createSuccess: 'تم إصدار وحفظ الإحالة الطبية بنجاح وإشعار المريض',
    acceptSuccess: 'تم قبول الإحالة وجارٍ تحويل المريض لمسار الحجز',
    rejectSuccess: 'تم تسجيل الاعتذار وتحديث السجل مع إشعار الطبيب المحيل',
    closeLoopSuccess: 'تم إغلاق حلقة الإحالة وإرسال التقرير النهائي للمشرف السريري',
    errorGeneric: 'حدث خطأ أثناء معالجة الإحالة، يرجى المحاولة لاحقاً',
  },
} as const;
