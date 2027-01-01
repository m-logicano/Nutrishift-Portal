/**
 * Centralized Queue & Redis Configuration
 * Strictly adheres to Rule §2 (No Hardcoded Values)
 */

export const QUEUE_CONFIG = {
  /**
   * Redis TTLs in seconds for appointment booking and queue state management
   */
  redisTtl: {
    /** Slot reservation lock (NX lock) duration in seconds */
    slotHoldSeconds: Number(process.env.SLOT_HOLD_TTL_SECONDS) || 90,
    /** Cached LiveQueueEntry[] snapshot duration in seconds */
    queueStateSeconds: Number(process.env.QUEUE_STATE_TTL_SECONDS) || 60,
    /** Doctor delay minutes cache duration in seconds */
    doctorDelaySeconds: Number(process.env.DOCTOR_DELAY_TTL_SECONDS) || 300,
    /** Alert deduplication window in seconds (6 hours) */
    alertDedupSeconds: Number(process.env.ALERT_DEDUP_TTL_SECONDS) || 21_600,
  },

  /**
   * Queue sorting sentinels and defaults
   */
  sorting: {
    /** Sentinel value for appointments without an explicit position_in_queue */
    unrankedTieBreakerIndex: 9999,
  },

  /**
   * Severity thresholds for waiting durations in minutes
   */
  thresholds: {
    normalWaitMinutes: 15,
    moderateWaitMinutes: 30,
  },

  /**
   * Standard localized Arabic labels for queue telemetry, dual tabs, admission guard, and audit
   */
  labels: {
    // Telemetry & Turn Status
    arrivalTime: 'وقت الحضور',
    elapsedWait: 'مدة الانتظار',
    inExamination: 'داخل الكشف',
    upNext: 'الدور القادم',
    waiting: 'في الانتظار',
    consultationDuration: 'مدة الكشف',
    ongoingConsultation: 'مستمر منذ',
    originalScheduledSlot: 'الموعد الأصلي',
    delay: 'التأخير',
    delayedBy: 'تأخير',
    updatedAppointment: 'الموعد المحدث',
    projectedTime: 'الموعد المتوقع',
    slotAfterDelay: 'الموعد بعد التأخير',
    expectedActualSlot: 'الموعد الفعلي المتوقع',
    calculatedExpectedActualSlotTime: 'موعد الدخول المتوقع',
    slotAfterDelayTooltip: 'وقت الحجز بعد إضافة تأخير الطبيب المبدئي عن موعد بدء الدوام',
    expectedActualSlotTooltip: 'الوقت المتوقع لدخول الكشف بناءً على سرعة الطابور والكشوفات السابقة',
    examinationStartTime: 'وقت بدء الكشف',
    examinationEndTime: 'وقت انتهاء الكشف',
    actualConsultationDuration: 'مدة الكشف الفعلية',
    minuteSuffix: 'دقيقة',
    hourSuffix: 'ساعة',
    minuteAbbr: 'د',
    hourAbbr: 'س',
    readyToEnter: 'جاهز للدخول',
    roomEntryTime: 'وقت الدخول',
    activeSession: 'جلسة نشطة',
    kpiTotalTodayAppointments: 'إجمالي مواعيد اليوم',
    waitingDurationPrefix: 'انتظار منذ',
    missingExamStartBadge: 'لم يُسجل وقت الدخول',
    missingExamStartTimeNotice: 'يوجد مريض داخل الكشف بدون وقت دخول مسجل في النظام — يرجى المراجعة.',
    scheduleConfigAlertTitle: 'تنبيه إعداد جدول الدوام',
    scheduleConfigErrorPrefix: 'تعذر تحميل جدول دوام الطبيب',
    noArrivalRecorded: 'لم يسجل حضور',
    defaultEmptyDash: '--',
    statusInExam: 'داخل الكشف',
    statusWaiting: 'في الانتظار',

    // Doctor Shift & Queue Cockpit (Parity with mdiprove-local)
    doctorShiftSchedule: 'مواعيد الدوام',
    doctorDelayLabel: 'تأخير الطبيب',
    doctorArrivalTime: 'وقت حضور الطبيب',
    firstExamStartTime: 'بدء أول كشف',
    averageVisitDuration: 'متوسط مدة الكشف',
    waitingForFirstExam: 'في انتظار بدء أول كشف',
    waitingForFirstExamNotice: 'ستتحدث أوقات المواعيد المتوقعة ومقدار التأخير الفعلي فور بدء فحص أول مريض',
    doctorNotArrived: 'لم يحضر بعد',
    doctorInExam: 'مستمر في الكشف',
    doctorShiftEnded: 'انتهى الدوام',
    flowCurrentInExam: 'داخل الكشف الآن',
    flowNextPatient: 'المريض القادم',
    flowAfterNextPatient: 'المريض التالي',
    flowTotalWaiting: 'إجمالي المنتظرين',
    flowCompletedToday: 'تم الكشف اليوم',

    // Dual-Tab Queue Headers (User Choice)
    tabMainWaiting: 'الانتظار الرئيسي',
    tabReEntryWaiting: 'انتظار إعادة الدخول',
    emptyMainWaitingTitle: 'قائمة الانتظار فارغة',
    emptyMainWaitingDesc: 'لا يوجد مرضى في صالة الانتظار حالياً.',
    emptyReEntryWaitingTitle: 'لا يوجد مرضى بانتظار إعادة الدخول',
    emptyReEntryWaitingDesc: 'لا توجد حالات عائدة من الكشف بانتظار إعادة الدخول حالياً.',

    // Admission Guard Modal (Double Admission Warning)
    confirmDuplicateAdmitTitle: 'تنبيه: مريض داخل غرفة الكشف',
    confirmDuplicateAdmitOccupiedBy: 'غرفة الكشف مشغولة حالياً بالمريض:',
    confirmDuplicateAdmitPrompt: 'هل أنت متأكد من رغبتك في إدخال هذا المريض أيضاً إلى غرفة الكشف الآن؟ هذا الإجراء غير اعتيادي.',
    confirmAdmitButton: 'نعم، تأكيد الإدخال',
    cancelButton: 'إلغاء',

    // Return to Waiting from Examination Room
    returnToWaitingTooltip: 'إرجاع إلى صالة الانتظار (استكمال أوراق أو فحوصات ثم إعادة الدخول)',
    returnToWaitingButton: 'إرجاع للانتظار',
    returnedFromExamBadge: 'عائد من الكشف',
    returnedFromExamSubtitle: 'بانتظار استكمال الكشف',

    // Audit Trail Modal
    auditTrailTitle: 'سجل حجز الموعد والتدقيق (سجل العمليات)',
    bookingCreationDateTime: 'تاريخ وتوقيت إجراء الحجز الفعلي (Booking Creation)',
    scheduledSlot: 'الموعد المحدد الأصلي',
    bookingSequenceToken: 'رقم تذكرة الحجز (Token)',
    actualCheckIn: 'وقت تسجيل الحضور الفعلي',
    arrivalVariance: 'فارق الحضور عن الموعد',
    arrivedLate: 'حضر متأخراً',
    arrivedEarly: 'حضر مبكراً',
    onTime: 'في الموعد تماماً',
    highConfidenceWindow: 'نطاق التأكيد عالي الدقة',
    readyForTriage: 'جاهز للدخول قريباً',
    onTimeStatus: 'في الموعد',
    delayedStatus: 'تأخير',
    calculatedDelay: 'التأخير التراكمي',

    // Delay Hovercards Telemetry
    doctorDelayHeader: 'تأخير الطبيب',
    doctorDelayTooltipDesc: 'مقدار تأخير بدء عيادة الطبيب عن الموعد الأصلي المجدول',
    doctorDelaySubtitle: 'تأخير بدء الدوام',
    queueDelayHeader: 'التأخير الإجمالي للطابور',
    queueDelayTooltipDesc: 'إجمالي وقت التأخير التراكمي المتوقع لحين الدخول الفعلي للكشف',
    queueDelaySubtitle: 'تأخير الطابور التراكمي',

    // Patient ID Popover
    patientInfoTitle: 'بيانات المريض',
    patientIdLabel: 'رقم ملف المريض',
    copyPatientId: 'نسخ رقم الملف',
    copiedPatientId: 'تم النسخ',
    openQuickCard: 'عرض الملف الطبي السريع',
    openFullProfile: 'فتح صفحة المريض الكاملة',
    patientInfoTriggerAria: 'عرض رقم ملف المريض ومعلوماته',
    copyPatientIdAria: 'نسخ رقم ملف المريض إلى الحافظة',
  },

  /**
   * Adaptive Pacing & Doctor Delay Mathematical Bounds
   */
  bounds: {
    minDurationMinutes: 5,
    maxDurationMinutes: 120,
    minWindowRank: 1,
    maxWindowRank: 20,
    defaultSmoothingWeight: 0.7,
    defaultTurnaroundBufferMinutes: 2,
    defaultDelayThresholdMinutes: 10,
    defaultProjectionWindowRank: 4,
    minCompletedSamplesForPacing: 2,
    maxPacingDurationMinutes: 90,
  },

  /**
   * Waiting-room TV queue display polling configuration
   */
  tvDisplay: {
    /** HTTP GET polling interval (replaces legacy 10s Server Action polling) */
    pollIntervalMs: 20_000,
  },

  /**
   * HTTP GET API endpoint builders
   */
  api: {
    displayQueue: (clinicId?: string): string => {
      const params = new URLSearchParams();
      if (clinicId && clinicId !== 'all') {
        params.set('clinic', clinicId);
      }
      const query = params.toString();
      return query ? `/api/display/queue?${query}` : '/api/display/queue';
    },
  },

  /**
   * Redis key pattern prefixes
   */
  keyPrefixes: {
    slotHold: 'slot-hold',
    bookingSeq: 'booking-seq',
    seqPeriodLock: 'seq-period-lock',
    seqPeriodTurn: 'seq-period-turn',
    queueState: 'queue-state',
    doctorDelay: 'doctor-delay',
    doctorPacing: 'doctor-pacing',
    alertDedup: 'alert-dedup',
  },
} as const;

export type QueueConfig = typeof QUEUE_CONFIG;
export const QUEUE_TIMING_BOUNDS = QUEUE_CONFIG.bounds;
