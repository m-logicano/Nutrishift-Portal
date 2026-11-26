import type { InvestigationClinicalAlertEvent } from '../result.types';

/**
 * Self-registering Alert Sink Port (DIP + OCP).
 */
export interface IInvestigationAlertSink {
  readonly sinkId: string;
  onResultVerified(event: InvestigationClinicalAlertEvent): Promise<void>;
}
