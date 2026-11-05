# Notifications Subsystem (`src/modules/notifications`)

Manages the in-app notification center, user communication preferences, and omnichannel event orchestration.

## Features

- **In-App Notification Center**: Bell icon with real-time unread badge, sliding drawer, mark-as-read state, and category filtering.
- **Server-Sent Events (SSE)**: Sub-300ms instant push delivery to active browser sessions via Next.js 16 Route Handler (`/api/notifications/stream`).
- **Preference Engine**: Evaluates quiet hours (`22:00` - `08:00`), channel opt-ins, and urgency bypass.
- **Omnichannel Orchestration**: Persists in-app notifications and delegates external transport (WhatsApp, SMS, Email) to `src/modules/communications`.

## Usage

```typescript
import { notificationOrchestrator } from '@/modules/notifications/application/orchestrator.service';

await notificationOrchestrator.notify({
  eventId: 'evt_delayed_01',
  tenantId: 'clinic_cairo',
  recipientUserId: 'patient_123',
  category: 'appointment',
  priority: 'high',
  eventType: 'appointment.delayed',
  title: 'Doctor Running Late',
  message: 'Dr. Sara is running 15 minutes late.',
  actionUrl: '/patient/appointments/123',
  metadata: {
    whatsappDestination: '+201000000000',
  },
  occurredAt: new Date(),
});
```
