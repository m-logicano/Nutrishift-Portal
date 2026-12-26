import type { AdminUiLocale } from '@/config/locale';

/**
 * Bilingual Localization (AR / EN) for Storage and Document Management
 * (Engineering Principles §2: Centralized Copy)
 */

const STORAGE_COPY_AR = {
  // Form and page headers
  pageTitle: 'خزينة الخطط والمستندات المركزية',
  pageSubtitle: 'إدارة وتدقيق الخطط الغذائية والفحوصات الإكلينيكية المرفوعة مع حفظ مشفر ومزامنة فورية.',
  cardUploadTitle: 'إيداع / إرفاق خطة أو فحص للمريض',
  cardUploadSubtitle: 'يتم حفظ الملف بشكل آمن ومحمي في خزينة المريض مع إمكانية الاعتماد والإشعار الفوري.',
  vaultTableTitle: 'المستندات المحفوظة بالخزينة',
  vaultTableSubtitle: 'جميع الملفات مشفرة ومحمية ببروتوكولات الخصوصية الإكلينيكية.',

  // Dropzone labels
  dropzoneTitle: 'اسحب وأفلت الملف هنا، أو انقر للاختيار',
  dropzoneTitleMultiple: 'اسحب وأفلت ملفاً أو أكثر هنا، أو انقر للاختيار',
  dropzoneSubtitle: 'الصيغ المسموحة: PDF (25 ميجا)، صور JPEG/PNG/WebP (15 ميجا)',
  dropzoneImagesSubtitle: 'الصيغ المسموحة: صور JPEG/PNG/WebP فقط (بحد أقصى 15 ميجا)',
  dropzoneActive: 'أفلت الملف للبدء في الرفع الآمن...',
  selectedFile: 'الملف المختار',
  clearSelection: 'إلغاء الاختيار',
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
  colSource: 'المصدر',
  colUploadedBy: 'رافع الملف',
  colStatus: 'الحالة',
  colDate: 'تاريخ الإيداع',
  colActions: 'الإجراء',
  actionPreview: 'معاينة',
  actionOpenFile: 'فتح الملف',
  actionDownload: 'تحميل',
  actionApprove: 'اعتماد',
  actionReject: 'رفض',
  actionApproveTitle: 'اعتماد المستند وإشعار المريض',
  actionRejectTitle: 'رفض المستند',
  approvedBadgeLabel: '✓ تم الاعتماد',
  rejectedBadgeLabel: '✗ تم الرفض',
  previewSubtitle: 'معاينة مشفرة ومحمية من الخزينة الإكلينيكية',
  zoomOut: 'تصغير',
  zoomIn: 'تكبير',
  resetZoom: 'إعادة ضبط',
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
    'Follow-up Personal Photos': 'صور شخصية للمتابعة',
  },
  categoryDescriptions: {
    'Diet Plan': 'الخطط الغذائية المعتمدة من فريق التغذية الإكلينيكية.',
    'Lab Test / InBody': 'نتائج التحاليل المخبرية وتقارير قياس مكونات الجسم (InBody) بصيغة PDF أو صورة.',
    'Radiology & Scans': 'تقارير وصور الأشعة السينية والمقطعية والرنين والموجات فوق الصوتية (PDF أو صورة).',
    Prescription: 'الروشتات الطبية والتقارير الصادرة عن الأطباء المعالجين (PDF أو صورة).',
    'General Document': 'أي مستند طبي أو إداري داعم آخر (PDF أو صورة).',
    'Follow-up Personal Photos': 'صور المتابعة الشخصية السرية بصيغ الصور فقط (JPEG, PNG, WebP).',
  },
  allCategories: 'الكل',
  allSources: 'كل المصادر',
  sources: {
    clinic: 'من العيادة',
    patient: 'مرفوع من المريض',
  },
  portalClinicCard: {
    title: 'ملفات وتوصيات العيادة',
    subtitle: 'الخطط الغذائية والتقارير المعتمدة والصادرة من فريقك الطبي.',
    emptyGeneral: 'لا توجد ملفات صادرة من العيادة في هذا التصنيف حالياً.',
  },
  portalPatientUploadsCard: {
    title: 'ملفاتي وفحوصاتي المرفوعة',
    subtitle: 'ارفع تحاليلك وأشعاتك وروشتاتك السابقة ليراجعها طبيبك وأخصائي التغذية.',
    emptyNotice: 'لم تقم برفع أي ملفات في هذا التصنيف بعد.',
    uploadCta: '+ رفع فحص أو مستند',
  },
  uncategorizedCategory: 'غير مصنف',
  emptyCategoryNotice: 'لا توجد ملفات مرفوعة في هذا التصنيف بعد.',
  fileTitleLabel: 'عنوان الملف (اختياري)',
  fileTitlePlaceholder: 'مثال: تحليل صورة دم كاملة',
  fileTitleHint: 'يمكنك تعديل الاسم ليسهل على الفريق الطبي تمييزه، مع الحفاظ على امتداد الملف.',
  validation: {
    titleTooLong: (max: number) => `عنوان الملف يجب ألا يتجاوز ${max} حرفاً.`,
    notesTooLong: (max: number) => `الملاحظات يجب ألا تتجاوز ${max} حرفاً.`,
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
  patientUploadPhotoTitle: 'رفع صورة شخصية للمتابعة',
  patientUploadPhotoSubtitle: 'يمكنك إرفاق صور المتابعة الدورية ليراجعها فريق التغذية الإكلينيكية بسرية تامة.',
  patientUploadFileLabel: 'الملف المختار *',
  patientUploadImageLabel: 'ملف الصورة (JPEG / PNG / WebP) *',
  patientUploadSuccess: 'تم إرسال الملف بنجاح وسيتم تدقيقه من قبل الفريق الطبي.',
  patientCancelButton: 'إلغاء',
  patientUploadButton: 'إرسال للتدقيق الطبي',

  // Notifications
  notifications: {
    defaultPatientName: 'عزيزي العميل',
  },

  // Direct camera capture & upload mode switcher
  camera: {
    modeSwitcherLabel: 'طريقة إضافة الصورة',
    modeUpload: 'رفع من الجهاز',
    modeCamera: 'التقاط بالكاميرا',
    startingCamera: 'جاري تشغيل الكاميرا...',
    captureButton: 'التقاط الصورة',
    switchCameraButton: 'تبديل الكاميرا',
    retakeButton: 'إعادة الالتقاط',
    usePhotoButton: 'اعتماد الصورة',
    nativeCameraFallback: 'فتح كاميرا الجهاز',
    previewAlt: 'معاينة الصورة الملتقطة',
    selectedPreviewAlt: 'معاينة الصورة المختارة',
    batchFullHint: (max: number) =>
      `وصلت إلى الحد الأقصى للدفعة (${max} ملفات). احذف ملفاً أو ارفع القائمة الحالية لإضافة المزيد.`,
    errors: {
      permissionDenied:
        'تم رفض إذن الكاميرا. اسمح بالوصول من إعدادات المتصفح أو استخدم كاميرا الجهاز / رفع الملف.',
      cameraNotFound: 'لم يتم العثور على كاميرا متصلة بهذا الجهاز.',
      cameraInUse: 'الكاميرا مستخدمة حالياً بواسطة تطبيق آخر. أغلق التطبيق ثم أعد المحاولة.',
      unsupportedContext:
        'الكاميرا المباشرة غير مدعومة في هذا المتصفح أو الرابط. يمكنك فتح كاميرا الجهاز أو رفع صورة.',
      captureFailed: 'تعذر التقاط الصورة. يرجى المحاولة مرة أخرى.',
    },
  },

  // Errors
  errors: {
    emptyFile: 'ملف فارغ أو غير صالح.',
    noFileSelected: 'يرجى اختيار ملف صالح للرفع.',
    fileTooLarge: 'حجم الملف يتجاوز الحد المسموح به (25 ميجابايت).',
    fileTooLargeWithLimit: (limitMb: number) =>
      `حجم الملف يتجاوز الحد المسموح به (${limitMb} ميجابايت).`,
    invalidMimeType: 'نوع الملف غير مدعوم. الصيغ المسموحة هي: PDF, JPEG, PNG, WebP.',
    imageOnlyCategory: 'تصنيف صور المتابعة الشخصية يقبل ملفات الصور فقط (JPEG, PNG, WebP).',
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
    categoryUpdateFailed: 'فشل تحديث تصنيف المستند.',
    upstreamStorageError: 'تعذر الاتصال بخدمة تخزين الملفات. يرجى إعادة المحاولة.',
    uploadTimeout:
      'انتهت مهلة رفع المستند إلى خادم التخزين. قد يكون الملف قد تم حفظه بالفعل — يرجى تحديث الصفحة قبل إعادة المحاولة.',
    invalidRemoteUrl: 'رابط الملف غير صالح أو غير مسموح به.',
  },
  accessReasons: {
    unauthenticated: 'Unauthenticated',
    forbidden: 'Not authorized for this document',
    downloadDisabled: 'Download is disabled by clinic administration. Document is view-only.',
    fileNotFound: 'File not found',
  },
};

export type StorageCopyLocale = typeof STORAGE_COPY_AR;

const STORAGE_COPY_EN: StorageCopyLocale = {
  // Form and page headers
  pageTitle: 'Central Clinical Plans & Documents Vault',
  pageSubtitle: 'Manage and review clinical diet plans and uploaded lab investigations with private encrypted storage.',
  cardUploadTitle: 'Upload / Attach Plan or Document for Patient',
  cardUploadSubtitle: 'Files are stored securely in the patient private vault with instant review and notification.',
  vaultTableTitle: 'Stored Vault Documents',
  vaultTableSubtitle: 'All clinical files are encrypted and protected under clinical privacy protocols.',

  // Dropzone labels
  dropzoneTitle: 'Drag & drop a file here, or click to select',
  dropzoneTitleMultiple: 'Drag & drop one or more files here, or click to select',
  dropzoneSubtitle: 'Allowed formats: PDF (25 MB max), JPEG/PNG/WebP images (15 MB max)',
  dropzoneImagesSubtitle: 'Allowed formats: JPEG/PNG/WebP images only (15 MB max)',
  dropzoneActive: 'Drop the file to start secure upload...',
  selectedFile: 'Selected file',
  clearSelection: 'Clear selection',
  uploadingFile: 'Validating and securing file...',
  uploadSuccess: 'Document uploaded and secured successfully!',
  uploadButton: 'Save Document to Vault',
  uploadingButton: 'Uploading & securing...',

  // Form fields
  patientLabel: 'Patient (Name or PAT ID) *',
  patientPlaceholder: 'Search for patient...',
  categoryLabel: 'Document Category *',
  statusLabel: 'Approval & Notification Status *',
  statusInstantApproved: 'Approve Immediately',
  statusInstantApprovedDesc: 'Available immediately on the patient portal with notification.',
  statusPendingReview: 'Pending Clinician Review',
  statusPendingReviewDesc: 'Saved for review until verified and approved by clinical staff.',
  notesLabel: 'Clinical Notes (Optional)',
  notesPlaceholder: 'Any clinical notes about the document or plan...',

  // Table columns & actions
  colFileName: 'File Name',
  colPatientId: 'Patient ID',
  colCategory: 'Category',
  colSource: 'Source',
  colUploadedBy: 'Uploaded By',
  colStatus: 'Status',
  colDate: 'Upload Date',
  colActions: 'Actions',
  actionPreview: 'Preview',
  actionOpenFile: 'Open File',
  actionDownload: 'Download',
  actionApprove: 'Approve',
  actionReject: 'Reject',
  actionApproveTitle: 'Approve document and notify patient',
  actionRejectTitle: 'Reject document',
  approvedBadgeLabel: '✓ Approved',
  rejectedBadgeLabel: '✗ Rejected',
  previewSubtitle: 'Encrypted secure preview from the clinical vault',
  zoomOut: 'Zoom out',
  zoomIn: 'Zoom in',
  resetZoom: 'Reset zoom',
  emptyVault: 'No documents recorded in the vault yet',
  vaultEmptyHint: 'Use the form above to upload and attach a diet plan or clinical report to a patient profile.',
  emptyPatientFiles: 'No documents or reports have been attached yet.',

  // Categories
  categories: {
    'Diet Plan': 'Diet Plan',
    'Lab Test / InBody': 'Lab Test / InBody',
    'Radiology & Scans': 'Radiology & Scans',
    Prescription: 'Prescription / Medical Report',
    'General Document': 'General Document',
    'Follow-up Personal Photos': 'Follow-up Personal Photos',
  },
  categoryDescriptions: {
    'Diet Plan': 'Clinical nutrition plans approved by your care team.',
    'Lab Test / InBody': 'Blood work, lab panels, and InBody composition reports (PDF or image).',
    'Radiology & Scans': 'X-ray, MRI, CT, and ultrasound scans or reports (PDF or image).',
    Prescription: 'Prescriptions and medical reports from your treating physicians (PDF or image).',
    'General Document': 'Any other supporting clinical or administrative document (PDF or image).',
    'Follow-up Personal Photos': 'Confidential progress photos — image files only (JPEG, PNG, WebP).',
  },
  allCategories: 'All',
  allSources: 'All Sources',
  sources: {
    clinic: 'From Clinic',
    patient: 'Uploaded by Patient',
  },
  portalClinicCard: {
    title: 'From Your Care Team',
    subtitle: 'Approved nutrition plans, prescriptions, and clinical reports issued by your care team.',
    emptyGeneral: 'No clinic-issued files in this category yet.',
  },
  portalPatientUploadsCard: {
    title: 'My Uploaded Documents',
    subtitle: 'Upload your external lab tests, scans, and prescriptions for your care team to review.',
    emptyNotice: 'You have not uploaded any files in this category yet.',
    uploadCta: '+ Upload Lab or Document',
  },
  uncategorizedCategory: 'Uncategorized',
  emptyCategoryNotice: 'No files uploaded in this category yet.',
  fileTitleLabel: 'Document Title (Optional)',
  fileTitlePlaceholder: 'e.g. Complete Blood Count Report',
  fileTitleHint: 'Rename for clarity while keeping the original file extension.',
  validation: {
    titleTooLong: (max: number) => `Document title must not exceed ${max} characters.`,
    notesTooLong: (max: number) => `Notes must not exceed ${max} characters.`,
  },

  // Statuses
  statuses: {
    approved: 'Approved',
    pending_review: 'Pending Review',
    rejected: 'Rejected',
    archived: 'Archived',
  },

  // Patient Portal Self-Service
  patientUploadTitle: 'Upload Lab Result or Medical Report',
  patientUploadSubtitle: 'Attach your lab test results or InBody scans for your doctor and dietitian to review.',
  patientUploadPhotoTitle: 'Upload Follow-up Personal Photo',
  patientUploadPhotoSubtitle: 'Attach your confidential progress photos for your clinical nutrition team to review.',
  patientUploadFileLabel: 'File (PDF or Image) *',
  patientUploadImageLabel: 'Image File (JPEG / PNG / WebP) *',
  patientUploadSuccess: 'Uploaded successfully and queued for clinical review.',
  patientCancelButton: 'Cancel',
  patientUploadButton: 'Submit for Clinical Review',

  // Notifications
  notifications: {
    defaultPatientName: 'Valued Patient',
  },

  // Direct camera capture & upload mode switcher
  camera: {
    modeSwitcherLabel: 'Photo input method',
    modeUpload: 'Upload from Device',
    modeCamera: 'Take Photo',
    startingCamera: 'Starting camera...',
    captureButton: 'Capture Photo',
    switchCameraButton: 'Switch Camera',
    retakeButton: 'Retake',
    usePhotoButton: 'Use Photo',
    nativeCameraFallback: 'Open Device Camera',
    previewAlt: 'Captured photo preview',
    selectedPreviewAlt: 'Selected photo preview',
    batchFullHint: (max: number) =>
      `Batch limit reached (${max} files). Remove a file or upload the queue to add more.`,
    errors: {
      permissionDenied:
        'Camera permission was denied. Allow access in your browser settings, or use your device camera / file upload.',
      cameraNotFound: 'No camera was detected on this device.',
      cameraInUse: 'The camera is currently in use by another app. Close it and try again.',
      unsupportedContext:
        'Live camera preview is unavailable in this browser or context. Use your device camera or upload an image.',
      captureFailed: 'Failed to capture photo. Please try again.',
    },
  },

  // Errors
  errors: {
    emptyFile: 'File is empty or invalid.',
    noFileSelected: 'Please select a valid file to upload.',
    fileTooLarge: 'File size exceeds the maximum allowed limit (25 MB).',
    fileTooLargeWithLimit: (limitMb: number) =>
      `File size exceeds the maximum allowed limit (${limitMb} MB).`,
    invalidMimeType: 'Unsupported file format. Allowed formats: PDF, JPEG, PNG, WebP.',
    imageOnlyCategory: 'Follow-up Personal Photos only accepts image files (JPEG, PNG, WebP).',
    corruptedFile: 'The file is corrupted or does not match its declared extension.',
    unauthorized: 'You are not authorized to perform this action. Please sign in first.',
    forbidden: 'You do not have permission to access or modify this document.',
    downloadDisabled: 'Download is disabled by clinic administration. Document is view-only.',
    fileNotFound: 'The requested document was not found in the vault.',
    uploadFailed: 'Failed to upload and secure the document. Please try again.',
    patientRequired: 'Please select the target patient for this document.',
    invalidCategory: 'Invalid document category.',
    invalidStatus: 'Invalid document lifecycle status.',
    statusUpdateFailed: 'Failed to update document status.',
    categoryUpdateFailed: 'Failed to update document category.',
    upstreamStorageError: 'Unable to reach storage service. Please try again.',
    uploadTimeout:
      'Document upload timed out while reaching storage. The file may already have been saved — please refresh before retrying.',
    invalidRemoteUrl: 'Invalid or disallowed remote file URL.',
  },
  accessReasons: {
    unauthenticated: 'Unauthenticated',
    forbidden: 'Not authorized for this document',
    downloadDisabled: 'Download is disabled by clinic administration. Document is view-only.',
    fileNotFound: 'File not found',
  },
};

export const STORAGE_COPY = {
  ar: STORAGE_COPY_AR,
  en: STORAGE_COPY_EN,
} as const;

export function getStorageCopy(locale: AdminUiLocale = 'ar'): StorageCopyLocale {
  return locale === 'en' ? STORAGE_COPY.en : STORAGE_COPY.ar;
}
