export interface PortalProfileCopy {
  accountCard: {
    badgeCustomer: string;
    badgePatient: string;
    title: string;
    subtitleCustomer: string;
    subtitlePatient: string;
    editProfileCta: string;
    changePasswordCta: string;
    demoModeNotice: string;
    notProvided: string;
    fields: {
      fullName: string;
      email: string;
      customerId: string;
      patientId: string;
      mobile: string;
      country: string;
      governorate: string;
      city: string;
      addressLine1: string;
      dob: string;
      sex: string;
      bloodGroup: string;
      maritalStatus: string;
      occupation: string;
      status: string;
    };
    sexValues: {
      Female: string;
      Male: string;
    };
    maritalStatusValues: {
      Single: string;
      Married: string;
      Divorced: string;
      Widowed: string;
    };
  };
  editModal: {
    badge: string;
    title: string;
    descriptionCustomer: string;
    descriptionPatient: string;
    emailReadonlyLabel: string;
    emailImmutableHint: string;
    fullNameLabel: string;
    fullNamePlaceholder: string;
    addressLine1Label: string;
    addressLine1Placeholder: string;
    dobLabel: string;
    bloodGroupLabel: string;
    bloodGroupPlaceholder: string;
    maritalStatusLabel: string;
    maritalStatusPlaceholder: string;
    occupationLabel: string;
    occupationPlaceholder: string;
    clinicalDemographicsHeading: string;
    residencyHeading: string;
    cancelCta: string;
    submitCta: string;
    submittingCta: string;
    successToast: string;
    validation: {
      nameMin: string;
      nameMax: string;
      invalidBloodGroup: string;
      invalidMaritalStatus: string;
      occupationMax: string;
      addressLineMax: string;
      unauthorized: string;
      rateLimited: (minutes: number) => string;
      genericSaveError: string;
      partialSyncError: string;
      unexpectedError: string;
    };
  };
  passwordModal: {
    badge: string;
    title: string;
    description: string;
    oauthNotice: string;
    currentPasswordLabel: string;
    currentPasswordPlaceholder: string;
    newPasswordLabel: string;
    newPasswordPlaceholder: string;
    confirmPasswordLabel: string;
    confirmPasswordPlaceholder: string;
    showPasswordAria: string;
    hidePasswordAria: string;
    cancelCta: string;
    submitCta: string;
    submittingCta: string;
    successMessage: string;
    validation: {
      currentRequired: string;
      newMinLength: (min: number) => string;
      newWeak: string;
      newSameAsCurrent: string;
      confirmMismatch: string;
      unauthorized: string;
      invalidCurrentPassword: string;
      rateLimited: (minutes: number) => string;
      genericError: string;
      unexpectedError: string;
    };
  };
}

export const PORTAL_PROFILE_COPY_AR: PortalProfileCopy = {
  accountCard: {
    badgeCustomer: 'حساب عميل مسجل',
    badgePatient: 'ملف طبي نشط',
    title: 'البيانات الشخصية وبيانات التواصل',
    subtitleCustomer: 'يمكنك مراجعة وتحديث اسمك، رقم هاتفك، عنوان إقامتك، وكلمة المرور في أي وقت.',
    subtitlePatient: 'بياناتك التعريفية والتواصلية المرتبطة بملفك الطبي وحجوزات العيادة.',
    editProfileCta: 'تعديل البيانات',
    changePasswordCta: 'تغيير كلمة المرور',
    demoModeNotice: 'أنت تتصفح وضع العرض التجريبي؛ سجّل الدخول بحسابك لتعديل البيانات.',
    notProvided: 'غير مسجل',
    fields: {
      fullName: 'الاسم بالكامل',
      email: 'البريد الإلكتروني (معرّف الدخول)',
      customerId: 'رقم حساب العميل',
      patientId: 'رقم الملف الطبي',
      mobile: 'رقم الهاتف (واتساب)',
      country: 'الدولة',
      governorate: 'المحافظة / المنطقة',
      city: 'المدينة / الحي',
      addressLine1: 'العنوان التفصيلي',
      dob: 'تاريخ الميلاد',
      sex: 'النوع',
      bloodGroup: 'فصيلة الدم',
      maritalStatus: 'الحالة الاجتماعية',
      occupation: 'المهنة / العمل',
      status: 'حالة الملف',
    },
    sexValues: {
      Female: 'أنثى',
      Male: 'ذكر',
    },
    maritalStatusValues: {
      Single: 'أعزب / عزباء',
      Married: 'متزوج / متزوجة',
      Divorced: 'مطلق / مطلقة',
      Widowed: 'أرمل / أرملة',
    },
  },
  editModal: {
    badge: 'إدارة الحساب الشخصي',
    title: 'تحديث البيانات الشخصية والتواصل',
    descriptionCustomer: 'حدّث اسمك ورقم الواتساب وعنوان إقامتك لتصلك تنبيهات الحجوزات والخدمات بدقة.',
    descriptionPatient: 'حدّث بيانات التواصل والإقامة والمعلومات الديموغرافية المرتبطة بملفك الطبي.',
    emailReadonlyLabel: 'البريد الإلكتروني للحساب (للقراءة فقط)',
    emailImmutableHint: 'لتغيير بريد الدخول الرئيسي، يرجى التواصل مع دعم العيادة.',
    fullNameLabel: 'الاسم بالكامل',
    fullNamePlaceholder: 'أدخل اسمك الثلاثي أو الكامل',
    addressLine1Label: 'العنوان التفصيلي (اختياري)',
    addressLine1Placeholder: 'الشارع، رقم المبنى، أو علامة مميزة...',
    dobLabel: 'تاريخ الميلاد',
    bloodGroupLabel: 'فصيلة الدم (اختياري)',
    bloodGroupPlaceholder: 'اختر فصيلة الدم...',
    maritalStatusLabel: 'الحالة الاجتماعية (اختياري)',
    maritalStatusPlaceholder: 'اختر الحالة الاجتماعية...',
    occupationLabel: 'المهنة (اختياري)',
    occupationPlaceholder: 'مثال: مهندس، طبيب، موظف...',
    clinicalDemographicsHeading: 'البيانات الديموغرافية للملف الطبي',
    residencyHeading: 'بيانات التواصل والإقامة',
    cancelCta: 'إلغاء',
    submitCta: 'حفظ التغييرات',
    submittingCta: 'جارٍ حفظ التغييرات...',
    successToast: 'تم تحديث بيانات ملفك الشخصي بنجاح.',
    validation: {
      nameMin: 'الاسم يجب أن يحتوي على حرفين على الأقل.',
      nameMax: 'الاسم يجب ألا يتجاوز 120 حرفاً.',
      invalidBloodGroup: 'يرجى اختيار فصيلة دم صحيحة.',
      invalidMaritalStatus: 'يرجى اختيار حالة اجتماعية صحيحة.',
      occupationMax: 'المهنة يجب ألا تتجاوز 120 حرفاً.',
      addressLineMax: 'العنوان التفصيلي يجب ألا يتجاوز 200 حرف.',
      unauthorized: 'يرجى تسجيل الدخول أولاً لتعديل بيانات ملفك.',
      rateLimited: (minutes: number) =>
        `تم تجاوز الحد المسموح لتحديث البيانات. يرجى المحاولة بعد ${minutes} دقيقة.`,
      genericSaveError: 'تعذر حفظ تحديثات الملف الشخصي في قاعدة البيانات.',
      partialSyncError: 'فشلت مزامنة بعض السجلات المرتبطة أثناء التحديث.',
      unexpectedError: 'حدث خطأ غير متوقع أثناء تحديث البيانات. يرجى المحاولة لاحقاً.',
    },
  },
  passwordModal: {
    badge: 'أمان الحساب',
    title: 'تغيير كلمة المرور',
    description: 'أدخل كلمة المرور الحالية ثم اختر كلمة مرور جديدة قوية لحماية حسابك الطبي.',
    oauthNotice: 'إذا كنت قد سجلت الدخول بحساب Google ولم تقم بتعيين كلمة مرور من قبل، يمكنك استخدام خيار «نسيت كلمة المرور» من شاشة الدخول.',
    currentPasswordLabel: 'كلمة المرور الحالية',
    currentPasswordPlaceholder: 'أدخل كلمة المرور الحالية',
    newPasswordLabel: 'كلمة المرور الجديدة',
    newPasswordPlaceholder: '8 أحرف على الأقل تشمل حروفاً وأرقاماً',
    confirmPasswordLabel: 'تأكيد كلمة المرور الجديدة',
    confirmPasswordPlaceholder: 'أعد إدخال كلمة المرور الجديدة',
    showPasswordAria: 'إظهار كلمة المرور',
    hidePasswordAria: 'إخفاء كلمة المرور',
    cancelCta: 'إلغاء',
    submitCta: 'تحديث كلمة المرور',
    submittingCta: 'جارٍ التحقق والتحديث...',
    successMessage: 'تم تغيير كلمة المرور بنجاح. يمكنك استخدامها في تسجيل الدخول القادم.',
    validation: {
      currentRequired: 'يرجى إدخال كلمة المرور الحالية.',
      newMinLength: (min: number) => `كلمة المرور الجديدة يجب ألا تقل عن ${min} أحرف.`,
      newWeak: 'كلمة المرور ضعيفة أو تحتوي على تسلسل سهل التخمين أو اسمك/بريدك.',
      newSameAsCurrent: 'كلمة المرور الجديدة يجب أن تختلف عن كلمة المرور الحالية.',
      confirmMismatch: 'تأكيد كلمة المرور غير مطابق لكلمة المرور الجديدة.',
      unauthorized: 'يرجى تسجيل الدخول أولاً لتغيير كلمة المرور.',
      invalidCurrentPassword: 'كلمة المرور الحالية غير صحيحة.',
      rateLimited: (minutes: number) =>
        `تم تجاوز الحد المسموح لمحاولات تغيير كلمة المرور. يرجى المحاولة بعد ${minutes} دقيقة.`,
      genericError: 'تعذر تحديث كلمة المرور حالياً. يرجى المحاولة مرة أخرى.',
      unexpectedError: 'حدث خطأ غير متوقع أثناء تغيير كلمة المرور.',
    },
  },
};
