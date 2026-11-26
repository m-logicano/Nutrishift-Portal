import { z } from 'zod';

export const CustomerHubStateSchema = z.object({
  isCustomer: z.boolean(),
  customerId: z.string().optional(),
  userName: z.string().default('عزيزنا المشترك'),
  userEmail: z.string().email().optional(),
});

export type CustomerHubState = z.infer<typeof CustomerHubStateSchema>;

export const CustomerActionIntentSchema = z.discriminatedUnion('type', [
  z.object({
    type: z.literal('open_patient_dialog'),
    customerId: z.string(),
  }),
  z.object({
    type: z.literal('access_library'),
    itemCode: z.string().optional(),
  }),
  z.object({
    type: z.literal('book_consultation'),
    source: z.literal('customer_hub'),
  }),
]);

export type CustomerActionIntent = z.infer<typeof CustomerActionIntentSchema>;
