import { z } from 'zod';

export const CompanyBranchSchema = z.object({
  id: z.string().min(1),
  nameAr: z.string().trim().min(2, 'اسم الفرع يجب أن لا يقل عن حرفين').max(100),
  nameEn: z.string().trim().max(100).optional(),
  city: z.string().trim().max(100).optional(),
  country: z.enum(['EG', 'SA', 'AE', 'KW', 'QA', 'GLOBAL']).optional(),
});

export const CompanyDefinitionSchema = z.object({
  id: z.string().min(1).max(100),
  nameAr: z.string().trim().min(2, 'اسم الشركة بالعربية يجب أن لا يقل عن حرفين').max(140),
  nameEn: z.string().trim().max(140).optional(),
  displayName: z.string().trim().min(2).max(140),
  country: z.enum(['EG', 'SA', 'AE', 'KW', 'QA', 'GLOBAL']),
  sector: z.enum([
    'telecom_tech',
    'banking_finance',
    'petroleum_energy',
    'construction_real_estate',
    'pharma_healthcare',
    'fmcg_retail',
    'government_syndicate',
    'aviation_transport',
    'other',
  ]),
  isMultinational: z.boolean().optional(),
  parentCompanyId: z.string().optional(),
  branches: z.array(CompanyBranchSchema).optional().default([]),
  aliases: z.array(z.string()).optional().default([]),
  isCustom: z.boolean().optional().default(false),
  isActive: z.boolean().optional().default(true),
  createdAt: z.string().optional(),
  updatedAt: z.string().optional(),
});

export const JobCompanyInputSchema = z.string().trim().max(140).optional().nullable();

export type ValidatedCompanyDefinition = z.infer<typeof CompanyDefinitionSchema>;
export type ValidatedCompanyBranch = z.infer<typeof CompanyBranchSchema>;
