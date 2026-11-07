/**
 * Feature 029: Clinic Settings Reorganization & Domain-Driven Views
 * Contract definition for settings actions, view payloads, and health checks.
 */

import type {
  ClinicProfile,
  BookingPolicies,
  CurrencySettings,
  QueueTimingSettings,
  PublicQueueDisplaySettings,
} from '@/modules/admin/clinic-settings';

export interface ActionResult<T = void> {
  success: boolean;
  data?: T;
  error?: string;
  fieldErrors?: Record<string, string[]>;
}

export interface SystemServiceHealth {
  serviceId: string;
  name: string;
  status: 'healthy' | 'degraded' | 'unhealthy';
  latencyMs?: number;
  lastChecked: string;
  details?: string;
}

export interface SystemIntegrationsHealthReport {
  overall: 'healthy' | 'degraded' | 'unhealthy';
  services: SystemServiceHealth[];
}

export interface ClinicSettingsActionsContract {
  /** Updates the organizational identity and contact profile */
  updateClinicProfile(profile: Partial<ClinicProfile>): Promise<ActionResult>;

  /** Updates the patient booking and intake rules */
  updateBookingPolicies(policies: Partial<BookingPolicies>): Promise<ActionResult>;

  /** Updates currency preferences and FX exchange rates */
  updateCurrencySettings(settings: Partial<CurrencySettings>): Promise<ActionResult>;

  /** Updates queue delay thresholds and TV marquee announcements */
  updateQueueDisplaySettings(
    timing: Partial<QueueTimingSettings>,
    display: Partial<PublicQueueDisplaySettings>
  ): Promise<ActionResult>;

  /** Re-syncs ERPNext Note configuration and purges Redis cache */
  resyncSystemConfiguration(): Promise<ActionResult<{ reloadedAt: string }>>;

  /** Fetches live system integrations health check */
  getSystemIntegrationsHealth(): Promise<ActionResult<SystemIntegrationsHealthReport>>;
}
