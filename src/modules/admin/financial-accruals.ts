import 'server-only';
import { redis } from '@/lib/redis/client';
import { getClinicToday } from '@/lib/timezone';
import { getClinicDefaults } from './clinic-settings';
import {
  AccrualLineItem,
  AccrualsOverviewMetrics,
  PractitionerAccrualSummary,
  CommissionRule,
  SettleAccrualsInput,
  SettlementResult,
} from './domain/accruals/accrual-types';
import {
  calculateItemSplit,
  aggregateAccruals,
} from './domain/accruals/accrual-calculator';
import { commissionRulesRepo } from './infrastructure/accruals/commission-rules.repo';
import {
  erpnextAccrualsGateway,
  DetailedInvoiceDoc,
} from './infrastructure/accruals/erpnext-accruals.gateway';

const SETTLED_ITEMS_KEY = 'accruals:settled_items';

export interface AccrualsLedgerResult {
  metrics: AccrualsOverviewMetrics;
  summaries: PractitionerAccrualSummary[];
  lineItems: AccrualLineItem[];
}

/**
 * Resolves which doctor performed the service on an invoice line item.
 */
function resolveDoctorForLineItem(
  inv: DetailedInvoiceDoc,
  item: { item_code?: string; practitioner?: string | null },
  defaultDoctorId: string
): string {
  if (item.practitioner) {
    return item.practitioner;
  }
  const code = (item.item_code || '').toLowerCase();
  if (code.includes('nada')) return 'Dr. Nada Ahmed';
  if (code.includes('mahmoud') || code.includes('mostafa')) return 'Mahmoud Mostafa';

  return defaultDoctorId;
}

/**
 * Converts a detailed invoice item into an AccrualLineItem domain record.
 */
function mapInvoiceItemToAccrual(
  inv: DetailedInvoiceDoc,
  item: { item_code?: string; item_name?: string; amount?: number; practitioner?: string | null },
  rule: CommissionRule,
  settledSet: Set<string>
): AccrualLineItem {
  const itemCode = item.item_code || 'service';
  const itemName = item.item_name || 'Consultation Service';
  const rawAmt = Number(item.amount || inv.grand_total || 0);
  const isReturn = inv.is_return === 1;
  const collectedAmount = isReturn ? -Math.abs(rawAmt) : Math.abs(rawAmt);

  const split = calculateItemSplit({ itemCode, amount: collectedAmount }, rule);
  const syntheticId = `${inv.name}-${itemCode}-${rule.practitionerId}`;
  const isSettled = settledSet.has(syntheticId);

  return {
    id: syntheticId,
    postingDate: inv.posting_date,
    invoiceId: inv.name,
    patientName: inv.patient_name || inv.customer_name || 'Walk-in Patient',
    patientCode: inv.patient || null,
    practitionerId: rule.practitionerId,
    practitionerName: rule.practitionerName,
    itemCode,
    itemName,
    collectedAmount,
    paymentMode: 'Cash / Clearing',
    appliedScheme: split.appliedScheme,
    appliedRate: split.appliedRate,
    doctorShare: split.doctorShare,
    clinicMargin: split.clinicMargin,
    isReturn,
    status: isSettled ? 'settled' : 'pending',
  };
}

/**
 * Main query function computing the live Accruals Ledger for the specified period.
 */
export async function getAccrualsLedger(filters?: {
  startDate?: string;
  endDate?: string;
  practitionerId?: string;
}): Promise<AccrualsLedgerResult> {
  const today = getClinicToday();
  const startDate = filters?.startDate || `${today.substring(0, 7)}-01`;
  const endDate = filters?.endDate || today;

  const [defaults, rulesMap, invoices, settledArray] = await Promise.all([
    getClinicDefaults(),
    commissionRulesRepo.getAllRules(),
    erpnextAccrualsGateway.getRealizedInvoices(startDate, endDate),
    redis.smembers(SETTLED_ITEMS_KEY).catch(() => [] as string[]),
  ]);

  const settledSet = new Set(settledArray || []);
  const defaultDoc = defaults.activePractitioners[0]?.id || 'Mahmoud Mostafa';
  const lineItems: AccrualLineItem[] = [];

  for (const inv of invoices) {
    const items = inv.items && inv.items.length > 0
      ? inv.items
      : [{ item_code: 'consult_general', item_name: 'Consultation', amount: inv.grand_total }];

    for (const itm of items) {
      const docId = resolveDoctorForLineItem(inv, itm, defaultDoc);
      const rule = rulesMap.get(docId) || rulesMap.get(defaultDoc);
      if (!rule) continue;

      if (filters?.practitionerId && rule.practitionerId !== filters.practitionerId) {
        continue;
      }

      lineItems.push(mapInvoiceItemToAccrual(inv, itm, rule, settledSet));
    }
  }

  const activeDocs = defaults.activePractitioners.filter((p) => p.active);
  const { metrics, summaries } = aggregateAccruals(
    lineItems,
    { startDate, endDate },
    activeDocs
  );

  return { metrics, summaries, lineItems };
}

/**
 * Executes a consolidated practitioner settlement disbursement against ERPNext.
 */
export async function settlePractitionerAccruals(
  input: SettleAccrualsInput,
  actor: { email: string; role: string }
): Promise<SettlementResult> {
  const defaults = await getClinicDefaults();
  const doc = defaults.activePractitioners.find((p) => p.id === input.practitionerId);
  const docName = doc ? doc.name : input.practitionerId;
  const supplierName = `${docName} (Practitioner)`;

  const disbursement = await erpnextAccrualsGateway.createSupplierDisbursement({
    supplierName,
    amount: input.settlementAmount,
    paidFromAccount: input.paidFromAccount,
    modeOfPayment: input.modeOfPayment,
    postingDate: getClinicToday(),
    referenceNo: input.referenceNo || undefined,
    remarks: `Practitioner settlement for ${docName} (${input.startDate} to ${input.endDate}) executed by ${actor.email}`,
    idempotencyKey: input.idempotencyKey,
  });

  // Query line items for this practitioner to tag them as settled
  const ledger = await getAccrualsLedger({
    startDate: input.startDate,
    endDate: input.endDate,
    practitionerId: input.practitionerId,
  });

  const itemIdsToSettle = ledger.lineItems
    .filter((i) => i.status === 'pending' && i.practitionerId === input.practitionerId)
    .map((i) => i.id);

  if (itemIdsToSettle.length > 0) {
    await redis.sadd(SETTLED_ITEMS_KEY, ...itemIdsToSettle);
  }

  return {
    success: true,
    erpnextVoucherId: disbursement.voucherId,
    settledAmount: input.settlementAmount,
    settledVisitsCount: itemIdsToSettle.length,
    postingDate: getClinicToday(),
    practitionerName: docName,
  };
}
