import { z } from 'zod';

export const ApplyAsPatientContractSchema = z.object({
  customerId: z.string().min(1, 'Customer ID is required'),
  patientName: z.string().trim().min(2, 'Name must be at least 2 characters'),
  sex: z.enum(['Male', 'Female', 'Other']),
  dob: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Date of Birth (YYYY-MM-DD) is required'),
  mobile: z.string().trim().min(8, 'Phone number must be at least 8 digits'),
  country: z.string().trim().default('Egypt'),
  governorate: z.string().trim().optional(),
  city: z.string().trim().optional(),
  medicalHistory: z.string().trim().max(1000).optional(),
  allergies: z.string().trim().max(500).optional(),
  healthGoals: z.string().trim().max(500).optional(),
});

export type ApplyAsPatientContract = z.infer<typeof ApplyAsPatientContractSchema>;

export interface ApplyAsPatientResult {
  success: boolean;
  patientId?: string;
  error?: string;
}
