# Notifications Subsystem (`src/modules/notifications`)

Manages the in-app notification center, user communication preferences, omnichannel event orchestration, and the targeted in-app notification broadcast studio.

## Features

- **Dual Sidebar Navigation**: First-class categories for Communication Center (`/admin/communications`) and Notification Center (`/admin/notifications`) with nested App Router sub-routes.
- **Top Header Live Bell**: Mounted globally in `AdminLayout.tsx` with animated unread badge and sliding real-time drawer.
- **In-App Broadcast Studio (`/admin/notifications/broadcast`)**: Composes and dispatches in-app notifications targeted to patient cohorts with dynamic characteristic filtering (subscription tier, assigned doctor, gender, active status, search).
- **Sent History & Read Telemetry (`/admin/notifications/sent`)**: Tracks past broadcasts, total recipient volumes, and real-time read rate percentages.
- **Server-Sent Events (SSE)**: Sub-300ms instant push delivery to active browser sessions via Next.js 16 Route Handler (`/api/notifications/stream`) backed by distributed Redis Pub/Sub.
- **Preference Engine**: Evaluates quiet hours (`22:00` - `08:00`), channel opt-ins, and urgency bypass.
- **Omnichannel Orchestration**: Persists in-app notifications and delegates external transport (WhatsApp, SMS, Email) to `src/modules/communications`.

## Broadcast Studio Usage

```typescript
import { notificationBroadcastService } from '@/modules/notifications/application/broadcast.service';

const result = await notificationBroadcastService.sendBroadcast({
  tenantId: 'clinic_main',
  senderUserId: 'dr_ahmed',
  title: 'تنبيه فحص دوري أسبوعي',
  message: 'يرجى مراجعة الخطة الغذائية وتحديث القياسات الأسبوعية.',
  category: 'clinical',
  priority: 'high',
  actionUrl: '/diet-plan',
  criteria: {
    audienceType: 'active_subscribers',
    subscriptionTier: 'paid',
  },
});
console.log(`Dispatched to ${result.recipientsCount} patients.`);
```
