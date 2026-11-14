import { describe, it, expect } from 'vitest';
import { ERPNEXT_CRM_WORKFLOW_CONFIG } from '@/config/erpnext-crm-workflow';

describe('Lead Status Lifecycle Synchronization (US5)', () => {
  const { initial, postAssessment, converted } = ERPNEXT_CRM_WORKFLOW_CONFIG.leadStatuses;

  it('validates lead status states align with ERPNext standard sales stages', () => {
    // Valid Frappe Lead statuses: Lead, Open, Replied, Opportunity, Quotation, Lost Quotation, Interested, Converted, Do Not Contact
    const validERPNextStatuses = [
      'Lead',
      'Open',
      'Replied',
      'Opportunity',
      'Quotation',
      'Lost Quotation',
      'Interested',
      'Converted',
      'Do Not Contact',
    ];

    expect(validERPNextStatuses).toContain(initial);
    expect(validERPNextStatuses).toContain(postAssessment);
    expect(validERPNextStatuses).toContain(converted);
  });

  it('progresses lead lifecycle sequentially across customer journey', () => {
    let currentLeadStatus: string = initial; // Stage 1: Zite registration
    expect(currentLeadStatus).toBe('Lead');

    // Stage 2: Assessment completed on Sheet / Webhook
    currentLeadStatus = postAssessment;
    expect(currentLeadStatus).toBe('Interested');

    // Stage 3: Patient file created in Marley EHR
    currentLeadStatus = converted;
    expect(currentLeadStatus).toBe('Converted');
  });

  it('strictly excludes non-existent status "Qualified" to prevent HTTP 400 Bad Request', () => {
    const deprecatedStatus = 'Qualified';
    expect([initial, postAssessment, converted]).not.toContain(deprecatedStatus);
  });
});
