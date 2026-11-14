# Data Model: 048-Clinical Services Localization & Centralized Color Coding

## 1. Domain Types & Enums

### 1.1 Service Category Enum

Categorizes clinical offerings into distinct visual and operational tiers:

```ts
export type ServiceCategory =
  | 'consultation'   // Initial consultation / exam (كشف تغذية)
  | 'follow_up_1'    // First follow-up (متابعة تغذية أولى)
  | 'follow_up_2'    // Second follow-up (متابعة تغذية ثانية)
  | 'vip'            // VIP premium consultation
  | 'free'           // Exception / free visit
  | 'inbody_scan'    // Diagnostic body scan / tests
  | 'package'        // Bundled service package / subscription unit
  | 'online'         // Telehealth / remote care session
  | 'general';       // Auxiliary or uncategorized clinical service
```

---

### 1.2 Service Presentation Schema

Represents the complete visual and linguistic specification of a service or package ready for UI rendering:

```ts
import { z } from 'zod';

export const ServicePresentationSchema = z.object({
  /** Canonical or normalized service/package identifier */
  key: z.string().min(1),
  
  /** High-level service category for layout and filtering */
  category: z.enum([
    'consultation',
    'follow_up_1',
    'follow_up_2',
    'vip',
    'free',
    'inbody_scan',
    'package',
    'online',
    'general',
  ]),
  
  /** Localized display label (Arabic or English) */
  name: z.string().min(1),
  
  /** Optional secondary subtitle or description */
  description: z.string().optional(),
  
  /** Complete Tailwind CSS class names for badge background, text, and border */
  badgeClass: z.string().min(1),
  
  /** CSS class for status dot indicator */
  dotClass: z.string().min(1),
  
  /** CSS class for borders or accent bars */
  borderClass: z.string().min(1),
  
  /** Named icon identifier for rendering dynamic Lucide icons */
  iconName: z.enum([
    'Stethoscope',
    'CalendarCheck',
    'Clock',
    'Sparkles',
    'Gift',
    'Scale',
    'Package',
    'Video',
    'Activity',
  ]),
});

export type ServicePresentation = z.infer<typeof ServicePresentationSchema>;
```

---

### 1.3 Service Color Token Definition

Configuration contract for theme styling tokens in `src/config/service-presentation.config.ts`:

```ts
export interface ServiceColorToken {
  badge: string;
  dot: string;
  border: string;
  subtleBg: string;
  iconName: ServicePresentation['iconName'];
}

export type ServiceCategoryTokens = Record<ServiceCategory, ServiceColorToken>;
```

---

## 2. Canonical Nutrition Services Matrix

| Service Identifier | Canonical Aliases | Service Type | Category | Default Duration | Standard Rate (EGP) | Arabic Display Name | English Display Name | Palette |
|---|---|---|---|---|---|---|---|---|
| `new_visit` | `nutrition_consultation`, `consultation`, `كشف تغذية` | `consultation` | `consultation` | 30 min | 200 | كشف تغذية | Nutrition Consultation | Emerald |
| `1st_revisit` | `nutrition_followup_1`, `followup_1`, `متابعة تغذية أولى` | `follow_up` | `follow_up_1` | 20 min | 100 | متابعة تغذية أولى | Nutrition Follow-up 1 | Sky |
| `2nd_revisit` | `nutrition_followup_2`, `followup_2`, `متابعة تغذية ثانية` | `follow_up` | `follow_up_2` | 20 min | 100 | متابعة تغذية ثانية | Nutrition Follow-up 2 | Indigo |
| `vip_visit` | `vip_consultation`, `كشف مميز` | `consultation` | `vip` | 45 min | 300 | كشف استشاري مميز (VIP) | VIP Consultation | Amber |
| `free_visit` | `كشف مجاني` | `consultation` | `free` | 30 min | 0 | كشف مجاني (استثنائي) | Free Consultation | Slate |
| `inbody_scan` | `SRV-INBODY-770`, `ecg` | `inbody_scan` | `inbody_scan` | 15 min | 150 | فحص تكوين الجسم (InBody) | InBody Scan | Teal |
| `package_session` | `prod_*`, `SRV-NUTRI-PLAN-*` | `package_session` | `package` | 30 min | Variable | باقة رعاية ومتابعة | Nutrition Package | Purple |
| `online_care` | `online_nutrition_program`, `telehealth` | `online_nutrition_program` | `online` | 30 min | 350 | جلسة رعاية أونلاين | Online Telehealth Session | Rose |

---

## 3. Relationships & Data Flow

```
+-------------------------------------------------------------+
|                      ERPNext Database                        |
|  Item / Patient Appointment (stores raw billing_item code)   |
+-------------------------------------------------------------+
                              |
                              v
+-------------------------------------------------------------+
|          src/modules/catalog/domain/service-presentation.ts  |
|             resolveServicePresentation(code, locale)         |
|                                                             |
|   Lookup:                                                   |
|   - Matches code against canonical dictionary & aliases     |
|   - Resolves localized name from src/copy/services.ts       |
|   - Merges Tailwind styles from service-presentation.config |
+-------------------------------------------------------------+
                              |
                              v
+-------------------------------------------------------------+
|             src/components/ui/service-badge.tsx             |
|   <ServiceBadge serviceCode={...} fallbackType={...} />     |
+-------------------------------------------------------------+
          |                         |                    |
          v                         v                    v
AppointmentsDirectory.tsx  AppointmentsCalendarView   Queue Cards
  (Table View Cells)         (Event Popovers)         (Patient Cards)
```
