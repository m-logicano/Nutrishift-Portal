import { randomUUID } from 'node:crypto';
import { z } from 'zod';
import { erpnext } from '@/lib/erpnext/client';
import { getPatientProfile } from '@/lib/erpnext/services';
import {
  SalesInvoiceDocSchema,
  type PatientDoc,
  type SalesInvoiceDoc,
} from '@/lib/erpnext/types';
import { logAudit } from '@/lib/audit/logger';
import { redis } from '@/lib/redis/client';
import { formatMariaDbDateTime } from '@/server/db/schema';
import {
  PatientPackageEntitlementSchema,
  type PatientPackageEntitlement,
} from '@/modules/catalog/domain/catalog.types';
import { verifyAndDecrementEntitlement } from '@/modules/catalog/domain/package-pricing-engine';
import {
  CreateServiceReportInputSchema,
  type CreateServiceReportInput,
  type ServiceReportRecord,
  type TargetSyncState,
} from '../domain/service-report.types';
import type { ServiceReportTemplate } from '../domain/service-report-template.types';
import {
  serviceReportRepository,
  type IServiceReportRepository,
} from '../infrastructure/service-report.repo';
import { ensureServiceReportTemplatesRegistered } from '../templates/register-templates';
import { serviceReportTemplateRegistry } from '../templates/template-registry';

export class PatientNotFoundError extends Error {
  constructor(patientId: string) {
    super(`Patient "${patientId}" not found in ERPNext.`);
    this.name = 'PatientNotFoundError';
  }
}

export class BillingVerificationError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'BillingVerificationError';
  }
}

export interface CreateServiceReportActor {
  readonly email: string;
  readonly role: string;
}

export interface CreateServiceReportDeps {
  readonly repo?: IServiceReportRepository;
  readonly getPatient?: (patientId: string) => Promise<PatientDoc | null>;
  readonly getInvoice?: (invoiceId: string) => Promise<SalesInvoiceDoc | null>;
  readonly getEntitlements?: (patientId: string) => Promise<PatientPackageEntitlement[]>;
  readonly saveEntitlements?: (
    patientId: string,
    entitlements: PatientPackageEntitlement[]
  ) => Promise<void>;
  readonly writeAudit?: typeof logAudit;
}

function getCairoTodayYmd(): string {
  return formatMariaDbDateTime(new Date()).slice(0, 10);
}

async function defaultGetInvoice(invoiceId: string): Promise<SalesInvoiceDoc | null> {
  try {
    return await erpnext.get<SalesInvoiceDoc>(
      `/api/resource/Sales Invoice/${encodeURIComponent(invoiceId)}`,
      SalesInvoiceDocSchema
    );
  } catch {
    return null;
  }
}

async function defaultGetEntitlements(patientId: string): Promise<PatientPackageEntitlement[]> {
  const raw = await redis.get(`clinic:entitlements:${patientId}`);
  if (!raw) {
    return [];
  }
  return z.array(PatientPackageEntitlementSchema).parse(JSON.parse(raw));
}

async function defaultSaveEntitlements(
  patientId: string,
  entitlements: PatientPackageEntitlement[]
): Promise<void> {
  await redis.set(`clinic:entitlements:${patientId}`, JSON.stringify(entitlements));
}

function buildInitialSyncStatus(
  template: ServiceReportTemplate
): Record<string, TargetSyncState> {
  const statusMap: Record<string, TargetSyncState> = {};
  for (const rule of template.syncRules) {
    if (rule.enabled) {
      statusMap[rule.targetId] = {
        targetId: rule.targetId,
        status: 'pending',
        retryCount: 0,
      };
    }
  }
  return statusMap;
}

async function verifyPaidStandaloneInvoice(
  invoiceId: string | undefined,
  patient: PatientDoc,
  serviceCode: string,
  getInvoice: (id: string) => Promise<SalesInvoiceDoc | null>
): Promise<string> {
  if (!invoiceId) {
    throw new BillingVerificationError('invoiceId is required for standalone_invoice billing.');
  }
  const invoice = await getInvoice(invoiceId);
  if (!invoice) {
    throw new BillingVerificationError(`Sales Invoice "${invoiceId}" was not found.`);
  }
  if (patient.customer && invoice.customer !== patient.customer) {
    throw new BillingVerificationError(
      `Sales Invoice "${invoiceId}" belongs to customer "${invoice.customer}", not patient customer "${patient.customer}".`
    );
  }
  const isSettled = invoice.status === 'Paid' || (invoice.outstanding_amount ?? 1) === 0;
  if (!isSettled) {
    throw new BillingVerificationError(
      `Sales Invoice "${invoiceId}" is not settled (status=${invoice.status}).`
    );
  }
  const hasServiceItem = invoice.items.some((item) => item.item_code === serviceCode);
  if (invoice.items.length > 0 && !hasServiceItem) {
    throw new BillingVerificationError(
      `Sales Invoice "${invoiceId}" does not contain service code "${serviceCode}".`
    );
  }
  return invoice.name;
}

function buildConsumptionServiceItem(serviceCode: string, serviceName: string) {
  return {
    service_id: serviceCode,
    service_name: serviceName,
    quantity: 1,
    unit_duration_minutes: 0,
    unit_rate_egp: 0,
    total_duration_minutes: 0,
    is_primary: false,
  };
}

async function consumePatientEntitlement(
  patientId: string,
  entitlementId: string | undefined,
  serviceCode: string,
  serviceName: string,
  deps: {
    getEntitlements: (id: string) => Promise<PatientPackageEntitlement[]>;
    saveEntitlements: (id: string, list: PatientPackageEntitlement[]) => Promise<void>;
  }
): Promise<string> {
  if (!entitlementId) {
    throw new BillingVerificationError('entitlementId is required for package_entitlement billing.');
  }
  const list = await deps.getEntitlements(patientId);
  const index = list.findIndex((item) => item.id === entitlementId && item.patient_id === patientId);
  if (index < 0) {
    throw new BillingVerificationError(
      `Active PatientPackageEntitlement "${entitlementId}" not found for patient "${patientId}".`
    );
  }
  const updated = verifyAndDecrementEntitlement(
    list[index],
    [buildConsumptionServiceItem(serviceCode, serviceName)],
    getCairoTodayYmd()
  );
  const nextList = [...list];
  nextList[index] = updated;
  await deps.saveEntitlements(patientId, nextList);
  return updated.id;
}

async function resolveBillingAndExisting(
  input: CreateServiceReportInput,
  patient: PatientDoc,
  template: ServiceReportTemplate,
  deps: {
    repo: IServiceReportRepository;
    getInvoice: (id: string) => Promise<SalesInvoiceDoc | null>;
    getEntitlements: (id: string) => Promise<PatientPackageEntitlement[]>;
    saveEntitlements: (id: string, list: PatientPackageEntitlement[]) => Promise<void>;
  }
): Promise<{
  existing?: ServiceReportRecord;
  invoiceId: string | null;
  entitlementId: string | null;
}> {
  if (input.billingSource === 'standalone_invoice') {
    const invoiceId = await verifyPaidStandaloneInvoice(
      input.invoiceId,
      patient,
      input.serviceCode,
      deps.getInvoice
    );
    const existing = await deps.repo.findByInvoiceIdAndServiceCode(invoiceId, input.serviceCode);
    return { existing: existing ?? undefined, invoiceId, entitlementId: null };
  }
  if (input.billingSource === 'package_entitlement') {
    const entitlementId = await consumePatientEntitlement(
      input.patientId,
      input.entitlementId,
      input.serviceCode,
      template.nameEn,
      deps
    );
    return { invoiceId: null, entitlementId };
  }
  return { invoiceId: null, entitlementId: null };
}

/**
 * Registers a new diagnostic service report after validating patient, template,
 * and billing entitlement or paid Sales Invoice.
 */
export async function createServiceReport(
  rawInput: CreateServiceReportInput,
  actor: CreateServiceReportActor,
  deps: CreateServiceReportDeps = {}
): Promise<ServiceReportRecord> {
  const input = CreateServiceReportInputSchema.parse(rawInput);
  ensureServiceReportTemplatesRegistered();

  const repo = deps.repo ?? serviceReportRepository;
  const writeAudit = deps.writeAudit ?? logAudit;
  const patient = await (deps.getPatient ?? getPatientProfile)(input.patientId);
  if (!patient) throw new PatientNotFoundError(input.patientId);

  const template = serviceReportTemplateRegistry.getByServiceCode(input.serviceCode);
  if (!template) {
    throw new Error(`No service report template registered for serviceCode "${input.serviceCode}".`);
  }

  const billing = await resolveBillingAndExisting(input, patient, template, {
    repo,
    getInvoice: deps.getInvoice ?? defaultGetInvoice,
    getEntitlements: deps.getEntitlements ?? defaultGetEntitlements,
    saveEntitlements: deps.saveEntitlements ?? defaultSaveEntitlements,
  });
  if (billing.existing) return billing.existing;

  const record = await repo.create({
    id: randomUUID(),
    patientId: input.patientId,
    serviceCode: input.serviceCode,
    templateId: template.templateId,
    billingSource: input.billingSource,
    invoiceId: billing.invoiceId,
    entitlementId: billing.entitlementId,
    appointmentId: input.appointmentId ?? null,
    status: input.awaitingDocument ? 'awaiting_document' : 'registered',
    syncStatus: buildInitialSyncStatus(template),
    createdBy: actor.email,
  });

  await writeAudit({
    actor: actor.email,
    actorRole: actor.role,
    action: 'service_report.created',
    targetType: 'ServiceReport',
    targetId: record.id,
    metadata: {
      patientId: record.patientId,
      serviceCode: record.serviceCode,
      billingSource: record.billingSource,
      invoiceId: record.invoiceId,
      entitlementId: record.entitlementId,
    },
  });

  return record;
}
