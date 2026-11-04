import { CatalogError, PackageEntitlementError } from '@/lib/errors';
import type {
  AppointmentServiceLine,
  CatalogService,
  CompositePackage,
  PatientPackageEntitlement,
} from './catalog.types';
import { PatientPackageEntitlementSchema } from './catalog.types';

/**
 * Calculates base total value and final selling price for a composite package.
 */
export function calculateCompositePackagePrice(
  pkg: CompositePackage,
  services: CatalogService[]
): { baseValueEgp: number; finalPriceEgp: number } {
  const serviceMap = new Map(services.map((s) => [s.id, s]));

  let baseValueEgp = 0;
  for (const item of pkg.items) {
    const service = serviceMap.get(item.service_id);
    if (!service) {
      throw new CatalogError(
        item.service_id,
        `Service not found in catalog for package '${pkg.id}'`
      );
    }
    baseValueEgp += service.standard_rate_egp * item.quantity;
  }

  let finalPriceEgp = pkg.package_rate_egp;
  if (pkg.pricing_mode === 'discount_percentage') {
    const discount = pkg.discount_percentage || 0;
    finalPriceEgp = Math.round(baseValueEgp * (1 - discount / 100));
  }

  return { baseValueEgp, finalPriceEgp };
}

/**
 * Validates active package balance and decrements quotas for provided appointment service lines.
 */
export function verifyAndDecrementEntitlement(
  entitlement: PatientPackageEntitlement,
  lines: AppointmentServiceLine[],
  appointmentDate: string
): PatientPackageEntitlement {
  if (entitlement.status !== 'active') {
    throw new PackageEntitlementError(
      entitlement.id,
      'all',
      `Package entitlement is ${entitlement.status}`
    );
  }

  if (entitlement.expires_at < appointmentDate) {
    throw new PackageEntitlementError(
      entitlement.id,
      'all',
      `Package entitlement expired on ${entitlement.expires_at}`
    );
  }

  const updatedRemaining = { ...entitlement.remaining_quotas };

  for (const line of lines) {
    const available = updatedRemaining[line.service_id] ?? 0;
    if (available < line.quantity) {
      throw new PackageEntitlementError(
        entitlement.id,
        line.service_id,
        `Insufficient session quota. Available: ${available}, requested: ${line.quantity}`
      );
    }
    updatedRemaining[line.service_id] = available - line.quantity;
  }

  const totalRemaining = Object.values(updatedRemaining).reduce((sum, count) => sum + count, 0);
  const updatedStatus = totalRemaining === 0 ? 'exhausted' : 'active';

  return PatientPackageEntitlementSchema.parse({
    ...entitlement,
    remaining_quotas: updatedRemaining,
    status: updatedStatus,
  });
}
