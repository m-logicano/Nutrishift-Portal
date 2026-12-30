import { describe, it, expect, vi, beforeEach } from 'vitest';

const { listTemplatesMock } = vi.hoisted(() => ({
  listTemplatesMock: vi.fn(),
}));

vi.mock('./message-template.service', () => ({
  messageTemplateService: {
    listTemplates: listTemplatesMock,
  },
}));

vi.mock('@/config/communications', () => ({
  getRequiredDefaultTenantId: () => 'nutrishift',
}));

import { loadPortalInboundTemplates } from './portal-inbound-templates.service';

describe('loadPortalInboundTemplates', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('queries strictly active inbound_patient_to_clinic templates and maps all 4 portal keys', async () => {
    listTemplatesMock.mockResolvedValue([
      {
        id: 'mtpl_1',
        templateKey: 'portal.booking_wa_confirm',
        bodyAr: 'تأكيد حجز {{patientName}}',
        bodyEn: 'Booking confirm {{patientName}}',
        version: 2,
      },
      {
        id: 'mtpl_2',
        templateKey: 'portal.booking_wa_receipt',
        bodyAr: 'إيصال {{bookingCode}}',
        bodyEn: 'Receipt {{bookingCode}}',
        version: 1,
      },
      {
        id: 'mtpl_3',
        templateKey: 'portal.manual_payment_wa',
        bodyAr: 'دفع {{amount}}',
        bodyEn: 'Payment {{amount}}',
        version: 3,
      },
      {
        id: 'mtpl_4',
        templateKey: 'portal.support_wa',
        bodyAr: 'أهلاً {{clinicName}}',
        bodyEn: 'Hello {{clinicName}}',
        version: 1,
      },
      {
        id: 'mtpl_custom_without_key',
        templateKey: null,
        bodyAr: 'Custom without key',
        bodyEn: 'Custom without key',
        version: 1,
      },
    ]);

    const result = await loadPortalInboundTemplates('nutrishift');

    expect(listTemplatesMock).toHaveBeenCalledWith('nutrishift', {
      activeOnly: true,
      direction: 'inbound_patient_to_clinic',
    });

    expect(Object.keys(result).sort()).toEqual([
      'portal.booking_wa_confirm',
      'portal.booking_wa_receipt',
      'portal.manual_payment_wa',
      'portal.support_wa',
    ]);
    expect(result['portal.booking_wa_confirm']).toEqual({
      bodyAr: 'تأكيد حجز {{patientName}}',
      bodyEn: 'Booking confirm {{patientName}}',
      version: 2,
    });
    expect(result['auth.whatsapp_otp']).toBeUndefined();
  });

  it('defaults to the configured tenant when tenantId is omitted', async () => {
    listTemplatesMock.mockResolvedValue([]);
    await loadPortalInboundTemplates();

    expect(listTemplatesMock).toHaveBeenCalledWith('nutrishift', {
      activeOnly: true,
      direction: 'inbound_patient_to_clinic',
    });
  });
});
