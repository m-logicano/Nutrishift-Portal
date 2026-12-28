/**
 * Localized AR/EN Copy Dictionary for Staff & Portal User Management
 * Location: src/copy/staff-management.ts
 */

export type StaffCopyLocale = 'ar' | 'en';

export interface StaffManagementCopy {
  readonly header: {
    readonly title: string;
    readonly subtitle: string;
    readonly badge: string;
    readonly addStaffBtn: string;
    readonly provisionPatientBtn: string;
  };
  readonly roster: {
    readonly searchPlaceholder: string;
    readonly statusFilterAll: string;
    readonly statusFilterActive: string;
    readonly statusFilterDisabled: string;
    readonly totalStaffLabel: string;
    readonly memberCol: string;
    readonly roleCol: string;
    readonly practitionerCol: string;
    readonly statusCol: string;
    readonly actionsCol: string;
    readonly activeBadge: string;
    readonly disabledBadge: string;
    readonly protectedBadge: string;
    readonly unassignedBadge: string;
    readonly noPractitionerLabel: string;
    readonly overridesBadge: (granted: number, revoked: number) => string;
    readonly impersonateBtn: (roleTitle: string) => string;
    readonly editAccessBtn: string;
    readonly resetPasswordBtn: string;
    readonly disableAccountBtn: string;
    readonly enableAccountBtn: string;
    readonly emptySearch: string;
    readonly loadErrorTitle: string;
    readonly viewProfileTitle: (name: string) => string;
  };
  readonly profile: {
    readonly backToDirectory: string;
    readonly pageTitle: string;
    readonly loadErrorTitle: string;
    readonly accountSectionTitle: string;
    readonly emailLabel: string;
    readonly mobileLabel: string;
    readonly notProvided: string;
    readonly frappeUserLabel: string;
    readonly statusLabel: string;
    readonly clinicalSectionTitle: string;
    readonly practitionerIdLabel: string;
    readonly practitionerNameLabel: string;
    readonly departmentLabel: string;
    readonly practitionerStatusLabel: string;
    readonly noPractitionerDescription: string;
    readonly frappeRolesSectionTitle: string;
    readonly noFrappeRoles: string;
    readonly permissionsSectionTitle: string;
    readonly permissionsSubtitle: (count: number) => string;
    readonly roleLabel: string;
    readonly lastUpdatedLabel: (updatedAt: string, updatedBy?: string) => string;
    readonly grantedTag: string;
    readonly revokedTag: string;
    readonly inheritedTag: string;
    readonly noPermissionsAssigned: string;
    readonly protectedNotice: string;
    readonly statusUpdateErrorFallback: string;
  };
  readonly createStaffDialog: {
    readonly title: string;
    readonly subtitle: string;
    readonly fullNameLabel: string;
    readonly fullNamePlaceholder: string;
    readonly emailLabel: string;
    readonly emailPlaceholder: string;
    readonly phoneLabel: string;
    readonly roleLabel: string;
    readonly passwordLabel: string;
    readonly passwordPlaceholder: string;
    readonly generatePasswordBtn: string;
    readonly showPasswordAria: string;
    readonly hidePasswordAria: string;
    readonly practitionerSectionTitle: string;
    readonly practitionerModeNone: string;
    readonly practitionerModeLinkExisting: string;
    readonly practitionerModeCreateNew: string;
    readonly selectExistingPractitionerLabel: string;
    readonly selectExistingPractitionerPlaceholder: string;
    readonly noUnlinkedPractitioners: string;
    readonly practitionerNameLabel: string;
    readonly practitionerNamePlaceholder: string;
    readonly departmentLabel: string;
    readonly departmentPlaceholder: string;
    readonly submitBtn: string;
    readonly submittingBtn: string;
    readonly cancelBtn: string;
    readonly successTitle: string;
    readonly successSubtitle: string;
    readonly copyCredentialsBtn: string;
    readonly copiedCredentialsBtn: string;
    readonly doneBtn: string;
  };
  readonly provisionPortalDialog: {
    readonly title: string;
    readonly subtitle: string;
    readonly headerQuickButton: string;
    readonly modeExistingPatient: string;
    readonly modeNewCustomer: string;
    readonly authMethodGoogleOnly: string;
    readonly authMethodEmailPassword: string;
    readonly googleOnlyHint: string;
    readonly successEmailLinkedTitle: string;
    readonly successEmailLinkedSubtitle: string;
    readonly conflictMergeCta: string;
    readonly searchPatientLabel: string;
    readonly selectedPatientBanner: (name: string, id: string) => string;
    readonly fullNameLabel: string;
    readonly fullNamePlaceholder: string;
    readonly emailLabel: string;
    readonly emailPlaceholder: string;
    readonly syntheticEmailHint: string;
    readonly familyAccountWarning: string;
    readonly phoneLabel: string;
    readonly countryLabel: string;
    readonly passwordLabel: string;
    readonly passwordPlaceholder: string;
    readonly generatePasswordBtn: string;
    readonly resetIfExistsLabel: string;
    readonly resetIfExistsHint: string;
    readonly submitBtn: string;
    readonly submittingBtn: string;
    readonly cancelBtn: string;
    readonly successCreatedTitle: string;
    readonly successResetTitle: string;
    readonly successSubtitle: string;
    readonly copyCredentialsBtn: string;
    readonly copiedCredentialsBtn: string;
    readonly doneBtn: string;
  };
  readonly editAccessDialog: {
    readonly title: string;
    readonly subtitle: (name: string) => string;
    readonly roleLabel: string;
    readonly rolePlaceholder: string;
    readonly overridesTitle: string;
    readonly overridesHint: string;
    readonly overrideInherit: string;
    readonly overrideGrant: string;
    readonly overrideRevoke: string;
    readonly saveBtn: string;
    readonly savingBtn: string;
    readonly saveErrorFallback: string;
    readonly cancelBtn: string;
  };
  readonly resetPasswordDialog: {
    readonly title: string;
    readonly subtitle: (name: string, email: string) => string;
    readonly passwordLabel: string;
    readonly generatePasswordBtn: string;
    readonly saveBtn: string;
    readonly savingBtn: string;
    readonly cancelBtn: string;
  };
  readonly validation: {
    readonly fullNameRequired: string;
    readonly emailInvalid: string;
    readonly phoneInvalid: string;
    readonly passwordWeak: string;
    readonly roleRequired: string;
    readonly patientRequired: string;
    readonly practitionerRequired: string;
    readonly practitionerNameRequired: string;
  };
  readonly feedback: {
    readonly staffCreated: (name: string) => string;
    readonly roleUpdated: (name: string) => string;
    readonly passwordUpdated: (name: string) => string;
    readonly statusUpdated: (name: string, active: boolean) => string;
    readonly portalAccountProvisioned: (email: string) => string;
    readonly portalPasswordReset: (email: string) => string;
    readonly portalStatusUpdated: (name: string, active: boolean) => string;
    readonly impersonationFailed: string;
  };
  readonly portalUsersDirectory: {
    readonly title: string;
    readonly subtitle: string;
    readonly badge: string;
    readonly searchPlaceholder: string;
    readonly stageAll: string;
    readonly stagePatient: string;
    readonly stageLead: string;
    readonly stageDisabled: string;
    readonly totalLabel: string;
    readonly userCol: string;
    readonly stageCol: string;
    readonly idsCol: string;
    readonly statusCol: string;
    readonly actionsCol: string;
    readonly patientBadge: string;
    readonly leadBadge: string;
    readonly misclassifiedBadge: string;
    readonly viewMedicalProfileBtn: string;
    readonly linkMergeLeadBtn: string;
    readonly emptySearch: string;
    readonly loadErrorTitle: string;
    readonly resetPasswordTitle: string;
  };
}

const AR_COPY: StaffManagementCopy = {
  header: {
    title: 'إدارة طاقم العيادة والمستخدمين',
    subtitle: 'إنشاء حسابات الطاقم، تعيين الأدوار الوظيفية والاستثناءات، وتوفير بيانات دخول المرضى للبوابة',
    badge: 'Live ERPNext Directory',
    addStaffBtn: 'إضافة عضو طاقم',
    provisionPatientBtn: 'إنشاء حساب بوابة لمريض / عميل',
  },
  roster: {
    searchPlaceholder: 'بحث بالاسم أو البريد الإلكتروني أو الممارس...',
    statusFilterAll: 'الكل',
    statusFilterActive: 'نشط',
    statusFilterDisabled: 'معطّل',
    totalStaffLabel: 'إجمالي الحسابات',
    memberCol: 'المستخدم',
    roleCol: 'الدور الوظيفي والاستثناءات',
    practitionerCol: 'الربط الإكلينيكي',
    statusCol: 'الحالة',
    actionsCol: 'إجراءات الإدارة والمحاكاة',
    activeBadge: 'نشط',
    disabledBadge: 'معطّل',
    protectedBadge: 'حساب نظام محمي',
    unassignedBadge: 'غير معيّن بعد',
    noPractitionerLabel: 'غير مرتبط بممارس',
    overridesBadge: (granted, revoked) => {
      const parts: string[] = [];
      if (granted > 0) parts.push(`+${granted} منح`);
      if (revoked > 0) parts.push(`-${revoked} سحب`);
      return parts.join(' / ');
    },
    impersonateBtn: (roleTitle) => `معاينة كـ (${roleTitle.split(' ')[0]})`,
    editAccessBtn: 'الدور والصلاحيات',
    resetPasswordBtn: 'تغيير كلمة المرور',
    disableAccountBtn: 'تعطيل الحساب',
    enableAccountBtn: 'تفعيل الحساب',
    emptySearch: 'لا توجد حسابات مطابقة لنتائج البحث الحالية',
    loadErrorTitle: 'تعذر تحميل دليل المستخدمين من ERPNext',
    viewProfileTitle: (name) => `عرض ملف الموظف: ${name}`,
  },
  profile: {
    backToDirectory: 'العودة إلى قائمة الطاقم',
    pageTitle: 'ملف عضو الطاقم',
    loadErrorTitle: 'تعذر تحميل ملف عضو الطاقم من ERPNext',
    accountSectionTitle: 'بيانات الحساب والتواصل',
    emailLabel: 'البريد الإلكتروني (معرّف الدخول)',
    mobileLabel: 'رقم الجوال',
    notProvided: 'غير مسجل',
    frappeUserLabel: 'معرّف المستخدم في ERPNext',
    statusLabel: 'حالة الحساب',
    clinicalSectionTitle: 'الربط الإكلينيكي (Healthcare Practitioner)',
    practitionerIdLabel: 'معرّف الممارس',
    practitionerNameLabel: 'اسم الممارس',
    departmentLabel: 'القسم الطبي',
    practitionerStatusLabel: 'حالة الممارس',
    noPractitionerDescription: 'هذا الحساب غير مرتبط حالياً بملف ممارس صحي في ERPNext.',
    frappeRolesSectionTitle: 'أدوار ERPNext (Frappe Roles)',
    noFrappeRoles: 'لا توجد أدوار مسجلة في ERPNext',
    permissionsSectionTitle: 'الصلاحيات الفعلية والاستثناءات',
    permissionsSubtitle: (count) => `${count} صلاحية فعالة بالبوابة`,
    roleLabel: 'الدور الوظيفي المعتمد',
    lastUpdatedLabel: (updatedAt, updatedBy) =>
      updatedBy ? `آخر تعديل للصلاحيات: ${updatedAt} بواسطة ${updatedBy}` : `آخر تعديل للصلاحيات: ${updatedAt}`,
    grantedTag: 'منح استثنائي (+)',
    revokedTag: 'مسحوب (-)',
    inheritedTag: 'من الدور',
    noPermissionsAssigned: 'لا توجد صلاحيات مفعّلة لهذا الحساب حالياً.',
    protectedNotice: 'حساب نظام محمي — تعديل الدور أو كلمة المرور أو التعطيل غير متاح من البوابة.',
    statusUpdateErrorFallback: 'فشل في تحديث حالة الحساب',
  },
  createStaffDialog: {
    title: 'إضافة عضو طاقم / مستخدم جديد',
    subtitle: 'إنشاء حساب System User في ERPNext وتعيين دوره الوظيفي وصلاحياته بالبوابة',
    fullNameLabel: 'الاسم الكامل',
    fullNamePlaceholder: 'مثال: د. سارة محمود',
    emailLabel: 'البريد الإلكتروني (معرّف الدخول)',
    emailPlaceholder: 'name@nutri-shift.com',
    phoneLabel: 'رقم الجوال',
    roleLabel: 'الدور الوظيفي بالمنظومة',
    passwordLabel: 'كلمة المرور الأولية',
    passwordPlaceholder: '8 أحرف على الأقل تشمل حروفاً وأرقاماً',
    generatePasswordBtn: 'توليد كلمة مرور قوية',
    showPasswordAria: 'إظهار كلمة المرور',
    hidePasswordAria: 'إخفاء كلمة المرور',
    practitionerSectionTitle: 'ربط ملف ممارس صحي (Healthcare Practitioner)',
    practitionerModeNone: 'بدون ربط بممارس',
    practitionerModeLinkExisting: 'ربط بممارس حالي غير مربوط',
    practitionerModeCreateNew: 'إنشاء ملف ممارس جديد',
    selectExistingPractitionerLabel: 'اختر الممارس الصحي الحالي',
    selectExistingPractitionerPlaceholder: 'اختر ممارساً من ERPNext...',
    noUnlinkedPractitioners: 'لا يوجد ممارسون غير مربوطين حالياً',
    practitionerNameLabel: 'اسم الممارس في ERPNext',
    practitionerNamePlaceholder: 'مثال: Dr. Sara Mahmoud',
    departmentLabel: 'القسم الطبي (اختياري)',
    departmentPlaceholder: 'مثال: التغذية العلاجية',
    submitBtn: 'إنشاء حساب الموظف',
    submittingBtn: 'جاري إنشاء الحساب...',
    cancelBtn: 'إلغاء',
    successTitle: 'تم إنشاء حساب عضو الطاقم بنجاح',
    successSubtitle: 'يمكن للموظف تسجيل الدخول فوراً بالبيانات التالية (احفظها الآن، لن تُعرض كلمة المرور مرة أخرى):',
    copyCredentialsBtn: 'نسخ بيانات الدخول',
    copiedCredentialsBtn: 'تم النسخ',
    doneBtn: 'إغلاق',
  },
  provisionPortalDialog: {
    title: 'توفير حساب دخول للبوابة (مريض / عميل)',
    subtitle: 'إصدار أو تحديث بيانات تسجيل الدخول لبوابة المريض (المتابعات، القياسات، الحجوزات)',
    headerQuickButton: 'حساب البوابة',
    modeExistingPatient: 'مريض مسجل بالعيادة',
    modeNewCustomer: 'عميل بوابة جديد',
    authMethodGoogleOnly: 'ربط Gmail (دخول Google فقط)',
    authMethodEmailPassword: 'بريد + كلمة مرور',
    googleOnlyHint: 'يربط بريد Gmail مباشرة بملف المريض لتسجيل الدخول بحساب Google فوراً دون الحاجة لإنشاء كلمة مرور.',
    successEmailLinkedTitle: 'تم ربط البريد الإلكتروني بملف المريض بنجاح',
    successEmailLinkedSubtitle: 'يمكن للمريض الآن تسجيل الدخول فوراً عبر Google باستخدام البريد التالي:',
    conflictMergeCta: 'فتح أداة دمج الحسابات',
    searchPatientLabel: 'اختر ملف المريض',
    selectedPatientBanner: (name, id) => `المريض المحدد: ${name} (${id})`,
    fullNameLabel: 'الاسم الكامل',
    fullNamePlaceholder: 'الاسم الكامل للعميل',
    emailLabel: 'البريد الإلكتروني للدخول',
    emailPlaceholder: 'patient@example.com',
    syntheticEmailHint: 'هذا المريض مسجل ببريد افتراضي مؤقت — يمكنك استبداله ببريد إلكتروني حقيقي هنا.',
    familyAccountWarning: 'هذا المريض تابع لملف عائلي مشترك؛ سيتم تحديث بريد المريض فقط دون تعديل بريد صاحب الحساب الأساسي.',
    phoneLabel: 'رقم الهاتف',
    countryLabel: 'الدولة',
    passwordLabel: 'كلمة المرور',
    passwordPlaceholder: '8 أحرف على الأقل تشمل حروفاً وأرقاماً',
    generatePasswordBtn: 'توليد كلمة مرور قوية',
    resetIfExistsLabel: 'تحديث كلمة المرور إذا كان الحساب مسجلاً مسبقاً',
    resetIfExistsHint: 'عند التفعيل، سيتم تعيين كلمة المرور الجديدة لحساب البوابة القائم بدلاً من رفض العملية.',
    submitBtn: 'حفظ وتوفير الحساب',
    submittingBtn: 'جاري الحفظ...',
    cancelBtn: 'إلغاء',
    successCreatedTitle: 'تم إنشاء حساب البوابة بنجاح',
    successResetTitle: 'تم تحديث كلمة مرور البوابة بنجاح',
    successSubtitle: 'احفظ بيانات الدخول لمشاركتها مع المريض عند الحاجة:',
    copyCredentialsBtn: 'نسخ بيانات الدخول',
    copiedCredentialsBtn: 'تم النسخ',
    doneBtn: 'إغلاق',
  },
  editAccessDialog: {
    title: 'إدارة الدور والاستثناءات الفردية',
    subtitle: (name) => `تحديد الدور الوظيفي والاستثناءات الدقيقة للصلاحيات لـ ${name}`,
    roleLabel: 'الدور الوظيفي المعتمد',
    rolePlaceholder: 'اختر الدور الوظيفي المعتمد...',
    overridesTitle: 'استثناءات الصلاحيات الفردية',
    overridesHint: 'يتم دمجها مباشرة مع صلاحيات الدور (منح إضافي أو سحب استثنائي)',
    overrideInherit: 'افتراضي الدور',
    overrideGrant: 'منح (+)',
    overrideRevoke: 'سحب (-)',
    saveBtn: 'حفظ وتطبيق التعديلات',
    savingBtn: 'جاري الحفظ...',
    saveErrorFallback: 'فشل في حفظ التعديلات',
    cancelBtn: 'إلغاء',
  },
  resetPasswordDialog: {
    title: 'تغيير كلمة مرور الموظف',
    subtitle: (name, email) => `تعيين كلمة مرور جديدة لـ ${name} (${email})`,
    passwordLabel: 'كلمة المرور الجديدة',
    generatePasswordBtn: 'توليد كلمة مرور قوية',
    saveBtn: 'تحديث كلمة المرور',
    savingBtn: 'جاري التحديث...',
    cancelBtn: 'إلغاء',
  },
  validation: {
    fullNameRequired: 'الاسم الكامل مطلوب (حرفان على الأقل)',
    emailInvalid: 'يرجى إدخال بريد إلكتروني صحيح',
    phoneInvalid: 'رقم الهاتف المدخل غير صحيح لهذه الدولة',
    passwordWeak: 'كلمة المرور يجب أن تكون 8 أحرف على الأقل وتحتوي حروفاً وأرقاماً دون تسلسلات ضعيفة أو اسم المستخدم',
    roleRequired: 'يرجى اختيار الدور الوظيفي',
    patientRequired: 'يرجى اختيار ملف المريض أولاً',
    practitionerRequired: 'يرجى اختيار الممارس الصحي المراد ربطه',
    practitionerNameRequired: 'يرجى إدخال اسم الممارس الصحي',
  },
  feedback: {
    staffCreated: (name) => `تم إنشاء حساب عضو الطاقم [${name}] وتفعيله بنجاح`,
    roleUpdated: (name) => `تم تحديث دور وصلاحيات [${name}] بنجاح`,
    passwordUpdated: (name) => `تم تحديث كلمة مرور [${name}] بنجاح`,
    statusUpdated: (name, active) =>
      active ? `تم إعادة تفعيل حساب [${name}]` : `تم تعطيل حساب [${name}] بنجاح`,
    portalAccountProvisioned: (email) => `تم توفير حساب البوابة للبريد [${email}] بنجاح`,
    portalPasswordReset: (email) => `تم تحديث كلمة مرور حساب البوابة [${email}] بنجاح`,
    portalStatusUpdated: (name, active) =>
      active ? `تم إعادة تفعيل دخول البوابة لـ [${name}]` : `تم تعطيل دخول البوابة لـ [${name}]`,
    impersonationFailed: 'فشل في بدء وضع المحاكاة',
  },
  portalUsersDirectory: {
    title: 'حسابات بوابة العملاء والمرضى (Website Users)',
    subtitle: 'متابعة المسجلين الجدد (Leads) وحسابات المرضى المرتبطة بالملفات الطبية وتوفير بيانات الدخول',
    badge: 'Website Users Directory',
    searchPlaceholder: 'بحث بالاسم، البريد الإلكتروني، رقم الجوال، PAT أو CUST...',
    stageAll: 'الكل',
    stagePatient: 'مرضى بملف طبي',
    stageLead: 'عملاء مسجلون (Leads)',
    stageDisabled: 'معطّل',
    totalLabel: 'إجمالي حسابات البوابة',
    userCol: 'المستخدم',
    stageCol: 'نوع الحساب بالبوابة',
    idsCol: 'معرفات ERPNext',
    statusCol: 'الحالة',
    actionsCol: 'إجراءات الحساب',
    patientBadge: 'مريض بملف طبي',
    leadBadge: 'عميل مسجل بدون ملف طبي',
    misclassifiedBadge: 'يتطلب تصحيح إلى Website User',
    viewMedicalProfileBtn: 'فتح الملف الطبي',
    linkMergeLeadBtn: 'ربط / دمج بمريض',
    emptySearch: 'لا توجد حسابات بوابة مطابقة لنتائج البحث الحالية',
    loadErrorTitle: 'تعذر تحميل دليل حسابات البوابة',
    resetPasswordTitle: 'تحديث كلمة مرور حساب البوابة',
  },
};

const EN_COPY: StaffManagementCopy = {
  header: {
    title: 'Clinic Staff & User Management',
    subtitle: 'Create staff accounts, assign RBAC roles & exceptions, and provision patient portal credentials',
    badge: 'Live ERPNext Directory',
    addStaffBtn: 'Add Staff Member',
    provisionPatientBtn: 'Provision Patient / Customer Login',
  },
  roster: {
    searchPlaceholder: 'Search by name, email, or practitioner...',
    statusFilterAll: 'All',
    statusFilterActive: 'Active',
    statusFilterDisabled: 'Disabled',
    totalStaffLabel: 'Total Accounts',
    memberCol: 'User',
    roleCol: 'Role & Overrides',
    practitionerCol: 'Clinical Link',
    statusCol: 'Status',
    actionsCol: 'Management & Impersonation',
    activeBadge: 'Active',
    disabledBadge: 'Disabled',
    protectedBadge: 'Protected System Account',
    unassignedBadge: 'Unassigned',
    noPractitionerLabel: 'No practitioner link',
    overridesBadge: (granted, revoked) => {
      const parts: string[] = [];
      if (granted > 0) parts.push(`+${granted} granted`);
      if (revoked > 0) parts.push(`-${revoked} revoked`);
      return parts.join(' / ');
    },
    impersonateBtn: (roleTitle) => `View as (${roleTitle.split(' ')[0]})`,
    editAccessBtn: 'Role & Access',
    resetPasswordBtn: 'Reset Password',
    disableAccountBtn: 'Disable',
    enableAccountBtn: 'Enable',
    emptySearch: 'No staff accounts match your current filters',
    loadErrorTitle: 'Failed to load staff directory from ERPNext',
    viewProfileTitle: (name) => `View staff profile: ${name}`,
  },
  profile: {
    backToDirectory: 'Back to Staff Directory',
    pageTitle: 'Staff Member Profile',
    loadErrorTitle: 'Failed to load staff profile from ERPNext',
    accountSectionTitle: 'Account & Contact Details',
    emailLabel: 'Email Address (Login ID)',
    mobileLabel: 'Mobile Number',
    notProvided: 'Not provided',
    frappeUserLabel: 'ERPNext User ID',
    statusLabel: 'Account Status',
    clinicalSectionTitle: 'Clinical Linkage (Healthcare Practitioner)',
    practitionerIdLabel: 'Practitioner ID',
    practitionerNameLabel: 'Practitioner Name',
    departmentLabel: 'Medical Department',
    practitionerStatusLabel: 'Practitioner Status',
    noPractitionerDescription: 'This account is not currently linked to an ERPNext Healthcare Practitioner.',
    frappeRolesSectionTitle: 'ERPNext Desk Roles (Frappe)',
    noFrappeRoles: 'No Frappe roles assigned',
    permissionsSectionTitle: 'Effective Permissions & Overrides',
    permissionsSubtitle: (count) => `${count} active portal permissions`,
    roleLabel: 'Assigned Role',
    lastUpdatedLabel: (updatedAt, updatedBy) =>
      updatedBy ? `Last access update: ${updatedAt} by ${updatedBy}` : `Last access update: ${updatedAt}`,
    grantedTag: 'Granted (+)',
    revokedTag: 'Revoked (-)',
    inheritedTag: 'Role Default',
    noPermissionsAssigned: 'No active permissions are currently assigned to this account.',
    protectedNotice: 'Protected system account — role edits, password resets, and deactivation are disabled.',
    statusUpdateErrorFallback: 'Failed to update account status',
  },
  createStaffDialog: {
    title: 'Add New Staff User',
    subtitle: 'Create an ERPNext System User and assign their Portal RBAC role and optional practitioner profile',
    fullNameLabel: 'Full Name',
    fullNamePlaceholder: 'e.g. Dr. Sara Mahmoud',
    emailLabel: 'Email Address (Login ID)',
    emailPlaceholder: 'name@nutri-shift.com',
    phoneLabel: 'Mobile Number',
    roleLabel: 'Portal RBAC Role',
    passwordLabel: 'Initial Password',
    passwordPlaceholder: 'Min 8 chars with letters & digits',
    generatePasswordBtn: 'Generate Strong Password',
    showPasswordAria: 'Show password',
    hidePasswordAria: 'Hide password',
    practitionerSectionTitle: 'Healthcare Practitioner Linkage',
    practitionerModeNone: 'No practitioner link',
    practitionerModeLinkExisting: 'Link existing unlinked practitioner',
    practitionerModeCreateNew: 'Create new Healthcare Practitioner',
    selectExistingPractitionerLabel: 'Select Existing Practitioner',
    selectExistingPractitionerPlaceholder: 'Choose an unlinked practitioner...',
    noUnlinkedPractitioners: 'No unlinked practitioners available',
    practitionerNameLabel: 'ERPNext Practitioner Name',
    practitionerNamePlaceholder: 'e.g. Dr. Sara Mahmoud',
    departmentLabel: 'Medical Department (Optional)',
    departmentPlaceholder: 'e.g. Clinical Nutrition',
    submitBtn: 'Create Staff Account',
    submittingBtn: 'Creating account...',
    cancelBtn: 'Cancel',
    successTitle: 'Staff Account Created Successfully',
    successSubtitle: 'Share these credentials securely now (the password will not be shown again):',
    copyCredentialsBtn: 'Copy Credentials',
    copiedCredentialsBtn: 'Copied',
    doneBtn: 'Close',
  },
  provisionPortalDialog: {
    title: 'Provision Patient / Customer Portal Login',
    subtitle: 'Create or update portal login credentials for patients to access follow-ups, measurements, and bookings',
    headerQuickButton: 'Portal Login',
    modeExistingPatient: 'Existing Clinic Patient',
    modeNewCustomer: 'New Portal Customer',
    authMethodGoogleOnly: 'Link Gmail (Google Login Only)',
    authMethodEmailPassword: 'Email + Password',
    googleOnlyHint: 'Links the patient\'s Gmail directly for instant Google Sign-In without requiring a password.',
    successEmailLinkedTitle: 'Google Email Linked Successfully',
    successEmailLinkedSubtitle: 'The patient can now sign in directly with Google using this email:',
    conflictMergeCta: 'Open Account Merge Tool',
    searchPatientLabel: 'Select Patient File',
    selectedPatientBanner: (name, id) => `Selected Patient: ${name} (${id})`,
    fullNameLabel: 'Full Name',
    fullNamePlaceholder: 'Customer full name',
    emailLabel: 'Login Email',
    emailPlaceholder: 'patient@example.com',
    syntheticEmailHint: 'This patient currently uses a temporary synthetic email — you may replace it with a real email.',
    familyAccountWarning: 'This patient is a dependent on a shared family Customer; only Patient.email will be updated.',
    phoneLabel: 'Mobile Number',
    countryLabel: 'Country',
    passwordLabel: 'Password',
    passwordPlaceholder: 'Min 8 chars with letters & digits',
    generatePasswordBtn: 'Generate Strong Password',
    resetIfExistsLabel: 'Reset password if portal account already exists',
    resetIfExistsHint: 'Updates the existing customer portal password instead of rejecting as duplicate.',
    submitBtn: 'Provision Portal Account',
    submittingBtn: 'Provisioning...',
    cancelBtn: 'Cancel',
    successCreatedTitle: 'Portal Account Created Successfully',
    successResetTitle: 'Portal Password Updated Successfully',
    successSubtitle: 'Copy these credentials to share with the patient:',
    copyCredentialsBtn: 'Copy Credentials',
    copiedCredentialsBtn: 'Copied',
    doneBtn: 'Close',
  },
  editAccessDialog: {
    title: 'Manage Role & Custom Overrides',
    subtitle: (name) => `Assign primary role and permission exceptions for ${name}`,
    roleLabel: 'Assigned Role',
    rolePlaceholder: 'Select staff role...',
    overridesTitle: 'Per-User Permission Overrides',
    overridesHint: 'Merged directly on top of the selected role policy',
    overrideInherit: 'Role Default',
    overrideGrant: 'Grant (+)',
    overrideRevoke: 'Revoke (-)',
    saveBtn: 'Save & Apply Changes',
    savingBtn: 'Saving...',
    saveErrorFallback: 'Failed to save access changes',
    cancelBtn: 'Cancel',
  },
  resetPasswordDialog: {
    title: 'Reset Staff Password',
    subtitle: (name, email) => `Set a new password for ${name} (${email})`,
    passwordLabel: 'New Password',
    generatePasswordBtn: 'Generate Strong Password',
    saveBtn: 'Update Password',
    savingBtn: 'Updating...',
    cancelBtn: 'Cancel',
  },
  validation: {
    fullNameRequired: 'Full name is required (at least 2 characters)',
    emailInvalid: 'Please enter a valid email address',
    phoneInvalid: 'Phone number is invalid for the selected country',
    passwordWeak: 'Password must be at least 8 characters with letters and digits, avoiding weak sequences or personal names',
    roleRequired: 'Please select a role',
    patientRequired: 'Please select a patient first',
    practitionerRequired: 'Please select a practitioner to link',
    practitionerNameRequired: 'Please enter a practitioner name',
  },
  feedback: {
    staffCreated: (name) => `Staff account for [${name}] created and activated`,
    roleUpdated: (name) => `Role and permissions updated for [${name}]`,
    passwordUpdated: (name) => `Password updated for [${name}]`,
    statusUpdated: (name, active) =>
      active ? `Account [${name}] has been re-enabled` : `Account [${name}] has been disabled`,
    portalAccountProvisioned: (email) => `Portal login provisioned for [${email}]`,
    portalPasswordReset: (email) => `Portal password updated for [${email}]`,
    portalStatusUpdated: (name, active) =>
      active ? `Portal access re-enabled for [${name}]` : `Portal access disabled for [${name}]`,
    impersonationFailed: 'Failed to start impersonation mode',
  },
  portalUsersDirectory: {
    title: 'Portal Customer & Patient Logins (Website Users)',
    subtitle: 'Manage registered customer leads (without medical files) and clinic patients with portal access',
    badge: 'Website Users Directory',
    searchPlaceholder: 'Search by name, email, mobile, PAT or CUST ID...',
    stageAll: 'All',
    stagePatient: 'Patients with Chart',
    stageLead: 'Registered Leads',
    stageDisabled: 'Disabled',
    totalLabel: 'Total Portal Users',
    userCol: 'User',
    stageCol: 'Portal Account Stage',
    idsCol: 'ERPNext Records',
    statusCol: 'Status',
    actionsCol: 'Account Actions',
    patientBadge: 'Patient (Medical File)',
    leadBadge: 'Registered Lead (No Medical Profile)',
    misclassifiedBadge: 'Needs Website User Fix',
    viewMedicalProfileBtn: 'Open Medical Profile',
    linkMergeLeadBtn: 'Link / Merge to Patient',
    emptySearch: 'No portal accounts match your current filters',
    loadErrorTitle: 'Failed to load portal users directory',
    resetPasswordTitle: 'Reset Portal Account Password',
  },
};

export function getStaffManagementCopy(locale: StaffCopyLocale | string): StaffManagementCopy {
  return locale === 'en' ? EN_COPY : AR_COPY;
}
