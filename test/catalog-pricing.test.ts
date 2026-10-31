import { describe, it, expect } from 'vitest';
import { computeEffectivePrice, captureSnapshot } from '../src/modules/catalog/pricing';
import type { CatalogItem, PractitionerOverride } from '../src/modules/catalog/types';

describe('Catalog Pricing Engine', () => {
  const baseItem: CatalogItem = {
    id: 'ITEM-001',
    item_code: 'CONS-STANDARD',
    item_name: 'Standard Clinical Consultation',
    item_group: 'Services',
    description: 'Initial 45-minute nutrition assessment',
    standard_rate_egp: 800,
    standard_rate_usd: 25,
    duration_minutes: 45,
    is_active: true,
    service_type: 'consultation',
    is_subscription_package: false,
  };

  it('should return standard rates when no practitioner override exists', () => {
    const egpResult = computeEffectivePrice(baseItem, undefined, 'EGP');
    expect(egpResult.effectiveRate).toBe(800);
    expect(egpResult.durationMinutes).toBe(45);
    expect(egpResult.hasOverride).toBe(false);

    const usdResult = computeEffectivePrice(baseItem, undefined, 'USD');
    expect(usdResult.effectiveRate).toBe(25);
    expect(usdResult.durationMinutes).toBe(45);
    expect(usdResult.hasOverride).toBe(false);
  });

  it('should apply practitioner override rates and duration when active', () => {
    const override: PractitionerOverride = {
      id: 'OVR-001',
      practitioner_id: 'PRAC-001',
      item_id: 'ITEM-001',
      custom_rate_egp: 1200,
      custom_rate_usd: 40,
      custom_duration_minutes: 60,
    };

    const egpResult = computeEffectivePrice(baseItem, override, 'EGP');
    expect(egpResult.effectiveRate).toBe(1200);
    expect(egpResult.durationMinutes).toBe(60);
    expect(egpResult.hasOverride).toBe(true);

    const usdResult = computeEffectivePrice(baseItem, override, 'USD');
    expect(usdResult.effectiveRate).toBe(40);
    expect(usdResult.durationMinutes).toBe(60);
    expect(usdResult.hasOverride).toBe(true);
  });

  it('should generate an immutable PriceSnapshot object', () => {
    const override: PractitionerOverride = {
      id: 'OVR-001',
      practitioner_id: 'PRAC-001',
      item_id: 'ITEM-001',
      custom_rate_egp: 1200,
      custom_rate_usd: 40,
    };

    const snapshot = captureSnapshot(baseItem, 'PRAC-001', override, 'EGP');
    expect(snapshot.item_id).toBe('ITEM-001');
    expect(snapshot.practitioner_id).toBe('PRAC-001');
    expect(snapshot.currency).toBe('EGP');
    expect(snapshot.applied_amount).toBe(1200);
    expect(snapshot.applied_rate_egp).toBe(1200);
    expect(snapshot.applied_rate_usd).toBe(40);
    expect(snapshot.has_override).toBe(true);
    expect(new Date(snapshot.snapshot_at).getTime()).toBeGreaterThan(0);
  });
});
