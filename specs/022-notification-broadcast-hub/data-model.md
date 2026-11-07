# Data Model: In-App Notification Broadcasting & Navigation Hub

**Feature**: `022-notification-broadcast-hub`  
**Date**: 2026-11-05  

---

## 1. Database Entities

### 1.1 `notification_broadcasts` Table

Represents a bulk notification campaign dispatched by a staff member to a targeted cohort.

```sql
CREATE TABLE IF NOT EXISTS `notification_broadcasts` (
  `id` VARCHAR(36) NOT NULL PRIMARY KEY,
  `tenant_id` VARCHAR(64) NOT NULL,
  `sender_user_id` VARCHAR(128) NOT NULL,
  `title` VARCHAR(255) NOT NULL,
  `message` TEXT NOT NULL,
  `category` ENUM('appointment', 'clinical', 'billing', 'system', 'general') NOT NULL DEFAULT 'general',
  `priority` ENUM('low', 'normal', 'high', 'urgent') NOT NULL DEFAULT 'normal',
  `action_url` VARCHAR(512) NULL,
  `criteria_json` JSON NULL,
  `total_recipients` INT NOT NULL DEFAULT 0,
  `created_at` DATETIME NOT NULL,
  INDEX `idx_notif_broadcasts_tenant` (`tenant_id`, `created_at`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
```

### 1.2 `in_app_notifications` Table Schema Extension

Extends the existing in-app notification table with a foreign correlation to parent broadcasts.

```sql
ALTER TABLE `in_app_notifications`
ADD COLUMN `broadcast_id` VARCHAR(36) NULL AFTER `recipient_user_id`,
ADD INDEX `idx_in_app_broadcast_id` (`broadcast_id`);
```

---

## 2. TypeScript Domain Models & Zod Schemas

```typescript
import { z } from 'zod';
import { NOTIFICATION_CATEGORIES, NOTIFICATION_PRIORITIES } from '@/config/notifications';

export const CohortFilterCriteriaSchema = z.object({
  audienceType: z.enum([
    'all_patients',
    'active_subscribers',
    'free_tier',
    'staff',
    'custom_selection',
  ]),
  subscriptionTier: z.enum(['free', 'paid', 'vip']).optional(),
  practitionerId: z.string().optional(),
  gender: z.enum(['Male', 'Female']).optional(),
  searchQuery: z.string().optional(),
  specificPatientIds: z.array(z.string()).optional(),
});
export type CohortFilterCriteria = z.infer<typeof CohortFilterCriteriaSchema>;

export const SendBroadcastInputSchema = z.object({
  tenantId: z.string().min(1),
  senderUserId: z.string().min(1),
  title: z.string().min(3).max(255),
  message: z.string().min(5),
  category: z.enum(NOTIFICATION_CATEGORIES),
  priority: z.enum(NOTIFICATION_PRIORITIES),
  actionUrl: z.string().url().or(z.string().startsWith('/')).optional().nullable(),
  criteria: CohortFilterCriteriaSchema,
});
export type SendBroadcastInput = z.infer<typeof SendBroadcastInputSchema>;

export interface BroadcastSummaryDTO {
  id: string;
  senderUserId: string;
  title: string;
  message: string;
  category: string;
  priority: string;
  actionUrl?: string | null;
  totalRecipients: number;
  readCount: number;
  readRatePercentage: number;
  createdAt: string;
}
```

---

## 3. State Transitions

```
[Draft Criteria] ──> [Estimate Audience] ──> [Confirm & Send]
                                                   │
                                                   ▼
                                       [Batch Insert in MariaDB]
                                                   │
                                                   ▼
                                      [Async Redis SSE Fan-Out]
                                                   │
                                                   ▼
                                      [Read Telemetry Tracking]
```
