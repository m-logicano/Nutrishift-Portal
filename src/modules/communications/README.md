# Autonomous Communications Subsystem (`src/modules/communications`)

An independent, enterprise-grade multi-channel delivery engine for Nutrishift Portal.

## Architecture

- **Independent Module**: Can be used anywhere across the portal (Direct Chat, Marketing Campaigns, OTPs, Invoices, External Notification Transport) without coupling to notifications.
- **Dynamic 3-Tier Provider Vault**: Resolves credentials hierarchically:
  1. `Doctor / User BYOK Override` (scoped to `tenant_id` + `user_id`)
  2. `Clinic / Tenant Shared Account` (scoped to `tenant_id`)
  3. `Platform System Global Fallback` (scoped to global / null tenant)
- **Zero Hardcoding**: Credentials stored in encrypted envelopes using AES-256-GCM with tenant-isolated Additional Authenticated Data (AAD).
- **Supported Channels**: WhatsApp (Meta Cloud API, Twilio), SMS (Twilio, Infobip, Unifonic), Email (Resend, Custom SMTP), Web Push.
- **Fail Loud & DLQ**: Deliveries retry exponentially with BullMQ; exhausted jobs land in Dead Letter Queue with Sentry alerting.

## Console Navigation & Views (`/admin/communications`)

The Communications Hub is exposed under the admin console with dedicated sub-routes:
- `/admin/communications/chat`: Live Omnichannel Chat Center (unified WhatsApp/SMS/Email inbox).
- `/admin/communications/campaigns`: Outbound Marketing & Broadcast Campaigns ledger.
- `/admin/communications/logs`: Real-time Delivery Audit & Webhook Logs.
- `/admin/communications/providers`: BYOK Provider Credential Vault & Health Diagnostics.

## Usage

```typescript
import { communicationService } from '@/modules/communications/application/communication.service';

// Send a single message
const response = await communicationService.sendMessage({
  tenantId: 'clinic_cairo',
  sourceModule: 'billing',
  correlationId: 'inv_102',
  recipientId: 'pat_456',
  channel: 'whatsapp',
  destination: '+201000000000',
  body: 'Your payment was received successfully.',
});
```
