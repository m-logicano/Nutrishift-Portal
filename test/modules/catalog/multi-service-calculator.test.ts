import { describe, it, expect } from 'vitest';
import { CatalogError, PackageEntitlementError } from '@/lib/errors';
import {
  calculateMultiServiceDuration,
  resolveEffectiveServiceRate,
  generateMultiServicePriceSnapshot,
} from '@/modules/catalog/domain/multi-service-calculator';
import {
  calculateCompositePackagePrice,
  verifyAndDecrementEntitlement,
} from '@/modules/catalog/domain/package-pricing-engine';
import { resolveMultiServiceDuration } from '@/modules/appointments/domain/duration-resolver';
import { BookAppointmentInputSchema } from '@/modules/appointments/application/book-appointment.action';
import type {
  AppointmentServiceLine,
  CatalogService,
  CompositePackage,
  DoctorCustomization,
  PatientPackageEntitlement,
} from '@/modules/catalog/domain/catalog.types';

describe('Multi-Service Duration & Pricing Engine', () => {
  const mockService1: CatalogService = {
    id: 'srv-consult',
    item_code: 'srv-consult',
    item_name: 'كشف عيادة جديد',
    item_group: 'Services',
    service_type: 'consultation',
    standard_rate_egp: 500,
    standard_rate_usd: 10,
    duration_minutes: 30,
    is_active: true,
    requires_practitioner: true,
    is_billable: true,
  };

  const mockService2: CatalogService = {
    id: 'srv-inbody',
    item_code: 'srv-inbody',
    item_name: 'فحص إنبودي',
    item_group: 'Services',
    service_type: 'inbody_scan',
    standard_rate_egp: 150,
    standard_rate_usd: 3,
    duration_minutes: 10,
    is_active: true,
    requires_practitioner: false,
    is_billable: true,
  };

  const mockAuxiliaryService: CatalogService = {
    id: 'srv-meal-plan',
    item_code: 'srv-meal-plan',
    item_name: 'جدول حمية غذائية',
    item_group: 'Services',
    service_type: 'auxiliary',
    standard_rate_egp: 100,
    standard_rate_usd: 2,
    duration_minutes: 0,
    is_active: true,
    requires_practitioner: false,
    is_billable: true,
  };

  it('(1) duration sum with positive durations', () => {
    const lines: AppointmentServiceLine[] = [
      {
        service_id: 'srv-consult',
        service_name: 'كشف عيادة جديد',
        quantity: 1,
        unit_rate_egp: 500,
        unit_duration_minutes: 30,
        total_duration_minutes: 30,
        is_primary: true,
      },
      {
        service_id: 'srv-inbody',
        service_name: 'فحص إنبودي',
        quantity: 1,
        unit_rate_egp: 150,
        unit_duration_minutes: 10,
        total_duration_minutes: 10,
        is_primary: false,
      },
    ];

    expect(calculateMultiServiceDuration(lines)).toBe(40);
  });

  it('(2) 0-min auxiliary line contributes 0 to total', () => {
    const lines: AppointmentServiceLine[] = [
      {
        service_id: 'srv-consult',
        service_name: 'كشف عيادة جديد',
        quantity: 1,
        unit_rate_egp: 500,
        unit_duration_minutes: 30,
        total_duration_minutes: 30,
        is_primary: true,
      },
      {
        service_id: 'srv-meal-plan',
        service_name: 'جدول حمية غذائية',
        quantity: 1,
        unit_rate_egp: 100,
        unit_duration_minutes: 0,
        total_duration_minutes: 0,
        is_primary: false,
      },
    ];

    expect(calculateMultiServiceDuration(lines)).toBe(30);
    expect(resolveEffectiveServiceRate(mockAuxiliaryService, undefined, 'EGP')).toBe(100);
  });

  it('(3) negative duration throws CatalogError', () => {
    const lines: AppointmentServiceLine[] = [
      {
        service_id: 'srv-consult',
        service_name: 'كشف',
        quantity: 1,
        unit_rate_egp: 500,
        unit_duration_minutes: -10,
        total_duration_minutes: -10,
        is_primary: true,
      },
    ];

    expect(() => calculateMultiServiceDuration(lines)).toThrowError(CatalogError);
  });

  it('(4) doctor override rate takes precedence over catalog rate', () => {
    const override: DoctorCustomization['service_overrides'][string] = {
      custom_rate_egp: 650,
      custom_duration_minutes: 45,
      is_available: true,
    };

    const rate = resolveEffectiveServiceRate(mockService1, override, 'EGP');
    expect(rate).toBe(650);

    const defaultRate = resolveEffectiveServiceRate(mockService1, undefined, 'EGP');
    expect(defaultRate).toBe(500);
  });

  it('(5) snapshot total_duration_minutes equals sum of all line durations', () => {
    const lines: AppointmentServiceLine[] = [
      {
        service_id: 'srv-consult',
        service_name: 'كشف عيادة جديد',
        quantity: 1,
        unit_rate_egp: 600,
        unit_duration_minutes: 30,
        total_duration_minutes: 30,
        is_primary: true,
      },
      {
        service_id: 'srv-inbody',
        service_name: 'فحص إنبودي',
        quantity: 1,
        unit_rate_egp: 150,
        unit_duration_minutes: 15,
        total_duration_minutes: 15,
        is_primary: false,
      },
      {
        service_id: 'srv-meal-plan',
        service_name: 'جدول حمية غذائية',
        quantity: 1,
        unit_rate_egp: 100,
        unit_duration_minutes: 0,
        total_duration_minutes: 0,
        is_primary: false,
      },
    ];

    const snapshot = generateMultiServicePriceSnapshot({
      practitionerId: 'doc-mahmoud',
      appointmentDate: '2026-11-10',
      slotStartTime: '10:00',
      lines,
      currency: 'EGP',
      hasOverrides: true,
    });

    expect(snapshot.total_duration_minutes).toBe(45);
    expect(snapshot.total_amount_egp).toBe(850);
  });

  it('(6) package discount_percentage pricing produces correct final price', () => {
    const pkg: CompositePackage = {
      id: 'pkg-weight-loss',
      package_name: 'باقة خسارة الوزن',
      validity_days: 60,
      pricing_mode: 'discount_percentage',
      discount_percentage: 20,
      package_rate_egp: 0,
      package_rate_usd: 0,
      is_active: true,
      items: [
        {
          service_id: 'srv-consult',
          service_name: 'كشف',
          quantity: 2,
          unit_duration_minutes: 30,
        },
        {
          service_id: 'srv-inbody',
          service_name: 'إنبودي',
          quantity: 2,
          unit_duration_minutes: 10,
        },
      ],
    };

    // Base: 2*500 + 2*150 = 1000 + 300 = 1300 EGP. 20% discount = 1040 EGP.
    const { baseValueEgp, finalPriceEgp } = calculateCompositePackagePrice(pkg, [
      mockService1,
      mockService2,
    ]);

    expect(baseValueEgp).toBe(1300);
    expect(finalPriceEgp).toBe(1040);
  });

  it('(7) verifyAndDecrementEntitlement throws PackageEntitlementError when quota insufficient', () => {
    const entitlement: PatientPackageEntitlement = {
      id: 'ent-123',
      patient_id: 'pat-1',
      package_id: 'pkg-1',
      package_name: 'باقة المتابعة',
      purchased_at: '2026-11-01',
      expires_at: '2026-12-31',
      initial_quotas: { 'srv-consult': 2 },
      remaining_quotas: { 'srv-consult': 1 },
      status: 'active',
    };

    const requestedLines: AppointmentServiceLine[] = [
      {
        service_id: 'srv-consult',
        service_name: 'كشف',
        quantity: 2, // Only 1 remaining!
        unit_rate_egp: 0,
        unit_duration_minutes: 30,
        total_duration_minutes: 60,
        is_primary: true,
      },
    ];

    expect(() =>
      verifyAndDecrementEntitlement(entitlement, requestedLines, '2026-11-03')
    ).toThrowError(PackageEntitlementError);
  });

  it('(8) entitlement status transitions to exhausted when all quotas reach 0', () => {
    const entitlement: PatientPackageEntitlement = {
      id: 'ent-123',
      patient_id: 'pat-1',
      package_id: 'pkg-1',
      package_name: 'باقة المتابعة',
      purchased_at: '2026-11-01',
      expires_at: '2026-12-31',
      initial_quotas: { 'srv-consult': 1, 'srv-inbody': 1 },
      remaining_quotas: { 'srv-consult': 1, 'srv-inbody': 0 },
      status: 'active',
    };

    const requestedLines: AppointmentServiceLine[] = [
      {
        service_id: 'srv-consult',
        service_name: 'كشف',
        quantity: 1,
        unit_rate_egp: 0,
        unit_duration_minutes: 30,
        total_duration_minutes: 30,
        is_primary: true,
      },
    ];

    const updated = verifyAndDecrementEntitlement(entitlement, requestedLines, '2026-11-03');
    expect(updated.remaining_quotas['srv-consult']).toBe(0);
    expect(updated.status).toBe('exhausted');
  });

  it('(9) resolveMultiServiceDuration applies doctor custom duration overrides', () => {
    const services = [mockService1, mockService2, mockAuxiliaryService];
    const lines = [
      { service_id: 'srv-consult', quantity: 1, is_primary: true },
      { service_id: 'srv-inbody', quantity: 1, is_primary: false },
      { service_id: 'srv-meal-plan', quantity: 1, is_primary: false },
    ];
    const doctorOverrides = {
      'srv-consult': { custom_duration_minutes: 45, is_available: true },
    };

    // 45m (overridden consult) + 10m (inbody default) + 0m (auxiliary) = 55m
    const totalDuration = resolveMultiServiceDuration(services, lines, doctorOverrides);
    expect(totalDuration).toBe(55);
  });

  it('(10) BookAppointmentInputSchema validates both multi-service array and legacy catalogItemId', () => {
    const validMulti = {
      practitionerId: 'dr-nada',
      services: [
        { service_id: 'srv-consult', quantity: 1, is_primary: true },
        { service_id: 'srv-inbody', quantity: 1, is_primary: false },
      ],
      appointmentDate: '2026-11-10',
      slotStartTime: '10:00',
    };
    expect(BookAppointmentInputSchema.parse(validMulti).services).toHaveLength(2);

    const validLegacy = {
      practitionerId: 'dr-nada',
      catalogItemId: 'srv-consult',
      appointmentDate: '2026-11-10',
      slotStartTime: '10:00',
    };
    expect(BookAppointmentInputSchema.parse(validLegacy).catalogItemId).toBe('srv-consult');

    const invalid = {
      practitionerId: 'dr-nada',
      appointmentDate: '2026-11-10',
      slotStartTime: '10:00',
    };
    expect(() => BookAppointmentInputSchema.parse(invalid)).toThrow();
  });
});
