/**
 * Contract: Service Presentation & Localization
 * Defines the public interfaces and schemas for centralized service color coding,
 * icon mapping, and bilingual display names across the Nutrishift Clinic Portal.
 */

import { z } from 'zod';

export const ServiceCategoryEnum = z.enum([
  'consultation',   // Primary examination (كشف تغذية)
  'follow_up_1',    // First follow-up (متابعة تغذية أولى)
  'follow_up_2',    // Second follow-up (متابعة تغذية ثانية)
  'vip',            // VIP Consultation
  'free',           // Free Consultation
  'inbody_scan',    // Diagnostic InBody / Body Scan
  'package',        // Package Session / Subscription
  'online',         // Remote Telehealth Program
  'general',        // General / Other Auxiliary Service
]);

export type ServiceCategory = z.infer<typeof ServiceCategoryEnum>;

export const ServicePresentationContractSchema = z.object({
  key: z.string().min(1),
  category: ServiceCategoryEnum,
  name: z.string().min(1),
  badgeClass: z.string().min(1),
  dotClass: z.string().min(1),
  borderClass: z.string().min(1),
  iconName: z.string().min(1),
});

export type ServicePresentationContract = z.infer<typeof ServicePresentationContractSchema>;

export interface IServicePresentationResolver {
  resolve(codeOrName?: string | null, fallbackType?: string | null, locale?: string): ServicePresentationContract;
}
