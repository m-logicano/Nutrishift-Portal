/**
 * Canonical English UI copy for the Admin Full Patient Profile (Spec 077).
 * Strictly mirrored by patient-profile.ar.ts via PatientProfileCopy.
 */
export const patientProfileCopyEn = {
  navigation: {
    backToDirectory: 'Back to Patient Directory',
    navAriaLabel: 'Patient profile sections',
    refreshData: 'Refresh Data',
    refreshingData: 'Syncing...',
    loadingSection: 'Loading section data...',
    retrySection: 'Retry',
    sectionLoadFailed: 'Unable to load this section right now.',
  },
  header: {
    activeClinicStatus: 'Active Patient',
    statusNotRecorded: 'Status not recorded',
    patientCodeLabel: 'Patient ID',
    customerCodeLabel: 'Customer',
    registeredSinceLabel: 'Registered',
    copyIdTooltip: 'Copy Patient ID',
    copiedIdLabel: 'Copied',
    ageYears: (years: number): string => `${years} yrs`,
    sexLabels: {
      male: 'Male',
      female: 'Female',
      other: 'Other',
    },
    contactBar: {
      phone: 'Phone Number',
      email: 'Email Address',
      country: 'Country / Residence',
      bloodAndPractitioner: 'Blood Group & Primary Doctor',
      notRecorded: 'Not recorded',
    },
    actions: {
      whatsApp: 'WhatsApp',
      call: 'Call',
      bookAppointment: 'Book Appointment',
      uploadDocument: 'Upload Document',
    },
    allergyBanner: {
      title: 'Clinical Allergy Alert',
      subtitle: 'Review before prescribing nutrition plans or supplements:',
    },
  },
  kpis: {
    visitsTitle: 'Total Visits',
    visitsCompletedSubtitle: (completed: number): string => `${completed} completed`,
    visitsCancelledSuffix: (cancelled: number): string => `${cancelled} cancelled/no-show`,
    nextVisitTitle: 'Next Scheduled Visit',
    noUpcomingVisit: 'No upcoming visit',
    lastVisitLabel: (date: string): string => `Last visit: ${date}`,
    noCompletedVisitsYet: 'No completed visits yet',
    subscriptionTitle: 'Care Subscription',
    subscriptionFreeHint: 'Standard free access',
    subscriptionNoExpiryHint: 'Active (no expiry date)',
    subscriptionExpiredHint: 'Subscription expired',
    subscriptionExpiringSoon: (days: number): string =>
      days === 0 ? 'Expires today' : `Expires in ${days}d`,
    subscriptionActiveDays: (days: number): string => `${days} days remaining`,
    coverageTitle: 'Coverage & Clinical Status',
    insuredLabel: 'Insured',
    selfPayLabel: 'Self-Pay',
    allergyFlagged: 'Allergies recorded',
    noAllergiesFlagged: 'No allergies recorded',
  },
  dossier: {
    notRecorded: 'Not recorded',
    childTabs: {
      ariaLabel: 'Patient data sub-sections',
      identity: 'Identity Data',
      medical: 'Medical Data',
      foodRecall: 'Food Recall',
      symptoms: 'Symptoms Assessment',
    },
    accordion: {
      collapseLabel: 'Collapse section',
      expandLabel: 'Expand section',
    },
    personal: {
      title: 'Personal Information',
      subtitle: 'Identity, contact & profile metadata',
      dobLabel: 'Date of Birth',
      ageLabel: 'Age',
      sexLabel: 'Gender',
      bloodGroupLabel: 'Blood Group',
      countryLabel: 'Country',
      occupationLabel: 'Occupation',
      employerLabel: 'Employer / Company',
      referralSourceLabel: 'Referral Source',
      workflowStateLabel: 'Intake State',
      registeredAtLabel: 'Registration Date',
    },
    clinical: {
      title: 'Clinical Background',
      subtitle: 'Medical safety, history & assigned practitioner',
      primaryPractitionerLabel: 'Primary Practitioner',
      allergiesLabel: 'Known Allergies',
      noAllergiesRecorded: 'No known allergies documented.',
      medicalHistoryLabel: 'Medical History',
      noMedicalHistoryRecorded: 'No medical history notes documented yet.',
      medicationsLabel: 'Current Medications / Supplements',
      noMedicationsRecorded: 'No medications recorded.',
      surgicalHistoryLabel: 'Surgical History',
      smokingLabel: 'Smoking / Tobacco Use',
    },
    insurance: {
      title: 'Insurance Coverage',
      subtitle: 'Payer, policy & coverage validity',
      insuredBadge: 'Insured',
      selfPayBadge: 'Self-Pay',
      selfPayEmptyTitle: 'Self-Pay Patient',
      selfPayEmptyDescription: 'No insurance company or policy details are linked to this patient.',
      companyLabel: 'Insurance Company',
      planLabel: 'Plan / Tier',
      policyNoLabel: 'Policy Number',
      codeLabel: 'Member Code',
      expiryLabel: 'Coverage Expiry',
    },
    billingAndFamily: {
      title: 'Subscription & Family Account',
      subtitle: 'Billing account linkage & membership details',
      customerAccountLabel: 'ERPNext Customer Account',
      subscriptionTierLabel: 'Current Tier',
      subscriptionExpiryLabel: 'Expiry Date',
      familyRoleLabel: 'Family Role',
      primaryPatientLabel: 'Primary Account Holder',
      openPrimaryPatientLabel: 'View Profile',
    },
    nutritionProfile: {
      eatingBehavior: {
        title: 'Eating Behavior & Meal Routines',
        subtitle: 'Hunger timing, emotional eating, and hydration habits',
        earlyHungerLabel: 'Early Hunger (< 2h after meals)',
        earlyHungerYes: 'Yes - Experiences early hunger',
        earlyHungerNo: 'No - Normal post-meal satiety',
        earlyHungerUnknown: 'Not specified',
        emotionalEatingLabel: 'Emotional Eating Pattern',
        mealsPerDayLabel: 'Meals per Day',
        waterLitersLabel: 'Water Intake (L/day)',
        sodaFrequencyLabel: 'Soda / Soft Drinks',
        caffeineCupsLabel: 'Caffeine (cups/day)',
        fastFoodFrequencyLabel: 'Fast Food Frequency',
        sweetsOrSavoryLabel: 'Flavor Craving Bias',
        sweets: 'Sweets',
        savory: 'Savory',
        both: 'Both',
        none: 'Neither',
      },
      dietaryPreferences: {
        title: 'Dietary Preferences & Habits',
        subtitle: 'Food likes, exclusions, and breadless meal feasibility',
        favoriteVegetablesLabel: 'Favorite Vegetables',
        favoriteProteinsLabel: 'Favorite Proteins',
        favoriteDairyLabel: 'Preferred Dairy',
        dislikedFoodsLabel: 'Disliked / Excluded Foods',
        breadlessFeasibleLabel: 'Feasible Breadless Meals',
        breadlessRoutineLabel: 'Breadless Routine Notes',
      },
      weightHistory: {
        title: 'Weight & Dieting History',
        subtitle: 'Childhood trends and previous weight loss attempts',
        childhoodTrendLabel: 'Childhood Weight Trend',
        lastYearWeightLabel: 'Weight Last Year (kg)',
        highestWeightLabel: 'Highest Adult Weight (kg)',
        lowestWeightLabel: 'Lowest Adult Weight (kg)',
        previousAttemptsLabel: 'Previous Diet Attempts',
        weightLostLabel: 'Weight Lost in Past Diets (kg)',
        dietMethodLabel: 'Most Effective Past Method',
      },
      lifestyleActivity: {
        title: 'Physical Activity & Lifestyle',
        subtitle: 'Occupational activity, exercise, and sleep patterns',
        dailyActivityLabel: 'Daily Activity Level',
        exercisesRegularlyLabel: 'Regular Exercise',
        exerciseFrequencyLabel: 'Weekly Exercise Sessions',
        workNatureLabel: 'Work Nature',
        sleepIssuesLabel: 'Sleep Disturbances',
        stressIssuesLabel: 'Chronic Stress / Mood',
      },
      familyHistory: {
        title: 'Family Metabolic History',
        subtitle: 'Familial disease risks and weight patterns',
        hasChronicDiseasesLabel: 'Family Chronic Disease History',
        diseaseNatureLabel: 'Documented Familial Diseases',
        familyWeightTrendLabel: 'Family Weight Trend',
      },
      tagsAndGoals: {
        targetWeightLabel: 'Target Weight (kg)',
        conditionTagsLabel: 'Clinical Nutrition Tags',
        notSet: 'Not specified',
        yes: 'Yes',
        no: 'No',
      },
      foodRecall: {
        title: 'Pinned Dietary Food Recall',
        subtitle: 'Summary of the representative dietary pattern pinned to the medical chart by the clinical dietitian',
      },
      pinnedInBody: {
        title: 'Pinned Baseline InBody',
        subtitle: 'Reference body composition baseline pinned by the clinician for longitudinal progress comparison',
        assessedAtLabel: 'Baseline Date',
        deviceLabel: 'Device',
        weight: 'Weight',
        smm: 'Skeletal Muscle',
        pbf: 'Body Fat %',
        bmi: 'BMI',
        visceralFat: 'Visceral Fat',
        bmr: 'BMR',
        viewInBodyTab: 'Open InBody Ledger',
        unpinButton: 'Unpin Baseline',
      },
    },
    guidancePanel: {
      bannerTitle: 'Proposed Clinical Actions & Protocols',
      bannerSubtitle: 'Evidence-based nutritional guidance evaluated in real time from clinical profile and vitals',
      advisoryBadge: 'Advisory Guidance',
      noActionsTitle: 'No specific clinical actions triggered',
      noActionsDescription: 'Current patient parameters and vitals do not trigger active automated protocols.',
      matchedConditionPrefix: 'Trigger:',
      tagsPrefix: 'Tags:',
      severities: {
        advisory: 'Advisory',
        important: 'Important',
        critical: 'Critical Action',
      },
    },
    sectionActions: {
      columnTitle: 'Proposed Actions',
      columnSubtitle: 'Protocols derived from this section',
      noActionsTitle: 'No Action Required',
      noActionsDescription: 'Data in this section is within expected limits',
      activeCountBadge: (count: number): string => `${count} active`,
      conditionPrefix: 'Condition:',
      severities: {
        advisory: 'Advisory',
        important: 'Important',
        critical: 'Critical',
      },
    },
  },
  appointments: {
    title: 'Appointments & Visit Timeline',
    countBadge: (count: number): string => `${count} visits`,
    emptyTitle: 'No visits recorded yet',
    emptyDescription: 'Scheduled consultations and clinic encounters will appear here once booked.',
    defaultType: 'Clinic Consultation',
    defaultPractitioner: 'Consulting Specialist',
    statuses: {
      Scheduled: 'Scheduled',
      Open: 'Open',
      'Checked In': 'Checked In',
      'In Examination': 'In Examination',
      Closed: 'Completed',
      Cancelled: 'Cancelled',
      'No-Show': 'No-Show',
      Rescheduled: 'Rescheduled',
    },
  },
  subRoutes: {
    documents: {
      title: 'Diet Plans & Clinical Documents',
      countBadge: (count: number): string => `${count} files`,
      filteredCountBadge: (filtered: number, total: number): string =>
        `${filtered} of ${total} files`,
      emptyTitle: 'No clinical files uploaded',
      emptyDescription: 'Diet plans, lab results, and uploaded patient attachments will appear here.',
      uploadButton: 'Upload Document',
      emptyCta: 'Upload First Document',
      defaultCategory: 'General Document',
      uncategorizedCategory: 'Uncategorized',
      allCategories: 'All Categories',
      allStatuses: 'All Statuses',
      searchPlaceholder: 'Search by file name, category, uploader, or date...',
      clearSearchLabel: 'Clear search',
      sortLabel: 'Sort',
      sortNewest: 'Newest First',
      sortOldest: 'Oldest First',
      noFilterResultsTitle: 'No matching documents',
      noFilterResultsDescription:
        'Try adjusting your search query, category pill, or lifecycle status filter.',
      clearFilters: 'Clear Filters',
      limitNotice: (limit: number): string =>
        `Showing the latest ${limit} files attached to this patient record.`,
      previewTooltip: 'Preview file',
      downloadTooltip: 'Download file',
      changeCategoryLabel: 'Category',
      categorySavingLabel: 'Saving...',
      categoryUpdateFailed: 'Failed to update document category.',
      uploaderLabel: 'Uploaded by',
      categories: {
        'Diet Plan': 'Diet Plan',
        'Lab Test / InBody': 'Lab Test / InBody',
        'Radiology & Scans': 'Radiology & Scans',
        Prescription: 'Prescription / Medical Report',
        'General Document': 'General Document',
        'Follow-up Personal Photos': 'Follow-up Personal Photos',
      },
      followUpPhotos: {
        title: 'Follow-up Personal Photos',
        subtitle: 'Confidential patient progress and follow-up photos (JPEG, PNG, WebP images only).',
        countBadge: (count: number): string => `${count} ${count === 1 ? 'photo' : 'photos'}`,
        uploadButton: 'Upload Follow-up Photo',
        emptyTitle: 'No follow-up personal photos yet',
        emptyDescription: 'Progress and follow-up photos uploaded by clinical staff or the patient portal will appear here.',
        emptyCta: 'Upload First Follow-up Photo',
        imageOnlyHint: 'Images only (JPEG / PNG / WebP)',
        thumbnailError: 'Thumbnail preview unavailable',
      },
      statuses: {
        approved: 'Approved',
        pending_review: 'Pending Review',
        rejected: 'Rejected',
        archived: 'Archived',
      },
      uploadDialog: {
        title: 'Upload & Categorize Patient Documents',
        subtitle: 'Attach diet plans, lab reports, scans, or prescriptions directly to this patient vault.',
        patientBadgeLabel: 'Patient',
        defaultCategoryLabel: 'Default Category for Added Files',
        statusLabel: 'Initial Lifecycle Status',
        statusApproved: 'Approve Immediately',
        statusApprovedDesc: 'Visible on patient portal immediately (sends email for Diet Plans).',
        statusPending: 'Pending Review',
        statusPendingDesc: 'Saved in vault until verified by a clinician.',
        queuedFilesTitle: (count: number): string => `Queued Files (${count})`,
        fileTitleLabel: 'Document Title (searchable)',
        fileTitlePlaceholder: 'Enter clear document title...',
        fileCategoryLabel: 'Category',
        removeFileTooltip: 'Remove file from queue',
        submitButton: (count: number): string =>
          count === 1 ? 'Upload & Secure Document' : `Upload & Secure ${count} Documents`,
        submittingButton: 'Uploading & securing...',
        cancelButton: 'Cancel',
        partialErrorSummary: (succeeded: number, failed: number): string =>
          `${succeeded} file(s) uploaded, while ${failed} failed. Review the highlighted errors and retry.`,
        uploadSuccess: 'Documents uploaded and secured successfully.',
        validation: {
          filesRequired: 'Select at least one valid file to upload.',
          maxFilesExceeded: (max: number): string => `You can upload up to ${max} files per batch.`,
          titleRequired: 'Document title cannot be empty.',
          titleTooLong: (max: number): string => `Document title must be ${max} characters or fewer.`,
          imageOnlyCategory: 'Follow-up Personal Photos only accepts image files (JPEG, PNG, WebP).',
        },
      },
    },
    vitals: {
      title: 'Weight, BMI & Anthropometric Vitals',
      countBadge: (count: number): string => `${count} records`,
      emptyTitle: 'No vital signs recorded',
      emptyDescription: 'Weight, height, BMI, and waist measurements will appear here once logged.',
      addVitalsBtn: 'Record Vital Signs',
      emptyCta: 'Record First Vitals for Patient',
      columns: {
        date: 'Date',
        weight: 'Weight (kg)',
        height: 'Height (cm)',
        bmi: 'BMI',
        waist: 'Waist',
        waistBreakdown: 'Abdomen (Upper / Mid / Lower)',
        medicalVitals: 'Medical Vitals (BP / RBS / Pulse)',
        classification: 'Clinical Classification',
        notes: 'Notes',
      },
      cmUnit: 'cm',
    },
    invoices: {
      title: 'Billing & ERPNext Sales Invoices',
      countBadge: (count: number): string => `${count} invoices`,
      emptyTitle: 'No sales invoices found',
      emptyDescription: 'Clinic billing records and subscription invoices from ERPNext will appear here.',
      defaultItem: 'Nutrition Service',
    },
    audit: {
      title: 'Administrative Audit Trail',
      countBadge: (count: number): string => `Latest ${count} events`,
      emptyTitle: 'No audit activity recorded',
      emptyDescription: 'Administrative actions and profile modifications will be tracked here.',
      columns: {
        timestamp: 'Timestamp',
        actor: 'Staff Member',
        role: 'Role',
        action: 'Action',
        details: 'Metadata',
      },
    },
    assessments: {
      ledgerTitle: 'Clinical Assessments Ledger',
      dispatchesTitle: 'Pre-Visit Assessment Dispatches',
      totalBadge: (count: number): string => `${count} total`,
      emptyAssessmentsTitle: 'No clinical assessments submitted',
      emptyAssessmentsDescription: 'Completed patient intake and follow-up forms will appear here.',
      emptyDispatchesDescription: 'No pre-visit assessment links have been dispatched for this patient yet.',
      viewReviewLabel: 'Open Full Review',
      weightLabel: (weightKg: number): string => `Weight: ${weightKg} kg`,
      notesPrefix: 'Notes:',
      attemptsLabel: (count: number): string => `Attempts: ${count}`,
      showAnswersLabel: 'Show Answers',
      hideAnswersLabel: 'Hide Answers',
      peekActionLabel: 'Quick Peek',
      fullReviewLabel: 'Full Clinical Review',
      milestonePrefix: 'Milestone',
      targetRemainingLabel: (kg: number): string => `${kg} kg to target`,
      deltaPrevLabel: (delta: number): string => `${delta > 0 ? '+' : ''}${delta} kg`,
      deltaBaselineLabel: (delta: number): string => `${delta > 0 ? '+' : ''}${delta} kg total`,
      archiveLabel: 'Archive',
      restoreLabel: 'Restore',
      archiveConfirmTitle: 'Archive Clinical Assessment',
      archiveConfirmDescription: 'The assessment will be marked as Archived preserving the historical audit trail without permanent deletion. Continue?',
      restoreConfirmTitle: 'Restore Clinical Assessment',
      restoreConfirmDescription: 'The assessment will be restored to active review status. Continue?',
      archiveSuccess: 'Assessment archived successfully',
      restoreSuccess: 'Assessment restored successfully',
      archiveError: 'Failed to update assessment status',
      archiving: 'Saving...',
      confirmAction: 'Confirm',
      cancelAction: 'Cancel',
    },
  },
} as const;

export type PatientProfileCopy = {
  readonly navigation: {
    readonly backToDirectory: string;
    readonly navAriaLabel: string;
    readonly refreshData: string;
    readonly refreshingData: string;
    readonly loadingSection: string;
    readonly retrySection: string;
    readonly sectionLoadFailed: string;
  };
  readonly header: {
    readonly activeClinicStatus: string;
    readonly statusNotRecorded: string;
    readonly patientCodeLabel: string;
    readonly customerCodeLabel: string;
    readonly registeredSinceLabel: string;
    readonly copyIdTooltip: string;
    readonly copiedIdLabel: string;
    readonly ageYears: (years: number) => string;
    readonly sexLabels: {
      readonly male: string;
      readonly female: string;
      readonly other: string;
    };
    readonly contactBar: {
      readonly phone: string;
      readonly email: string;
      readonly country: string;
      readonly bloodAndPractitioner: string;
      readonly notRecorded: string;
    };
    readonly actions: {
      readonly whatsApp: string;
      readonly call: string;
      readonly bookAppointment: string;
      readonly uploadDocument: string;
    };
    readonly allergyBanner: {
      readonly title: string;
      readonly subtitle: string;
    };
  };
  readonly kpis: {
    readonly visitsTitle: string;
    readonly visitsCompletedSubtitle: (completed: number) => string;
    readonly visitsCancelledSuffix: (cancelled: number) => string;
    readonly nextVisitTitle: string;
    readonly noUpcomingVisit: string;
    readonly lastVisitLabel: (date: string) => string;
    readonly noCompletedVisitsYet: string;
    readonly subscriptionTitle: string;
    readonly subscriptionFreeHint: string;
    readonly subscriptionNoExpiryHint: string;
    readonly subscriptionExpiredHint: string;
    readonly subscriptionExpiringSoon: (days: number) => string;
    readonly subscriptionActiveDays: (days: number) => string;
    readonly coverageTitle: string;
    readonly insuredLabel: string;
    readonly selfPayLabel: string;
    readonly allergyFlagged: string;
    readonly noAllergiesFlagged: string;
  };
  readonly dossier: {
    readonly notRecorded: string;
    readonly childTabs: {
      readonly ariaLabel: string;
      readonly identity: string;
      readonly medical: string;
      readonly foodRecall: string;
      readonly symptoms: string;
    };
    readonly accordion: {
      readonly collapseLabel: string;
      readonly expandLabel: string;
    };
    readonly personal: {
      readonly title: string;
      readonly subtitle: string;
      readonly dobLabel: string;
      readonly ageLabel: string;
      readonly sexLabel: string;
      readonly bloodGroupLabel: string;
      readonly countryLabel: string;
      readonly occupationLabel: string;
      readonly employerLabel: string;
      readonly referralSourceLabel: string;
      readonly workflowStateLabel: string;
      readonly registeredAtLabel: string;
    };
    readonly clinical: {
      readonly title: string;
      readonly subtitle: string;
      readonly primaryPractitionerLabel: string;
      readonly allergiesLabel: string;
      readonly noAllergiesRecorded: string;
      readonly medicalHistoryLabel: string;
      readonly noMedicalHistoryRecorded: string;
      readonly medicationsLabel: string;
      readonly noMedicationsRecorded: string;
      readonly surgicalHistoryLabel: string;
      readonly smokingLabel: string;
    };
    readonly insurance: {
      readonly title: string;
      readonly subtitle: string;
      readonly insuredBadge: string;
      readonly selfPayBadge: string;
      readonly selfPayEmptyTitle: string;
      readonly selfPayEmptyDescription: string;
      readonly companyLabel: string;
      readonly planLabel: string;
      readonly policyNoLabel: string;
      readonly codeLabel: string;
      readonly expiryLabel: string;
    };
    readonly billingAndFamily: {
      readonly title: string;
      readonly subtitle: string;
      readonly customerAccountLabel: string;
      readonly subscriptionTierLabel: string;
      readonly subscriptionExpiryLabel: string;
      readonly familyRoleLabel: string;
      readonly primaryPatientLabel: string;
      readonly openPrimaryPatientLabel: string;
    };
    readonly nutritionProfile: {
      readonly eatingBehavior: {
        readonly title: string;
        readonly subtitle: string;
        readonly earlyHungerLabel: string;
        readonly earlyHungerYes: string;
        readonly earlyHungerNo: string;
        readonly earlyHungerUnknown: string;
        readonly emotionalEatingLabel: string;
        readonly mealsPerDayLabel: string;
        readonly waterLitersLabel: string;
        readonly sodaFrequencyLabel: string;
        readonly caffeineCupsLabel: string;
        readonly fastFoodFrequencyLabel: string;
        readonly sweetsOrSavoryLabel: string;
        readonly sweets: string;
        readonly savory: string;
        readonly both: string;
        readonly none: string;
      };
      readonly dietaryPreferences: {
        readonly title: string;
        readonly subtitle: string;
        readonly favoriteVegetablesLabel: string;
        readonly favoriteProteinsLabel: string;
        readonly favoriteDairyLabel: string;
        readonly dislikedFoodsLabel: string;
        readonly breadlessFeasibleLabel: string;
        readonly breadlessRoutineLabel: string;
      };
      readonly weightHistory: {
        readonly title: string;
        readonly subtitle: string;
        readonly childhoodTrendLabel: string;
        readonly lastYearWeightLabel: string;
        readonly highestWeightLabel: string;
        readonly lowestWeightLabel: string;
        readonly previousAttemptsLabel: string;
        readonly weightLostLabel: string;
        readonly dietMethodLabel: string;
      };
      readonly lifestyleActivity: {
        readonly title: string;
        readonly subtitle: string;
        readonly dailyActivityLabel: string;
        readonly exercisesRegularlyLabel: string;
        readonly exerciseFrequencyLabel: string;
        readonly workNatureLabel: string;
        readonly sleepIssuesLabel: string;
        readonly stressIssuesLabel: string;
      };
      readonly familyHistory: {
        readonly title: string;
        readonly subtitle: string;
        readonly hasChronicDiseasesLabel: string;
        readonly diseaseNatureLabel: string;
        readonly familyWeightTrendLabel: string;
      };
      readonly tagsAndGoals: {
        readonly targetWeightLabel: string;
        readonly conditionTagsLabel: string;
        readonly notSet: string;
        readonly yes: string;
        readonly no: string;
      };
      readonly foodRecall: {
        readonly title: string;
        readonly subtitle: string;
      };
      readonly pinnedInBody: {
        readonly title: string;
        readonly subtitle: string;
        readonly assessedAtLabel: string;
        readonly deviceLabel: string;
        readonly weight: string;
        readonly smm: string;
        readonly pbf: string;
        readonly bmi: string;
        readonly visceralFat: string;
        readonly bmr: string;
        readonly viewInBodyTab: string;
        readonly unpinButton: string;
      };
    };
    readonly guidancePanel: {
      readonly bannerTitle: string;
      readonly bannerSubtitle: string;
      readonly advisoryBadge: string;
      readonly noActionsTitle: string;
      readonly noActionsDescription: string;
      readonly matchedConditionPrefix: string;
      readonly tagsPrefix: string;
      readonly severities: {
        readonly advisory: string;
        readonly important: string;
        readonly critical: string;
      };
    };
    readonly sectionActions: {
      readonly columnTitle: string;
      readonly columnSubtitle: string;
      readonly noActionsTitle: string;
      readonly noActionsDescription: string;
      readonly activeCountBadge: (count: number) => string;
      readonly conditionPrefix: string;
      readonly severities: {
        readonly advisory: string;
        readonly important: string;
        readonly critical: string;
      };
    };
  };
  readonly appointments: {
    readonly title: string;
    readonly countBadge: (count: number) => string;
    readonly emptyTitle: string;
    readonly emptyDescription: string;
    readonly defaultType: string;
    readonly defaultPractitioner: string;
    readonly statuses: Readonly<Record<string, string>>;
  };
  readonly subRoutes: {
    readonly documents: {
      readonly title: string;
      readonly countBadge: (count: number) => string;
      readonly filteredCountBadge: (filtered: number, total: number) => string;
      readonly emptyTitle: string;
      readonly emptyDescription: string;
      readonly uploadButton: string;
      readonly emptyCta: string;
      readonly defaultCategory: string;
      readonly uncategorizedCategory: string;
      readonly allCategories: string;
      readonly allStatuses: string;
      readonly searchPlaceholder: string;
      readonly clearSearchLabel: string;
      readonly sortLabel: string;
      readonly sortNewest: string;
      readonly sortOldest: string;
      readonly noFilterResultsTitle: string;
      readonly noFilterResultsDescription: string;
      readonly clearFilters: string;
      readonly limitNotice: (limit: number) => string;
      readonly previewTooltip: string;
      readonly downloadTooltip: string;
      readonly changeCategoryLabel: string;
      readonly categorySavingLabel: string;
      readonly categoryUpdateFailed: string;
      readonly uploaderLabel: string;
      readonly categories: {
        readonly 'Diet Plan': string;
        readonly 'Lab Test / InBody': string;
        readonly 'Radiology & Scans': string;
        readonly Prescription: string;
        readonly 'General Document': string;
        readonly 'Follow-up Personal Photos': string;
      };
      readonly followUpPhotos: {
        readonly title: string;
        readonly subtitle: string;
        readonly countBadge: (count: number) => string;
        readonly uploadButton: string;
        readonly emptyTitle: string;
        readonly emptyDescription: string;
        readonly emptyCta: string;
        readonly imageOnlyHint: string;
        readonly thumbnailError: string;
      };
      readonly statuses: {
        readonly approved: string;
        readonly pending_review: string;
        readonly rejected: string;
        readonly archived: string;
      };
      readonly uploadDialog: {
        readonly title: string;
        readonly subtitle: string;
        readonly patientBadgeLabel: string;
        readonly defaultCategoryLabel: string;
        readonly statusLabel: string;
        readonly statusApproved: string;
        readonly statusApprovedDesc: string;
        readonly statusPending: string;
        readonly statusPendingDesc: string;
        readonly queuedFilesTitle: (count: number) => string;
        readonly fileTitleLabel: string;
        readonly fileTitlePlaceholder: string;
        readonly fileCategoryLabel: string;
        readonly removeFileTooltip: string;
        readonly submitButton: (count: number) => string;
        readonly submittingButton: string;
        readonly cancelButton: string;
        readonly partialErrorSummary: (succeeded: number, failed: number) => string;
        readonly uploadSuccess: string;
        readonly validation: {
          readonly filesRequired: string;
          readonly maxFilesExceeded: (max: number) => string;
          readonly titleRequired: string;
          readonly titleTooLong: (max: number) => string;
          readonly imageOnlyCategory: string;
        };
      };
    };
    readonly vitals: {
      readonly title: string;
      readonly countBadge: (count: number) => string;
      readonly emptyTitle: string;
      readonly emptyDescription: string;
      readonly addVitalsBtn?: string;
      readonly emptyCta?: string;
      readonly columns: {
        readonly date: string;
        readonly weight: string;
        readonly height: string;
        readonly bmi: string;
        readonly waist: string;
        readonly waistBreakdown?: string;
        readonly medicalVitals?: string;
        readonly classification: string;
        readonly notes?: string;
      };
      readonly cmUnit: string;
    };
    readonly invoices: {
      readonly title: string;
      readonly countBadge: (count: number) => string;
      readonly emptyTitle: string;
      readonly emptyDescription: string;
      readonly defaultItem: string;
    };
    readonly audit: {
      readonly title: string;
      readonly countBadge: (count: number) => string;
      readonly emptyTitle: string;
      readonly emptyDescription: string;
      readonly columns: {
        readonly timestamp: string;
        readonly actor: string;
        readonly role: string;
        readonly action: string;
        readonly details: string;
      };
    };
    readonly assessments: {
      readonly ledgerTitle: string;
      readonly dispatchesTitle: string;
      readonly totalBadge: (count: number) => string;
      readonly emptyAssessmentsTitle: string;
      readonly emptyAssessmentsDescription: string;
      readonly emptyDispatchesDescription: string;
      readonly viewReviewLabel: string;
      readonly weightLabel: (weightKg: number) => string;
      readonly notesPrefix: string;
      readonly attemptsLabel: (count: number) => string;
      readonly showAnswersLabel: string;
      readonly hideAnswersLabel: string;
      readonly peekActionLabel: string;
      readonly fullReviewLabel: string;
      readonly milestonePrefix: string;
      readonly targetRemainingLabel: (kg: number) => string;
      readonly deltaPrevLabel: (delta: number) => string;
      readonly deltaBaselineLabel: (delta: number) => string;
      readonly archiveLabel: string;
      readonly restoreLabel: string;
      readonly archiveConfirmTitle: string;
      readonly archiveConfirmDescription: string;
      readonly restoreConfirmTitle: string;
      readonly restoreConfirmDescription: string;
      readonly archiveSuccess: string;
      readonly restoreSuccess: string;
      readonly archiveError: string;
      readonly archiving: string;
      readonly confirmAction: string;
      readonly cancelAction: string;
    };
  };
};
