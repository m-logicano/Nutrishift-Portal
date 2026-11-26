import { z } from 'zod';
import { ManualPaymentSettingsSchema } from '../data-model';

/**
 * Server Action Contract: updateManualPaymentSettingsAction
 */
export const UpdateManualPaymentSettingsInputSchema = ManualPaymentSettingsSchema;
export type UpdateManualPaymentSettingsInput = z.infer<typeof UpdateManualPaymentSettingsInputSchema>;

export type UpdateManualPaymentSettingsResult =
  | { success: true; message: string }
  | { success: false; error: string };
