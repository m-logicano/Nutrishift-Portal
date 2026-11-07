/**
 * Contract: Platform Default Seeder
 * 
 * Documents the shape and behavior of the platform-default account and tenant seeder.
 * 
 * File: src/server/db/seed-platform-defaults.ts
 */

export interface SeedPlatformDefaultsResult {
  tenantSeeded: {
    tenantId: string;
    companyName: string;
    backendStrategy: string;
  };
  providersSeeded: Array<{
    providerType: string;
    channel: string;
    accountName: string;
  }>;
  providersSkipped: Array<{
    providerType: string;
    reason: string;
  }>;
}

/**
 * 1. Seeds root tenant into `portal_tenants`:
 *    - id: 'nutrishift'
 *    - name: 'Nutrishift Clinic Network'
 *    - slug: 'nutrishift'
 *    - backend_strategy: 'single_db_company'
 *    - erpnext_company_name: process.env.ERPNEXT_DEFAULT_COMPANY || 'Nutrishift LLC'
 * 
 * 2. Seeds platform provider accounts into `communication_provider_accounts`:
 *    - tenant_id: null (Tier 4 Global Platform Default)
 *    - Consumes environment variables:
 *        WhatsApp: META_WHATSAPP_ACCESS_TOKEN, META_WHATSAPP_PHONE_NUMBER_ID, META_WHATSAPP_WABA_ID
 *        Twilio:   TWILIO_ACCOUNT_SID, TWILIO_AUTH_TOKEN, TWILIO_PHONE_NUMBER
 *        Resend:   RESEND_API_KEY, RESEND_FROM_EMAIL
 *        Vault:    COMMUNICATION_VAULT_KEY (Required for AES-256-GCM encryption)
 * 
 * 3. Applies SQL migrations:
 *    - 024-create-portal-tenants.sql
 *    - 024-add-message-body-and-index.sql
 */
export type SeederExecutionPipeline = 'Run via pnpm seed:comms or deploy lifecycle hook';
