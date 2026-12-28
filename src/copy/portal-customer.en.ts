import type { PortalCustomerCopy } from './portal-customer.ar';

export const PORTAL_CUSTOMER_COPY_EN: PortalCustomerCopy = {
  hero: {
    badge: 'Customer Portal & Digital Services',
    welcomePrefix: 'Welcome,',
    subtitle:
      'Your account is active as a registered Nutrishift customer. Enjoy free books and digital tools, or activate your clinical medical file for free to start recording and tracking your body measurements.',
    customerIdLabel: 'Customer ID:',
  },
  cards: {
    activatePatient: {
      badge: 'Free Tier',
      title: 'Activate Medical File',
      desc: 'Complete your profile to register your official clinical file in the clinic registry, receive your PAT- medical record ID, and track your measurements for free.',
      cta: 'Activate Medical File Now',
    },
    freeLibrary: {
      badge: 'Free Content',
      title: 'Free Digital Library & Books',
      desc: 'Browse and download nutrition booklets, meal organization charts, and healthy shopping tools for free without any additional credentials.',
      cta: 'Access Free Library',
    },
    bookConsultation: {
      badge: 'Clinical Consultations',
      title: 'Book Clinical Consultation',
      desc: 'Ready to start your therapeutic nutrition journey? Book your session with a certified clinical dietitian and we will send you your personalized clinical assessment link.',
      cta: 'Book Clinical Consultation',
    },
  },
  profileGuidance: {
    badge: 'Clinical File Not Activated',
    title: 'Activate Medical File to Track Measurements & Weight',
    desc: 'Recording weight, waist circumference, and body composition is unlocked once your clinical file is activated. Activate for free in one minute to get your official PAT- medical ID and start logging measurements.',
    cta: 'Activate Medical File for Free',
  },
  store: {
    title: 'Nutrishift Store & Digital Products',
    subtitle: 'Specialized nutrition books, clinical files, tools, and digital products designed by Nutrishift',
    cta: 'Browse Digital Products Store',
    suggestedGuides: {
      sectionTitle: 'Suggested Clinical Guides for Your Journey',
      badge: 'Official Source of Truth',
      title: 'Browse All Clinical Guides & Books on the Main Site',
      desc: 'To keep pricing, releases, and offers synced from a single trusted source, all clinical guides and digital products are hosted directly in the official NutriShift store.',
      cta: 'Visit Guides & Products on Main Site',
    },
  },
  applyPatientDialog: {
    badge: 'Free Certified Medical File',
    title: 'Clinical Medical File Activation',
    description:
      'Complete your personal and residency details to activate your official Nutrishift medical file and begin tracking your body measurements.',
    linkedEmailPrefix: 'Linked email:',
    fullNameLabel: 'Full Name',
    fullNamePlaceholder: 'e.g. Ahmed Mahmoud Ali',
    dobLabel: 'Date of Birth',
    healthGoalsLabel: 'Health Goal or Clinical Conditions (Optional)',
    healthGoalsPlaceholder: 'e.g. Insulin resistance, PCOS, sustainable weight loss...',
    cancelCta: 'Cancel',
    submitCta: 'Confirm & Activate Medical File',
    submittingCta: 'Activating file...',
    missingCustomerIdError: 'Customer account ID is required to activate your medical file.',
    genericValidationError: 'Please review the highlighted fields and try again.',
    genericSubmitError: 'Unable to activate your medical file. Please try again.',
    unexpectedError: 'An unexpected error occurred. Please try again later.',
    nameMinError: 'Full name must be at least 2 characters.',
    goalsMaxError: 'Health goals must not exceed 500 characters.',
    successTitle: 'Your Medical File Is Now Active!',
    successDescription:
      'Your clinical record has been registered at Nutrishift Clinics with your official Medical File ID:',
    successTierNote: 'You have been enrolled in the free baseline tier with body measurement tracking.',
    successCta: 'Enter Medical File & Measurements Hub',
    existingClinicFileTitle: 'You Already Have a Clinic Medical File',
    existingClinicFileDescription:
      'This phone number already matches an existing medical chart at Nutrishift (your appointments and records are safe). Verify ownership via WhatsApp code to link your chart immediately, or contact clinic reception.',
    existingClinicFileFamilyDescription:
      'This phone number is shared by multiple family members on one account. Please contact clinic reception so we connect your email to the exact family member chart.',
    existingClinicFileEmailHint: 'Share this email with the clinic to link your account:',
    otpClaimSendBtn: 'Send WhatsApp Code to Link My File Now',
    otpClaimVerifyBtn: 'Verify Code & Link Medical File',
    otpClaimSuccessTitle: 'Your Medical File Is Now Linked!',
  },
};
