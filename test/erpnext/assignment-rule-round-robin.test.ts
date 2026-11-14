import { describe, it, expect } from 'vitest';
import { ERPNEXT_CRM_WORKFLOW_CONFIG } from '@/config/erpnext-crm-workflow';
import { PatientAssignmentNotificationSchema } from '@/modules/online-care/contracts/online-care.contract';

describe('ERPNext Round Robin Assignment Rule & Notifications (US1)', () => {
  it('has valid assignment rule configuration targeting Patient DocType', () => {
    const config = ERPNEXT_CRM_WORKFLOW_CONFIG.assignmentRule;
    expect(config.name).toBe('Assign Dietitian');
    expect(config.documentType).toBe('Patient');
    expect(config.rule).toBe('Round Robin');
    expect(config.assignCondition).toBe("doc.status == 'Active'");

    // Verifies admin account is excluded and active dietitians are present
    const userEmails = config.dietitians.map((d) => d.user);
    expect(userEmails).toContain('dr.nada.ahmed@nutri-shift.com');
    expect(userEmails).toContain('0101286655@portal.nutri-shift.com');
    expect(userEmails).not.toContain('nutrishift1@gmail.com');
  });

  it('accurately allocates assigned doctor using round-robin simulation', () => {
    const dietitians = ERPNEXT_CRM_WORKFLOW_CONFIG.assignmentRule.dietitians;
    const assignRoundRobin = (index: number) => {
      return dietitians[index % dietitians.length].user;
    };

    expect(assignRoundRobin(0)).toBe('dr.nada.ahmed@nutri-shift.com');
    expect(assignRoundRobin(1)).toBe('0101286655@portal.nutri-shift.com');
    expect(assignRoundRobin(2)).toBe('dr.nada.ahmed@nutri-shift.com');
    expect(assignRoundRobin(3)).toBe('0101286655@portal.nutri-shift.com');
  });

  it('validates notification payload schema and dynamic message interpolation', () => {
    const notificationConfig = ERPNEXT_CRM_WORKFLOW_CONFIG.notification;
    expect(notificationConfig.documentType).toBe('Patient');
    expect(notificationConfig.event).toBe('New');
    expect(notificationConfig.send_to_all_assignees).toBe(1);
    expect(notificationConfig.channel).toBe('Email');

    const sampleNotification = {
      patientId: 'PAT-2026-0001',
      patientName: 'سارة أحمد',
      mobile: '+201012866559',
      assignedDoctorEmail: 'dr.nada.ahmed@nutri-shift.com',
      subscriptionTier: 'vip',
      deskUrl: 'https://erpn.nutri-shift.com/app/patient/PAT-2026-0001',
    };

    const parsed = PatientAssignmentNotificationSchema.parse(sampleNotification);
    expect(parsed.assignedDoctorEmail).toBe('dr.nada.ahmed@nutri-shift.com');
    expect(parsed.patientName).toBe('سارة أحمد');
  });
});
