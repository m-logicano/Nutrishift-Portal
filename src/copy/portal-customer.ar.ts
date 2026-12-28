export interface PortalCustomerCopy {
  hero: {
    badge: string;
    welcomePrefix: string;
    subtitle: string;
    customerIdLabel: string;
  };
  cards: {
    activatePatient: {
      badge: string;
      title: string;
      desc: string;
      cta: string;
    };
    freeLibrary: {
      badge: string;
      title: string;
      desc: string;
      cta: string;
    };
    bookConsultation: {
      badge: string;
      title: string;
      desc: string;
      cta: string;
    };
  };
  profileGuidance: {
    badge: string;
    title: string;
    desc: string;
    cta: string;
  };
  store: {
    title: string;
    subtitle: string;
    cta: string;
    suggestedGuides: {
      sectionTitle: string;
      badge: string;
      title: string;
      desc: string;
      cta: string;
    };
  };
  applyPatientDialog: {
    badge: string;
    title: string;
    description: string;
    linkedEmailPrefix: string;
    fullNameLabel: string;
    fullNamePlaceholder: string;
    dobLabel: string;
    healthGoalsLabel: string;
    healthGoalsPlaceholder: string;
    cancelCta: string;
    submitCta: string;
    submittingCta: string;
    missingCustomerIdError: string;
    genericValidationError: string;
    genericSubmitError: string;
    unexpectedError: string;
    nameMinError: string;
    goalsMaxError: string;
    successTitle: string;
    successDescription: string;
    successTierNote: string;
    successCta: string;
    existingClinicFileTitle: string;
    existingClinicFileDescription: string;
    existingClinicFileFamilyDescription: string;
    existingClinicFileEmailHint: string;
    otpClaimSendBtn: string;
    otpClaimVerifyBtn: string;
    otpClaimSuccessTitle: string;
  };
}

export const PORTAL_CUSTOMER_COPY_AR: PortalCustomerCopy = {
  hero: {
    badge: 'بوابة المشتركين والخدمات الرقمية',
    welcomePrefix: 'أهلاً بك،',
    subtitle:
      'حسابك مفعل الآن كعميل مسجل في نيوتري شيفت. يمكنك الاستمتاع بالكتب والأدوات الرقمية المجانية، أو فتح وتفعيل ملفك الطبي مجاناً للبدء في تسجيل ومتابعة مقاساتك.',
    customerIdLabel: 'رقم حساب العميل:',
  },
  cards: {
    activatePatient: {
      badge: 'الباقة المجانية',
      title: 'فتح وتفعيل الملف الطبي',
      desc: 'أكمل بياناتك الشخصية والسريرية لتسجيل ملفك الطبي الرسمي في قاعدة بيانات العيادة والحصول على رقم ملف PAT- الخاص بك ومتابعة مقاساتك مجاناً.',
      cta: 'فتح الملف الطبي الآن',
    },
    freeLibrary: {
      badge: 'محتوى مجاني',
      title: 'مكتبة الكتب والأدوات الرقمية المجانية',
      desc: 'تصفح وحمل جميع كتيبات التغذية، جداول تنظيم الوجبات، وأدوات التسوق الصحي مجاناً عبر منصة المحتوى بدون أي كلمة مرور إضافية.',
      cta: 'دخول مكتبة الكتب المجانية',
    },
    bookConsultation: {
      badge: 'استشارات إكلينيكية',
      title: 'حجز موعد جلسة علاجية',
      desc: 'جاهز لبدء رحلة التغذية العلاجية؟ احجز جلستك مع استشاري التغذية العلاجية المعتمد وسنقوم بإرسال رابط التقييم الإكلينيكي المخصص لك.',
      cta: 'حجز موعد جلسة علاجية',
    },
  },
  profileGuidance: {
    badge: 'الملف الطبي غير مفعل بعد',
    title: 'تفعيل الملف الطبي لمتابعة المقاسات والوزن',
    desc: 'تسجيل الوزن، محيط الخصر، ومؤشرات الكتلة الحيوية متاح فور تفعيل ملفك الطبي. يمكنك فتح ملفك الطبي مجاناً في دقيقة واحدة للحصول على كود PAT- الطبي المعتمد والبدء في تسجيل قياساتك.',
    cta: 'تفعيل الملف الطبي مجاناً',
  },
  store: {
    title: 'متجر نيوتري شيفت والمنتجات الرقمية',
    subtitle: 'كتب التغذية المتخصصة و الملفات والادوات و المنتجات المصصمة من نيوتري شيفت',
    cta: 'تصفح متجر المنتجات الرقمية',
    suggestedGuides: {
      sectionTitle: 'أدلة إكلينيكية مقترحة لرحلتك',
      badge: 'المصدر الرسمي المعتمد',
      title: 'تصفح جميع الأدلة والكتب الرقمية على الموقع الرئيسي',
      desc: 'لضمان تحديث الأسعار والإصدارات والعروض من مصدر واحد موثوق، يتم عرض كافة الأدلة الإكلينيكية والمنتجات الرقمية مباشرة في المتجر الرسمي على موقع نيوتري شيفت.',
      cta: 'زيارة قسم الأدلة والمنتجات على الموقع الرسمي',
    },
  },
  applyPatientDialog: {
    badge: 'فتح ملف طبي معتمد مجاناً',
    title: 'استمارة تفعيل الملف الطبي الإكلينيكي',
    description:
      'سجل بياناتك الشخصية والصحية لفتح ملفك المعتمد في منظومة نيوتري شيفت والبدء في تسجيل ومتابعة مقاساتك.',
    linkedEmailPrefix: 'البريد المرتبط:',
    fullNameLabel: 'الاسم بالكامل',
    fullNamePlaceholder: 'مثال: أحمد محمود علي',
    dobLabel: 'تاريخ الميلاد',
    healthGoalsLabel: 'الهدف الصحي أو الحالات الصحية (اختياري)',
    healthGoalsPlaceholder: 'مثال: مقاومة أنسولين، تكيس مبايض، رغبة في إنقاص الوزن...',
    cancelCta: 'إلغاء',
    submitCta: 'تأكيد وفتح الملف الطبي رسمياً',
    submittingCta: 'جارٍ فتح الملف...',
    missingCustomerIdError: 'رقم حساب العميل مطلوب لإتمام تفعيل الملف الطبي.',
    genericValidationError: 'يرجى التأكد من ملء جميع الحقول المطلوبة بشكل صحيح.',
    genericSubmitError: 'حدث خطأ أثناء فتح الملف الطبي. يُرجى المحاولة مرة أخرى.',
    unexpectedError: 'حدث خطأ غير متوقع. يرجى المحاولة لاحقاً.',
    nameMinError: 'الاسم يجب أن يحتوي على حرفين على الأقل.',
    goalsMaxError: 'الهدف الصحي يجب ألا يتجاوز 500 حرف.',
    successTitle: 'تم فتح وتفعيل ملفك الطبي بنجاح!',
    successDescription:
      'تم تسجيل ملفك في قاعدة بيانات عيادات نيوتري شيفت وتخصيص رقم الملف الطبي التالي لك:',
    successTierNote: 'تم ربطك بالباقة الأساسية المجانية ومتابعة القياسات الحيوية.',
    successCta: 'الدخول للملف الطبي وتطور المقاسات الآن',
    existingClinicFileTitle: 'يوجد لك ملف طبي مسجل بالفعل بالعيادة',
    existingClinicFileDescription:
      'رقم الهاتف هذا مرتبط بملف طبي حالي لدينا (مواعيدك وبياناتك محفوظة). يمكنك تأكيد ملكية الرقم عبر رمز واتساب لربط ملفك الطبي فوراً، أو التواصل مع الاستقبال.',
    existingClinicFileFamilyDescription:
      'رقم الهاتف هذا مشترك بين أكثر من فرد في نفس الحساب العائلي. يرجى التواصل مع استقبال العيادة لربط بريدك بملفك المحدد دون خلط بين أفراد العائلة.',
    existingClinicFileEmailHint: 'شارك هذا البريد مع العيادة لإتمام الربط:',
    otpClaimSendBtn: 'إرسال رمز التحقق عبر واتساب لربط ملفي الآن',
    otpClaimVerifyBtn: 'تأكيد الرمز وربط ملفي الطبي',
    otpClaimSuccessTitle: 'تم ربط ملفك الطبي بنجاح!',
  },
};
