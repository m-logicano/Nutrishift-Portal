'use server';

import { z } from 'zod';
import { requireStaff } from '@/lib/auth/guards';
import { STAFF_ROLE_GROUPS } from '@/config/permissions';
import {
  getAccrualsLedger,
  settlePractitionerAccruals,
  AccrualsLedgerResult,
} from '@/modules/admin/financial-accruals';
import { commissionRulesRepo } from '@/modules/admin/infrastructure/accruals/commission-rules.repo';
import {
  CommissionRule,
  CommissionRuleSchema,
  SettleAccrualsInput,
  SettleAccrualsInputSchema,
  SettlementResult,
} from '@/modules/admin/domain/accruals/accrual-types';

const AccrualsFilterSchema = z.object({
  startDate: z.string().optional(),
  endDate: z.string().optional(),
  practitionerId: z.string().optional(),
}).optional();

export interface GetAccrualsActionResult {
  success: boolean;
  data?: AccrualsLedgerResult;
  error?: string;
}

export interface SettleAccrualsActionResult {
  success: boolean;
  data?: SettlementResult;
  error?: string;
}

/**
 * Server Action: Retrieve dynamic accruals ledger, summaries, and metrics.
 */
export async function getAccrualsLedgerAction(
  rawFilters?: { startDate?: string; endDate?: string; practitionerId?: string }
): Promise<GetAccrualsActionResult> {
  await requireStaff(...STAFF_ROLE_GROUPS.financialAudit);

  const parsed = AccrualsFilterSchema.safeParse(rawFilters);
  if (!parsed.success) {
    return { success: false, error: 'معايير البحث غير صالحة' };
  }

  try {
    const data = await getAccrualsLedger(parsed.data);
    return { success: true, data };
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : 'فشل تحميل كشف المستحقات.';
    return { success: false, error: message };
  }
}

/**
 * Server Action: Get all configured commission rules.
 */
export async function getPractitionerCommissionRulesAction(): Promise<{
  success: boolean;
  rules?: Record<string, CommissionRule>;
  error?: string;
}> {
  await requireStaff(...STAFF_ROLE_GROUPS.financialAudit);

  try {
    const rulesMap = await commissionRulesRepo.getAllRules();
    const rulesObj: Record<string, CommissionRule> = {};
    rulesMap.forEach((val, key) => {
      rulesObj[key] = val;
    });
    return { success: true, rules: rulesObj };
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : 'فشل تحميل عقود العمولات.';
    return { success: false, error: message };
  }
}

/**
 * Server Action: Save / update practitioner commission rules (Admin only).
 */
export async function savePractitionerCommissionRulesAction(
  rawRules: Record<string, CommissionRule>
): Promise<{ success: boolean; error?: string }> {
  const staff = await requireStaff(...STAFF_ROLE_GROUPS.financialAudit);

  const parsed = z.record(z.string(), CommissionRuleSchema).safeParse(rawRules);
  if (!parsed.success) {
    return { success: false, error: 'بيانات عقود العمولات غير صحيحة.' };
  }

  try {
    await commissionRulesRepo.saveRules(parsed.data, {
      email: staff.email,
      role: staff.role,
    });
    return { success: true };
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : 'فشل حفظ عقود العمولات.';
    return { success: false, error: message };
  }
}

/**
 * Server Action: Execute practitioner settlement disbursement in ERPNext.
 */
export async function settlePractitionerAccrualsAction(
  rawInput: SettleAccrualsInput
): Promise<SettleAccrualsActionResult> {
  const staff = await requireStaff(...STAFF_ROLE_GROUPS.financialAudit);

  const parsed = SettleAccrualsInputSchema.safeParse(rawInput);
  if (!parsed.success) {
    return {
      success: false,
      error: parsed.error.issues[0]?.message || 'بيانات التسوية غير مكتملة.',
    };
  }

  try {
    const res = await settlePractitionerAccruals(parsed.data, {
      email: staff.email,
      role: staff.role,
    });
    return { success: true, data: res };
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : 'فشل تنفيذ قيد تسوية المستحقات في ERPNext.';
    return { success: false, error: message };
  }
}
