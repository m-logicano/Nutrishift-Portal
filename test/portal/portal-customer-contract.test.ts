import { describe, it, expect } from 'vitest';
import { CustomerHubStateSchema, CustomerActionIntentSchema } from '@/../specs/076-portal-unified-customer-experience/contracts/portal-customer.contract';

describe('Portal Customer Contracts', () => {
  it('validates a valid CustomerHubState', () => {
    const valid = {
      isCustomer: true,
      customerId: 'CUST-2026-001',
      userName: 'أحمد محمود',
      userEmail: 'ahmed@example.com',
    };

    const res = CustomerHubStateSchema.safeParse(valid);
    expect(res.success).toBe(true);
  });

  it('provides default customer name if omitted', () => {
    const input = {
      isCustomer: true,
    };

    const res = CustomerHubStateSchema.safeParse(input);
    expect(res.success).toBe(true);
    if (res.success) {
      expect(res.data.userName).toBe('عزيزنا المشترك');
    }
  });

  it('validates customer action intents', () => {
    const openPatient = CustomerActionIntentSchema.safeParse({
      type: 'open_patient_dialog',
      customerId: 'CUST-001',
    });
    expect(openPatient.success).toBe(true);

    const accessLibrary = CustomerActionIntentSchema.safeParse({
      type: 'access_library',
    });
    expect(accessLibrary.success).toBe(true);

    const bookConsultation = CustomerActionIntentSchema.safeParse({
      type: 'book_consultation',
      source: 'customer_hub',
    });
    expect(bookConsultation.success).toBe(true);
  });
});
