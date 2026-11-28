/**
 * Arabic Localization for Storage and Document Management
 * (Engineering Principles §2: Centralized Copy)
 */

export const STORAGE_COPY = {
  ar: {
    // Form and page headers
    pageTitle: 'خزينة الخطط والمستندات المركزية',
    pageSubtitle: 'إدارة وتدقيق الخطط الغذائية والفحوصات الإكلينيكية المرفوعة مع حفظ مشفر ومزامنة فورية.',
    cardUploadTitle: 'إيداع / إرفاق خطة أو فحص للمريض',
    cardUploadSubtitle: 'يتم حفظ الملف بشكل آمن ومحمي في خزينة المريض مع إمكانية الاعتماد والإشعار الفوري.',
    vaultTableTitle: 'المستندات المحفوظة بالخزينة',
    vaultTableSubtitle: 'جميع الملفات مشفرة ومحمية ببروتوكولات الخصوصية الإكلينيكية.',

    // Dropzone labels
    dropzoneTitle: 'اسحب وأفلت الملف هنا، أو انقر للاختيار',
    dropzoneSubtitle: 'الصيغ المسموحة: PDF, JPEG, PNG, WebP (بحد أقصى 25 ميجابايت)',
    dropzoneActive: 'أفلت الملف للبدء في الرفع الآمن...',
    selectedFile: 'الملف المختار',
    uploadingFile: 'جاري التحقق وتأمين الملف...',
    uploadSuccess: 'تم رفع وتأمين المستند بنجاح!',
    uploadButton: 'إيداع المستند بالخزينة',
    uploadingButton: 'جاري الرفع والتأمين...',

    // Form fields
    patientLabel: 'المريض (اسم أو كود PAT) *',
    patientPlaceholder: 'ابحث عن المريض...',
    categoryLabel: 'تصنيف المستند *',
    statusLabel: 'حالة الاعتماد والإشعار *',
    statusInstantApproved: 'اعتماد فوري',
    statusInstantApprovedDesc: 'يتاح للمريض فوراً على بوابته مع إرسال إشعار ترحيبي.',
    statusPendingReview: 'بانتظار مراجعة الأخصائي',
    statusPendingReviewDesc: 'يُحفظ كمسودة بالخزينة لحين الاعتماد والمطابقة من الفريق الطبي.',
    notesLabel: 'ملاحظات إكلينيكية (اختياري)',
    notesPlaceholder: 'أي ملاحظات خاصة بالفحص أو الخطة...',

    // Table columns & actions
    colFileName: 'اسم الملف',
    colPatientId: 'معرف المريض',
    colCategory: 'التصنيف',
    colStatus: 'الحالة',
    colDate: 'تاريخ الإيداع',
    colActions: 'الإجراء',
    actionPreview: 'معاينة',
    actionDownload: 'تحميل',
    actionApprove: 'اعتماد',
    actionReject: 'رفض',
    actionApproveTitle: 'اعتماد المستند وإشعار المريض',
    actionRejectTitle: 'رفض المستند',
    approvedBadgeLabel: '✓ تم الاعتماد',
    rejectedBadgeLabel: '✗ تم الرفض',
    emptyVault: 'لا توجد مستندات مسجلة في الخزينة حتى الآن',
    vaultEmptyHint: 'يمكنك استخدام النموذج أعلاه لإرفاق أول خطة علاجية أو فحص مخبري وربطه بملف المريض فوراً.',
    emptyPatientFiles: 'لم يتم إرفاق أي مستندات أو فحوصات بعد.',

    // Categories
    categories: {
      'Diet Plan': 'خطة غذائية',
      'Lab Test / InBody': 'تحاليل ومقاييس إنبودي',
      'Radiology & Scans': 'أشعات وفحوصات',
      Prescription: 'روشتة / تقرير طبي',
      'General Document': 'مستند عام',
    },

    // Statuses
    statuses: {
      approved: 'معتمد ونشط',
      pending_review: 'قيد التدقيق',
      rejected: 'مرفوض',
      archived: 'مؤرشف',
    },

    // Patient Portal Self-Service
    patientUploadTitle: 'رفع فحص مخبري أو تقرير طبي',
    patientUploadSubtitle: 'يمكنك إرفاق نتائج تحاليلك أو قياسات إنبودي ليطلع عليها طبيبك وأخصائي التغذية.',
    patientUploadButton: 'إرسال الفحص للتدقيق الطبي',

    // Notifications
    notifications: {
      defaultPatientName: 'عزيزي العميل',
    },

    // Errors
    errors: {
      emptyFile: 'ملف فارغ أو غير صالح.',
      noFileSelected: 'يرجى اختيار ملف صالح للرفع.',
      fileTooLarge: 'حجم الملف يتجاوز الحد المسموح به (25 ميجابايت).',
      fileTooLargeWithLimit: (limitMb: number) =>
        `حجم الملف يتجاوز الحد المسموح به (${limitMb} ميجابايت).`,
      invalidMimeType: 'نوع الملف غير مدعوم. الصيغ المسموحة هي: PDF, JPEG, PNG, WebP.',
      corruptedFile: 'الملف تالف أو لا يتطابق محتواه مع امتداده المختار.',
      unauthorized: 'غير مصرح لك بتنفيذ هذه العملية. يرجى تسجيل الدخول أولاً.',
      forbidden: 'ليس لديك الصلاحية للوصول إلى هذا المستند أو تعديله.',
      downloadDisabled: 'التحميل معطل من قبل إدارة العيادة. المستند للعرض فقط.',
      fileNotFound: 'المستند المطلوب غير موجود في الخزينة.',
      uploadFailed: 'فشل رفع وتأمين المستند. يرجى إعادة المحاولة.',
      patientRequired: 'يرجى تحديد المريض المراد إرفاق المستند له.',
      invalidCategory: 'تصنيف المستند غير صالح.',
      invalidStatus: 'حالة المستند غير صالحة.',
      statusUpdateFailed: 'فشل تحديث حالة المستند.',
      upstreamStorageError: 'تعذر الاتصال بخدمة تخزين الملفات. يرجى إعادة المحاولة.',
      invalidRemoteUrl: 'رابط الملف غير صالح أو غير مسموح به.',
    },
    accessReasons: {
      unauthenticated: 'Unauthenticated',
      forbidden: 'Not authorized for this document',
      downloadDisabled: 'Download is disabled by clinic administration. Document is view-only.',
      fileNotFound: 'File not found',
    },
  },
} as const;
