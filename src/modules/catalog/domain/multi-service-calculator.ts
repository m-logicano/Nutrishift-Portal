import { CatalogError } from '@/lib/errors';
import type { BookingChannel, BookingMode } from '@/config/appointments';
import type {
  AppointmentServiceLine,
  CatalogService,
  DoctorCustomization,
  MultiServicePriceSnapshot,
} from './catalog.types';
import { MultiServicePriceSnapshotSchema } from './catalog.types';

/**
 * Calculates total appointment duration summing all service line durations.
 * 0-min auxiliary items contribute 0 without blocking. Throws if any duration is negative.
 */
export function calculateMultiServiceDuration(lines: AppointmentServiceLine[]): number {
  return lines.reduce((total, line) => {
    if (line.unit_duration_minutes < 0) {
      throw new CatalogError(line.service_id, 'Service line duration cannot be negative');
    }
    return total + line.unit_duration_minutes * line.quantity;
  }, 0);
}

/**
 * Resolves the effective rate for a service considering practitioner overrides and currency.
 */
export function resolveEffectiveServiceRate(
  service: CatalogService,
  override: DoctorCustomization['service_overrides'][string] | undefined,
  currency: 'EGP' | 'USD' = 'EGP'
): number {
  const isEgp = currency === 'EGP';

  if (override && override.is_available !== false) {
    const customRate = isEgp ? override.custom_rate_egp : override.custom_rate_usd;
    if (customRate !== undefined && customRate !== null) {
      return customRate;
    }
  }

  const standardRate = isEgp ? service.standard_rate_egp : service.standard_rate_usd;
  if (standardRate === undefined || standardRate === null) {
    throw new CatalogError(service.id, `Standard rate missing for currency ${currency}`);
  }

  return standardRate;
}

/**
 * Generates an immutable MultiServicePriceSnapshot locking in rates, durations, and practitioner overrides.
 */
export function generateMultiServicePriceSnapshot(params: {
  practitionerId: string;
  appointmentDate: string;
  slotStartTime: string;
  lines: AppointmentServiceLine[];
  currency?: 'EGP' | 'USD';
  hasOverrides?: boolean;
  packageSubscriptionId?: string;
  fxRateEgpToUsd?: number;
  bookingMode?: BookingMode;
  periodIndex?: number;
  periodName?: string;
  sequentialTurnNumber?: number;
  bookingChannel?: BookingChannel;
}): MultiServicePriceSnapshot {
  const currency = params.currency || 'EGP';
  const fxRate = params.fxRateEgpToUsd && params.fxRateEgpToUsd > 0 ? params.fxRateEgpToUsd : 50;

  const totalDurationMinutes = calculateMultiServiceDuration(params.lines);

  const grossAmountEgp = params.lines.reduce(
    (sum, line) => sum + (line.base_unit_rate_egp ?? line.unit_rate_egp) * line.quantity,
    0
  );

  const promoDiscountTotalEgp = params.lines.reduce(
    (sum, line) => sum + (line.promo_discount_amount_egp ?? 0) * line.quantity,
    0
  );

  const totalAmountEgp = params.lines.reduce(
    (sum, line) => sum + line.unit_rate_egp * line.quantity,
    0
  );

  const totalAmountUsd =
    currency === 'USD'
      ? Math.round(totalAmountEgp / fxRate)
      : Math.round(totalAmountEgp / fxRate);

  const snapshotId = `snp-${Date.now()}-${Math.random().toString(36).substring(2, 7)}`;

  return MultiServicePriceSnapshotSchema.parse({
    snapshot_id: snapshotId,
    practitioner_id: params.practitionerId,
    appointment_date: params.appointmentDate,
    slot_start_time: params.slotStartTime,
    lines: params.lines,
    total_duration_minutes: totalDurationMinutes,
    gross_amount_egp: grossAmountEgp,
    promo_discount_total_egp: promoDiscountTotalEgp,
    total_amount_egp: totalAmountEgp,
    total_amount_usd: totalAmountUsd,
    has_practitioner_overrides: Boolean(params.hasOverrides),
    package_subscription_id: params.packageSubscriptionId,
    booking_mode: params.bookingMode,
    period_index: params.periodIndex,
    period_name: params.periodName,
    sequential_turn_number: params.sequentialTurnNumber,
    booking_channel: params.bookingChannel,
    snapshot_at: new Date().toISOString(),
  });
}
