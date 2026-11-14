/**
 * Referral Center English Localization Copy
 * Location: src/copy/referrals.en.ts
 */

export const REFERRALS_COPY_EN = {
  hubTitle: 'Clinical Referral & Triage Center',
  hubSubtitle: 'Manage cross-facility patient referrals, inbound triage, and closed-loop care reporting',

  nav: {
    outbound: 'Outbound Referrals & Tracking',
    inbound: 'Inbound Triage Workbench',
    directory: 'Network & Facilities Directory',
    analytics: 'SLA Performance & Turnaround',
    dossier: 'Referral Dossier & Timeline',
  },

  scopes: {
    THIS_TENANT: 'Same Clinic / Peer Doctor',
    INTERNAL_NETWORK: 'Internal Network Branch',
    CONTRACTED: 'Contracted Partner Facility',
    KNOWN_EXTERNAL: 'Listed Known Facility',
    EXTERNAL: 'Custom External Entry',
  },

  scopesSub: {
    THIS_TENANT: 'Cross-specialty internal referral',
    INTERNAL_NETWORK: 'Transfer to another branch in group',
    CONTRACTED: 'Vetted partner with agreed service rates',
    KNOWN_EXTERNAL: 'Recognized hospitals and diagnostic centers',
    EXTERNAL: 'Manual entry for non-directory facility',
  },

  statuses: {
    PENDING: 'Pending Triage',
    ACCEPTED: 'Accepted / Pending Booking',
    REJECTED: 'Rejected',
    SCHEDULED: 'Appointment Scheduled',
    ATTENDED: 'Patient Attended',
    CLOSED_LOOP: 'Closed Loop / Report Filed',
    CANCELLED: 'Cancelled',
  },

  urgencies: {
    ROUTINE: 'Routine',
    URGENT: 'Urgent Priority',
    EMERGENCY: 'Emergency (Immediate)',
  },

  facilityTypes: {
    HOSPITAL: 'Hospital',
    CLINIC: 'Polyclinic / Medical Center',
    LAB: 'Clinical Laboratory',
    IMAGING_CENTER: 'Radiology & Diagnostic Imaging',
    SPECIALIST_CENTER: 'Specialized Center',
    EMERGENCY: 'Emergency / Critical Care',
    PHYSIOTHERAPY: 'Physiotherapy & Rehab',
    OTHER: 'Other',
  },

  reasons: {
    EQUIPMENT_DEFICIT: 'Required equipment unavailable',
    SPECIALIST_CONSULTATION: 'Sub-specialist consultation needed',
    ADVANCED_DIAGNOSTICS: 'Advanced diagnostic procedures required',
    SURGICAL_INTERVENTION: 'Surgical or endoscopic procedure needed',
    INTENSIVE_CARE: 'Critical care or ICU monitoring needed',
    SERVICE_UNAVAILABLE: 'Service not offered at current facility',
    PATIENT_REQUEST: 'Patient or family requested transfer',
    SECOND_OPINION: 'Second clinical opinion requested',
    CONTINUED_CARE: 'Continued care closer to patient location',
    OTHER: 'Other clinical reason',
  },

  fields: {
    referralNumber: 'Referral No.',
    patient: 'Patient',
    orderingDoctor: 'Ordering Practitioner',
    destination: 'Destination',
    scope: 'Scope',
    facilityType: 'Facility Type',
    urgency: 'Urgency',
    status: 'Status',
    goal: 'Referral Goal & Mandate',
    notes: 'Clinical Notes',
    specialties: 'Specialties Required',
    preAuth: 'Insurance Pre-Authorization',
    orderedAt: 'Ordered At',
    deadline: 'Response Deadline',
    facilityName: 'Facility Name',
    contact: 'Contact Phone',
    address: 'Address',
    slaEscalated: 'SLA Breached',
  },

  actions: {
    newReferral: 'New Referral',
    accept: 'Accept & Schedule',
    reject: 'Decline Referral',
    schedule: 'Book Appointment',
    closeLoop: 'Attach Report & Close Loop',
    viewDossier: 'View Dossier',
    exportPdf: 'Export PDF',
    filterAll: 'All Statuses',
    searchPlaceholder: 'Search by patient name, phone, or referral number...',
    noSpecialtyRequired: 'No specialty required (Diagnostic services)',
  },

  alerts: {
    createSuccess: 'Referral successfully created and dispatched',
    acceptSuccess: 'Referral accepted, patient routed to scheduling',
    rejectSuccess: 'Referral declined, ordering physician notified',
    closeLoopSuccess: 'Referral closed and findings report archived',
    errorGeneric: 'An unexpected error occurred. Please try again.',
  },
} as const;
