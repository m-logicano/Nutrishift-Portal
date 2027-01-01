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
      maritalStatusLabel: 'Marital Status',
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
      otherRiskFactorsLabel: 'Other Clinical Risk Factors',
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
        earlyHungerNotesLabel: 'Early Hunger Notes',
        earlyHungerYes: 'Yes - Experiences early hunger',
        earlyHungerNo: 'No - Normal post-meal satiety',
        earlyHungerUnknown: 'Not specified',
        emotionalEatingLabel: 'Emotional Eating Pattern',
        appetiteTypeLabel: 'Appetite Pattern',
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
        favoriteDrinksLabel: 'Preferred Drinks',
        dislikedFoodsLabel: 'Disliked / Excluded Foods',
        sweetsCravingsLabel: 'Sweets & Dessert Cravings',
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
        weightGainOnsetLabel: 'Weight Gain Onset',
        previousAttemptsLabel: 'Previous Diet Attempts',
        previousDietDurationLabel: 'Previous Diet Duration',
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
        familyAverageWeightLabel: 'Family Average Weight (kg)',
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
    edit: {
      editButton: 'Edit',
      editPatientQuickAction: 'Edit Data',
      saveButton: 'Save Changes',
      savingButton: 'Saving...',
      cancelButton: 'Cancel',
      refreshAndRetry: 'Reload Latest Data',
      savedSuccess: 'Patient data updated successfully.',
      noChangesNotice: 'No changes detected.',
      identityDialog: {
        title: 'Edit Patient Identity & Contact',
        subtitle: 'Update personal identity, contact number, residence country, and profile metadata.',
        fullNameLabel: 'Full Name',
        fullNamePlaceholder: 'Enter full patient name...',
        statusLabel: 'Patient Status',
        statusActive: 'Active',
        statusDisabled: 'Disabled',
        countryPlaceholder: 'Select country...',
        maritalStatusPlaceholder: 'Select marital status...',
        referralSourcePlaceholder: 'Select referral source...',
        occupationPlaceholder: 'e.g., Software Engineer, Teacher...',
        otherSexNotice: 'This record currently uses "Other" for gender. Selecting Male or Female will update it.',
        unrecordedSexOption: 'Not recorded',
        emailLabel: 'Portal Email / Google Login',
        emailPlaceholder: 'name@gmail.com',
        emailSyntheticNotice:
          'Currently using a temporary auto-generated email. Enter the patient\'s real Gmail to enable Google Sign-In directly (no password required).',
        emailEditHint:
          'Replacing this email links Google Sign-In directly without forcing a password reset.',
        emailConflictMergeCta: 'Open Account Merge Tool',
        emailReadOnlyHint: 'Portal email is managed by clinic managers via Edit Identity or Provision Portal Account.',
      },
      insuranceDialog: {
        title: 'Edit Medical Insurance',
        subtitle: 'Manage insurance payor, plan tier, policy details, or switch to self-pay.',
        selfPayToggleLabel: 'Self-Pay Patient (No Insurance)',
        selfPayToggleHint: 'Clears insurance company, plan, policy number, member code, and expiry date.',
        companyPlaceholder: 'Select insurance company...',
        planPlaceholder: 'Select insurance plan...',
        planSelectCompanyFirst: 'Select an insurance company first',
        policyNoPlaceholder: 'e.g., POL-998877',
        codePlaceholder: 'e.g., MEM-5544',
      },
      clinicalDialog: {
        title: 'Edit Clinical Background',
        subtitle: 'Update medical safety alerts, practitioner assignment, allergies, and clinical history.',
        practitionerPlaceholder: 'Select primary practitioner...',
        bloodGroupPlaceholder: 'Select blood group...',
        targetWeightPlaceholder: 'e.g., 68',
        conditionTagsPlaceholder: 'Comma-separated tags (e.g., PCOS, IBS, Insulin Resistance)',
        conditionTagsHint: 'Separate multiple clinical condition tags with commas.',
        allergiesSafetyHint: 'Updating allergies immediately updates the persistent red safety banner at the top of the chart.',
        allergiesPlaceholder: 'List drug, food, or environmental allergies...',
        medicalHistoryPlaceholder: 'Chronic conditions, diagnoses, and medical notes...',
        medicationsPlaceholder: 'Current prescriptions, OTC drugs, and supplements...',
        surgicalHistoryPlaceholder: 'Prior surgeries and dates...',
        smokingPlaceholder: 'e.g., Non-smoker, Former smoker, 10 cigarettes/day...',
        otherRiskFactorsPlaceholder: 'Additional metabolic or lifestyle risk factors...',
      },
      nutritionDialog: {
        subtitle: 'Update structured clinical nutrition profile fields; clinical guidance recalculates automatically on save.',
        breadlessMealsPlaceholder: 'Comma-separated meals (e.g., Breakfast, Dinner)',
        breadlessMealsHint: 'Separate meals with commas.',
        selectPlaceholder: 'Not specified',
      },
      maritalStatuses: {
        Single: 'Single',
        Married: 'Married',
        Divorced: 'Divorced',
        Widowed: 'Widowed',
      },
      referralSources: {
        'زيارة مباشرة (Walk-in)': 'Walk-in Visit',
        'ترشيح من مريض سابق': 'Referred by Existing Patient',
        'إعلان فيسبوك / انستجرام': 'Facebook / Instagram Ad',
        'تحويل طبيب آخر': 'Doctor Referral',
        'تأمين صحي / تعاقد شركة': 'Insurance / Corporate Contract',
        'جوجل ماب / الموقع': 'Google Maps / Website',
      },
      errors: {
        unauthorized: 'You do not have permission to edit this section of the patient record.',
        statusForbidden: 'Only clinic managers or administrators can change patient account status.',
        conflict: 'This patient record was modified by another user since you opened it. Reload the latest data before saving.',
        notFound: 'Patient record was not found in ERPNext.',
        genericSaveError: 'Unable to save patient changes. Please check the highlighted fields and try again.',
        nameRequired: 'Patient name must be at least 2 characters.',
        nameTooLong: 'Patient name cannot exceed 120 characters.',
        invalidEmail: 'Please enter a valid email address.',
        invalidPhone: 'Please enter a valid phone number.',
        invalidDob: 'Date of birth must be a valid past date.',
        invalidExpiryDate: 'Insurance expiry must be a valid date (DD/MM/YYYY).',
        insuranceCompanyRequired: 'Select an insurance company or enable Self-Pay.',
        invalidNumber: 'Please enter a valid number within the allowed range.',
        textTooLong: 'Text exceeds the maximum allowed length.',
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
      allSources: 'All Sources',
      allStatuses: 'All Statuses',
      sources: {
        clinic: 'From Clinic',
        patient: 'Uploaded by Patient',
      },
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
        takePhotoButton: 'Take Photo',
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
        actions: 'Actions',
      },
      cmUnit: 'cm',
      waistLabels: {
        mid: 'Mid:',
        upper: 'U:',
        lower: 'L:',
      },
      statusBadges: {
        draft: 'Draft',
        submitted: 'Submitted',
        cancelled: 'Cancelled',
        inbodySynced: 'InBody Synced',
        hasNotes: 'Notes',
      },
      actions: {
        view: 'View details',
        edit: 'Edit vitals',
        delete: 'Delete vitals',
        lockedTooltip: 'This record is submitted or cancelled in ERPNext and cannot be edited or deleted.',
      },
      detailDialog: {
        title: 'Vital Signs Details',
        subtitle: 'Complete anthropometric, medical telemetry, and calculated clinical metrics',
        recordIdLabel: 'Record ID',
        recordedAtLabel: 'Recorded Date & Time',
        recordedByLabel: 'Recorded By',
        appointmentLabel: 'Linked Appointment',
        noAppointment: 'Standalone reading (no linked appointment)',
        sourceLabel: 'Source',
        sectionAnthropometrics: 'Anthropometrics',
        sectionWaist: 'Abdominal Circumferences',
        sectionMedical: 'Medical Vital Signs',
        sectionNotes: 'Clinical Notes',
        sectionMeta: 'Record Metadata',
        whtrLabel: 'Waist-to-Height Ratio (WHtR)',
        visceralRiskLabel: 'Visceral Risk',
        weightLabel: 'Weight',
        heightLabel: 'Height',
        bmiLabel: 'Body Mass Index (BMI)',
        upperWaistLabel: 'Upper Abdomen',
        midWaistLabel: 'Mid Abdomen',
        lowerWaistLabel: 'Lower Abdomen',
        bpLabel: 'Blood Pressure',
        pulseLabel: 'Heart Rate (HR)',
        spo2Label: 'O₂ Saturation (SpO₂)',
        respiratoryRateLabel: 'Respiratory Rate (RR)',
        temperatureLabel: 'Temperature',
        rbsLabel: 'Random Blood Sugar (RBS)',
        inbodyAttachmentLabel: 'InBody Report URL',
        openInbodyLink: 'Open Report',
        inbodySyncNotice: 'This vital signs record was synced from an InBody report. Please review carefully before editing or deleting.',
        noNotes: 'No clinical notes recorded.',
        closeBtn: 'Close',
        editBtn: 'Edit',
        deleteBtn: 'Delete',
        riskLabels: {
          Normal: 'Normal',
          Elevated: 'Elevated Risk',
          'High Risk': 'High Visceral Risk',
        },
        sourceLabels: {
          'physical-clinic': 'Physical Clinic',
          'online-care': 'Online Care',
          inbody_scan: 'InBody Scan',
        },
      },
      deleteDialog: {
        title: 'Delete Vital Signs Record',
        subtitle: 'This reading will be permanently deleted from the patient record in ERPNext.',
        warningBanner: 'This action cannot be undone.',
        inbodyWarning: 'Warning: This reading was synced from an InBody report. Deleting it here will not delete the original InBody report.',
        recordIdLabel: 'Record ID',
        dateLabel: 'Date',
        weightLabel: 'Weight',
        confirmBtn: 'Delete Permanently',
        deletingBtn: 'Deleting...',
        cancelBtn: 'Cancel',
      },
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
      ledgerSubtitle: 'Submitted clinical forms, timeline progress, and summaries',
      dispatchesTitle: 'Pre-Visit Assessment Dispatches',
      dispatchesSubtitle: 'WhatsApp and email link dispatch status and delivery attempts',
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
  lifecycle: {
    actions: {
      deleteTooltip: 'Delete patient record',
      deleteAria: (name: string): string => `Delete patient ${name}`,
      deactivateTooltip: 'Deactivate account',
      deactivateAria: (name: string): string => `Deactivate account for ${name}`,
      reactivateTooltip: 'Reactivate account',
      reactivateAria: (name: string): string => `Reactivate account for ${name}`,
      bookDisabledTooltip: 'Cannot book for a disabled account',
      headerDeactivate: 'Deactivate Account',
      headerReactivate: 'Reactivate Account',
    },
    deleteDialog: {
      title: 'Delete Patient Record',
      subtitle: 'Permanent deletion is only allowed when zero clinical or financial records exist.',
      loadingPreflight: 'Checking linked clinical, local, and billing records...',
      preflightError: 'Failed to inspect linked records. Please try again.',
      warningBanner: 'This action permanently deletes the ERPNext Patient record and cannot be undone.',
      confirmLabel: 'Type the Patient ID to confirm deletion:',
      confirmButton: 'Permanently Delete',
      deletingButton: 'Deleting...',
      cancelButton: 'Cancel',
      linkedTitle: 'Cannot Delete — Linked Records Found',
      linkedDescription: 'This patient has existing clinical or assessment history. Deactivating the account preserves all medical records while blocking logins and new bookings.',
      deactivateInsteadButton: 'Deactivate Account Instead',
      breakdown: {
        assessments: (n: number): string => `Assessments / Dispatches: ${n}`,
        inbodyAndReports: (n: number): string => `InBody / Service Reports: ${n}`,
        investigations: (n: number): string => `Lab / Imaging Records: ${n}`,
        externalLinks: (n: number): string => `External / Telegram Links: ${n}`,
      },
      successMessage: 'Patient record deleted permanently.',
    },
    deactivateDialog: {
      deactivateTitle: 'Deactivate Patient Account',
      deactivateSubtitle: 'Blocks portal login, revokes active sessions, and prevents new bookings while keeping clinical history intact.',
      reactivateTitle: 'Reactivate Patient Account',
      reactivateSubtitle: 'Restores clinic status, linked portal login, and active booking eligibility.',
      loadingPreflight: 'Checking family links, portal login, and active subscriptions...',
      preflightError: 'Failed to load account status details. Please try again.',
      familyNotice: (activeCount: number): string =>
        `Family Account Protection: ${activeCount} other active patient(s) share this Customer billing account. The shared Customer will remain active.`,
      sharedEmailNotice: 'This portal login email is shared with another active family member and will NOT be disabled.',
      staffConflictNotice: 'This email belongs to a clinic staff account and will NOT be modified.',
      subscriptionWarning: (tier: string, expiresAt: string | null): string =>
        `Active Subscription Warning: Customer has an active "${tier.toUpperCase()}" plan${expiresAt ? ` (expires ${expiresAt})` : ''}.`,
      upcomingAppointmentsWarning: (count: number): string =>
        `This patient has ${count} upcoming open appointment(s). They will NOT be auto-cancelled.`,
      reasonLabel: 'Reason (optional, saved to audit log)',
      reasonPlaceholder: 'e.g., Duplicate account, patient requested closure...',
      disablePortalLoginLabel: 'Disable linked portal login (recommended)',
      disableCustomerLabel: 'Disable ERPNext Customer if no active family members remain',
      reactivatePortalLoginLabel: 'Re-enable linked portal login',
      reactivateCustomerLabel: 'Re-enable linked ERPNext Customer account',
      deactivateButton: 'Deactivate Account',
      reactivateButton: 'Reactivate Account',
      submittingButton: 'Updating...',
      cancelButton: 'Cancel',
      retryButton: 'Retry Failed Steps',
      partialFailureBanner: 'Some targets failed to update. Review the status below and retry safely.',
      targets: {
        sessionRevocation: 'Active Sessions',
        portalUser: 'Portal Login',
        patient: 'Patient Record',
        customer: 'Customer Account',
      },
      statuses: {
        succeeded: 'Updated',
        skipped: 'Skipped',
        failed: 'Failed',
      },
      successDeactivated: 'Account deactivated successfully.',
      successReactivated: 'Account reactivated successfully.',
    },
    errors: {
      unauthorized: 'You do not have permission to perform this action.',
      impersonating: 'This action is blocked while impersonating another staff member.',
      validation: 'Invalid request data. Please check the form and try again.',
      notFound: 'Patient record was not found in ERPNext.',
      conflict: 'This patient record was modified by another user. Please refresh and try again.',
      hasLinkedRecords: 'Cannot delete patient because linked clinical or financial records exist.',
      unexpected: 'An unexpected error occurred. Please try again.',
    },
  },
  hoverPreview: {
    profileTitleWithName: (name: string): string => `View medical profile: ${name}`,
    profileTitleWithId: (id: string): string => `View medical profile: ${id}`,
    profileTitleWithContact: (name: string, contact: string): string =>
      `View medical profile: ${name} (${contact})`,
    noContactRecorded: 'No phone or email recorded',
    loadingContact: 'Loading contact info...',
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
      readonly maritalStatusLabel: string;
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
      readonly otherRiskFactorsLabel: string;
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
        readonly earlyHungerNotesLabel: string;
        readonly earlyHungerYes: string;
        readonly earlyHungerNo: string;
        readonly earlyHungerUnknown: string;
        readonly emotionalEatingLabel: string;
        readonly appetiteTypeLabel: string;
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
        readonly favoriteDrinksLabel: string;
        readonly dislikedFoodsLabel: string;
        readonly sweetsCravingsLabel: string;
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
        readonly weightGainOnsetLabel: string;
        readonly previousAttemptsLabel: string;
        readonly previousDietDurationLabel: string;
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
        readonly familyAverageWeightLabel: string;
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
    readonly edit: {
      readonly editButton: string;
      readonly editPatientQuickAction: string;
      readonly saveButton: string;
      readonly savingButton: string;
      readonly cancelButton: string;
      readonly refreshAndRetry: string;
      readonly savedSuccess: string;
      readonly noChangesNotice: string;
      readonly identityDialog: {
        readonly title: string;
        readonly subtitle: string;
        readonly fullNameLabel: string;
        readonly fullNamePlaceholder: string;
        readonly statusLabel: string;
        readonly statusActive: string;
        readonly statusDisabled: string;
        readonly countryPlaceholder: string;
        readonly maritalStatusPlaceholder: string;
        readonly referralSourcePlaceholder: string;
        readonly occupationPlaceholder: string;
        readonly otherSexNotice: string;
        readonly unrecordedSexOption: string;
        readonly emailLabel: string;
        readonly emailPlaceholder: string;
        readonly emailSyntheticNotice: string;
        readonly emailEditHint: string;
        readonly emailConflictMergeCta: string;
        readonly emailReadOnlyHint: string;
      };
      readonly insuranceDialog: {
        readonly title: string;
        readonly subtitle: string;
        readonly selfPayToggleLabel: string;
        readonly selfPayToggleHint: string;
        readonly companyPlaceholder: string;
        readonly planPlaceholder: string;
        readonly planSelectCompanyFirst: string;
        readonly policyNoPlaceholder: string;
        readonly codePlaceholder: string;
      };
      readonly clinicalDialog: {
        readonly title: string;
        readonly subtitle: string;
        readonly practitionerPlaceholder: string;
        readonly bloodGroupPlaceholder: string;
        readonly targetWeightPlaceholder: string;
        readonly conditionTagsPlaceholder: string;
        readonly conditionTagsHint: string;
        readonly allergiesSafetyHint: string;
        readonly allergiesPlaceholder: string;
        readonly medicalHistoryPlaceholder: string;
        readonly medicationsPlaceholder: string;
        readonly surgicalHistoryPlaceholder: string;
        readonly smokingPlaceholder: string;
        readonly otherRiskFactorsPlaceholder: string;
      };
      readonly nutritionDialog: {
        readonly subtitle: string;
        readonly breadlessMealsPlaceholder: string;
        readonly breadlessMealsHint: string;
        readonly selectPlaceholder: string;
      };
      readonly maritalStatuses: Readonly<Record<string, string>>;
      readonly referralSources: Readonly<Record<string, string>>;
      readonly errors: {
        readonly unauthorized: string;
        readonly statusForbidden: string;
        readonly conflict: string;
        readonly notFound: string;
        readonly genericSaveError: string;
        readonly nameRequired: string;
        readonly nameTooLong: string;
        readonly invalidEmail: string;
        readonly invalidPhone: string;
        readonly invalidDob: string;
        readonly invalidExpiryDate: string;
        readonly insuranceCompanyRequired: string;
        readonly invalidNumber: string;
        readonly textTooLong: string;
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
      readonly allSources: string;
      readonly allStatuses: string;
      readonly sources: {
        readonly clinic: string;
        readonly patient: string;
      };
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
        readonly takePhotoButton: string;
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
        readonly actions: string;
      };
      readonly cmUnit: string;
      readonly waistLabels: {
        readonly mid: string;
        readonly upper: string;
        readonly lower: string;
      };
      readonly statusBadges: {
        readonly draft: string;
        readonly submitted: string;
        readonly cancelled: string;
        readonly inbodySynced: string;
        readonly hasNotes: string;
      };
      readonly actions: {
        readonly view: string;
        readonly edit: string;
        readonly delete: string;
        readonly lockedTooltip: string;
      };
      readonly detailDialog: {
        readonly title: string;
        readonly subtitle: string;
        readonly recordIdLabel: string;
        readonly recordedAtLabel: string;
        readonly recordedByLabel: string;
        readonly appointmentLabel: string;
        readonly noAppointment: string;
        readonly sourceLabel: string;
        readonly sectionAnthropometrics: string;
        readonly sectionWaist: string;
        readonly sectionMedical: string;
        readonly sectionNotes: string;
        readonly sectionMeta: string;
        readonly whtrLabel: string;
        readonly visceralRiskLabel: string;
        readonly weightLabel: string;
        readonly heightLabel: string;
        readonly bmiLabel: string;
        readonly upperWaistLabel: string;
        readonly midWaistLabel: string;
        readonly lowerWaistLabel: string;
        readonly bpLabel: string;
        readonly pulseLabel: string;
        readonly spo2Label: string;
        readonly respiratoryRateLabel: string;
        readonly temperatureLabel: string;
        readonly rbsLabel: string;
        readonly inbodyAttachmentLabel: string;
        readonly openInbodyLink: string;
        readonly inbodySyncNotice: string;
        readonly noNotes: string;
        readonly closeBtn: string;
        readonly editBtn: string;
        readonly deleteBtn: string;
        readonly riskLabels: {
          readonly Normal: string;
          readonly Elevated: string;
          readonly 'High Risk': string;
        };
        readonly sourceLabels: {
          readonly 'physical-clinic': string;
          readonly 'online-care': string;
          readonly inbody_scan: string;
        };
      };
      readonly deleteDialog: {
        readonly title: string;
        readonly subtitle: string;
        readonly warningBanner: string;
        readonly inbodyWarning: string;
        readonly recordIdLabel: string;
        readonly dateLabel: string;
        readonly weightLabel: string;
        readonly confirmBtn: string;
        readonly deletingBtn: string;
        readonly cancelBtn: string;
      };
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
      readonly ledgerSubtitle: string;
      readonly dispatchesTitle: string;
      readonly dispatchesSubtitle: string;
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
  readonly lifecycle: {
    readonly actions: {
      readonly deleteTooltip: string;
      readonly deleteAria: (name: string) => string;
      readonly deactivateTooltip: string;
      readonly deactivateAria: (name: string) => string;
      readonly reactivateTooltip: string;
      readonly reactivateAria: (name: string) => string;
      readonly bookDisabledTooltip: string;
      readonly headerDeactivate: string;
      readonly headerReactivate: string;
    };
    readonly deleteDialog: {
      readonly title: string;
      readonly subtitle: string;
      readonly loadingPreflight: string;
      readonly preflightError: string;
      readonly warningBanner: string;
      readonly confirmLabel: string;
      readonly confirmButton: string;
      readonly deletingButton: string;
      readonly cancelButton: string;
      readonly linkedTitle: string;
      readonly linkedDescription: string;
      readonly deactivateInsteadButton: string;
      readonly breakdown: {
        readonly assessments: (n: number) => string;
        readonly inbodyAndReports: (n: number) => string;
        readonly investigations: (n: number) => string;
        readonly externalLinks: (n: number) => string;
      };
      readonly successMessage: string;
    };
    readonly deactivateDialog: {
      readonly deactivateTitle: string;
      readonly deactivateSubtitle: string;
      readonly reactivateTitle: string;
      readonly reactivateSubtitle: string;
      readonly loadingPreflight: string;
      readonly preflightError: string;
      readonly familyNotice: (activeCount: number) => string;
      readonly sharedEmailNotice: string;
      readonly staffConflictNotice: string;
      readonly subscriptionWarning: (tier: string, expiresAt: string | null) => string;
      readonly upcomingAppointmentsWarning: (count: number) => string;
      readonly reasonLabel: string;
      readonly reasonPlaceholder: string;
      readonly disablePortalLoginLabel: string;
      readonly disableCustomerLabel: string;
      readonly reactivatePortalLoginLabel: string;
      readonly reactivateCustomerLabel: string;
      readonly deactivateButton: string;
      readonly reactivateButton: string;
      readonly submittingButton: string;
      readonly cancelButton: string;
      readonly retryButton: string;
      readonly partialFailureBanner: string;
      readonly targets: {
        readonly sessionRevocation: string;
        readonly portalUser: string;
        readonly patient: string;
        readonly customer: string;
      };
      readonly statuses: {
        readonly succeeded: string;
        readonly skipped: string;
        readonly failed: string;
      };
      readonly successDeactivated: string;
      readonly successReactivated: string;
    };
    readonly errors: {
      readonly unauthorized: string;
      readonly impersonating: string;
      readonly validation: string;
      readonly notFound: string;
      readonly conflict: string;
      readonly hasLinkedRecords: string;
      readonly unexpected: string;
    };
  };
  readonly hoverPreview: {
    readonly profileTitleWithName: (name: string) => string;
    readonly profileTitleWithId: (id: string) => string;
    readonly profileTitleWithContact: (name: string, contact: string) => string;
    readonly noContactRecorded: string;
    readonly loadingContact: string;
  };
};
