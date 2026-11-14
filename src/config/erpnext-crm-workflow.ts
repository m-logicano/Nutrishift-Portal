/**
 * Centralized Configuration for ERPNext Healthcare CRM & Marley Workflow
 * Aligns with Constitution Principle II (No Hardcoded Values inline)
 */

export const ERPNEXT_CRM_WORKFLOW_CONFIG = {
  assignmentRule: {
    name: 'Assign Dietitian',
    documentType: 'Patient',
    rule: 'Round Robin' as const,
    assignCondition: "doc.status == 'Active'",
    description: 'Auto-assign new active Patients to clinical nutrition dietitians using round-robin.',
    dietitians: [
      { user: 'dr.nada.ahmed@nutri-shift.com' },
      { user: '0101286655@portal.nutri-shift.com' },
    ],
  },

  workflow: {
    workflowName: 'Online Nutrition Patient Lifecycle',
    documentType: 'Patient',
    isActive: 1,
    sendEmailAlert: 1,
    allowedRole: 'Physician',
    states: [
      { state: 'New', docStatus: 0 },
      { state: 'Intake Sent', docStatus: 0 },
      { state: 'Under Follow-up', docStatus: 0 },
      { state: 'Graduated', docStatus: 0 },
      { state: 'Paused', docStatus: 0 },
    ],
    transitions: [
      {
        state: 'New',
        action: 'Start Intake',
        nextState: 'Intake Sent',
      },
      {
        state: 'Intake Sent',
        action: 'Begin Follow-up',
        nextState: 'Under Follow-up',
      },
      {
        state: 'Under Follow-up',
        action: 'Graduate',
        nextState: 'Graduated',
      },
      {
        state: 'Under Follow-up',
        action: 'Pause',
        nextState: 'Paused',
      },
      {
        state: 'Paused',
        action: 'Resume',
        nextState: 'Under Follow-up',
      },
    ],
  },

  notification: {
    name: 'New Patient Assigned',
    documentType: 'Patient',
    event: 'New' as const,
    channel: 'Email' as const,
    subject: '🏥 New Patient Assigned: {{ doc.patient_name }}',
    message: [
      'A new patient <b>{{ doc.patient_name }}</b> ({{ doc.mobile }}) has been assigned to you for online nutrition follow-up.',
      '',
      'Subscription Tier: {{ doc.custom_subscription_tier or "Standard" }}',
      '',
      '<a href="https://erpn.nutri-shift.com/app/patient/{{ doc.name }}">Open Patient File →</a>',
    ].join('\n'),
    send_to_all_assignees: 1,
    enabled: 1,
  },

  customFields: {
    intakeHash: {
      dt: 'Patient',
      fieldname: 'custom_intake_hash',
      fieldtype: 'Data',
      label: 'Intake Dedup Hash',
      unique: 1,
      hidden: 1,
      insert_after: 'mobile',
    },
  },

  leadStatuses: {
    initial: 'Lead',
    postAssessment: 'Interested',
    converted: 'Converted',
  },
} as const;
