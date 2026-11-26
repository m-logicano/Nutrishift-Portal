import { redis } from '@/lib/redis/client';
import type { IInvestigationAlertSink } from '../domain/ports/alert-sink.port';
import type { InvestigationClinicalAlertEvent } from '../domain/result.types';

const COCKPIT_ALERTS_KEY = (tenantId: string) => `investigations:critical_alerts:${tenantId}`;
const PATIENT_BANNER_KEY = (patientId: string) => `investigations:patient_critical:${patientId}`;
const ALERT_TTL_SECONDS = 60 * 60 * 24 * 14; // 14 days retention

/**
 * Stores unresolved critical alert flags for live Doctor Cockpit visibility.
 */
export const doctorCockpitCriticalAlertSink: IInvestigationAlertSink = {
  sinkId: 'doctor_cockpit_critical_strip',
  async onResultVerified(event: InvestigationClinicalAlertEvent): Promise<void> {
    if (event.criticalCount <= 0) {
      await redis.hdel(COCKPIT_ALERTS_KEY(event.tenantId), event.resultId);
      return;
    }
    const key = COCKPIT_ALERTS_KEY(event.tenantId);
    await redis.hset(key, event.resultId, JSON.stringify(event));
    await redis.expire(key, ALERT_TTL_SECONDS);
  },
};

/**
 * Surfaces critical alert strips directly inside PatientProfileWorkspace headers.
 */
export const patientBannerCriticalAlertSink: IInvestigationAlertSink = {
  sinkId: 'patient_header_alert_banner',
  async onResultVerified(event: InvestigationClinicalAlertEvent): Promise<void> {
    const key = PATIENT_BANNER_KEY(event.patientId);
    if (event.criticalCount <= 0) {
      await redis.hdel(key, event.resultId);
      return;
    }
    await redis.hset(key, event.resultId, JSON.stringify(event));
    await redis.expire(key, ALERT_TTL_SECONDS);
  },
};

class AlertSinkRegistryImpl {
  private readonly sinks = new Map<string, IInvestigationAlertSink>();

  register(sink: IInvestigationAlertSink): void {
    this.sinks.set(sink.sinkId, sink);
  }

  async dispatch(event: InvestigationClinicalAlertEvent): Promise<void> {
    await Promise.all(Array.from(this.sinks.values()).map((sink) => sink.onResultVerified(event)));
  }

  async listTenantCriticalAlerts(tenantId: string): Promise<InvestigationClinicalAlertEvent[]> {
    try {
      const raw = await redis.hgetall(COCKPIT_ALERTS_KEY(tenantId));
      return Object.values(raw)
        .map((v) => JSON.parse(v) as InvestigationClinicalAlertEvent)
        .filter((a) => a.criticalCount > 0);
    } catch {
      return [];
    }
  }

  async listPatientCriticalAlerts(patientId: string): Promise<InvestigationClinicalAlertEvent[]> {
    try {
      const raw = await redis.hgetall(PATIENT_BANNER_KEY(patientId));
      return Object.values(raw)
        .map((v) => JSON.parse(v) as InvestigationClinicalAlertEvent)
        .filter((a) => a.criticalCount > 0);
    } catch {
      return [];
    }
  }
}

export const investigationAlertSinkRegistry = new AlertSinkRegistryImpl();

export function ensureDefaultInvestigationAlertSinksRegistered(): void {
  investigationAlertSinkRegistry.register(doctorCockpitCriticalAlertSink);
  investigationAlertSinkRegistry.register(patientBannerCriticalAlertSink);
}
