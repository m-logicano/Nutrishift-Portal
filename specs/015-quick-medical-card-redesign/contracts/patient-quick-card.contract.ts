/**
 * Contract: Patient Quick Card UI & Configuration
 * Feature: 015-quick-medical-card-redesign
 */

import { z } from 'zod';

export const AppointmentStatusSchema = z.enum([
  'Scheduled',
  'Open',
  'Checked In',
  'In Examination',
  'Closed',
  'No-Show',
  'Cancelled',
]);

export const PatientQuickCardPropsSchema = z.object({
  open: z.boolean(),
  patientId: z.string().nullable(),
  appointmentId: z.string().nullable().optional(),
});

export const PatientQuickCardDataSchema = z.object({
  patientId: z.string().min(1),
  patientName: z.string().min(1),
  phone: z.string().optional(),
  age: z.number().int().nonnegative().optional(),
  sex: z.string().optional(),
  subscriptionTier: z.string(),
  insuranceCompany: z.string().optional(),
  insurancePolicyNo: z.string().optional(),
  currentAppointment: z
    .object({
      id: z.string(),
      date: z.string(),
      time: z.string(),
      queueSequence: z.number().optional(),
      status: AppointmentStatusSchema,
      practitionerName: z.string(),
      serviceName: z.string(),
      checkInTimestamp: z.string().optional(),
    })
    .optional(),
  lifetimeStats: z.object({
    totalAppointmentsCount: z.number().int().nonnegative(),
    totalSpendEGP: z.number().nonnegative(),
    outstandingBalanceEGP: z.number().nonnegative(),
    hasOutstandingDebt: z.boolean(),
    recentInvoices: z.array(
      z.object({
        name: z.string(),
        postingDate: z.string(),
        grandTotal: z.number(),
        outstandingAmount: z.number(),
      })
    ),
  }),
});

export type PatientQuickCardProps = z.infer<typeof PatientQuickCardPropsSchema>;
export type ValidatedPatientQuickCardData = z.infer<typeof PatientQuickCardDataSchema>;
