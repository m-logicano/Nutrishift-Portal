# Design Document: Dynamic ERPNext Catalog & Ghost CMS Topics Integration

**Date**: 2026-10-29  
**Status**: Pending Review / Approved by User  
**Topic**: Replace hardcoded dummy UI content across Nutrishift Portal with live ERPNext Marley HMS catalog and Ghost CMS educational posts.

---

## 1. Intent & Context

The Nutrishift Portal currently has hardcoded dummy data on several public and protected pages (`/products`, `/packages`, `/topics`, `/dashboard`, and the public homepage `/`). 

Meanwhile, the live backend systems already contain rich real data:
- **ERPNext (Marley HMS)**:
  - `Item` documents under group `Products` with custom fields: `marketing_title_ar`, `marketing_subtitle_ar`, `cover_image_url`, `digital_file_url`, `digital_files`, `item_slug`.
  - `Item` documents under group `Nutrition Services` representing care packages.
  - `Item Price` records with real selling prices in `EGP`, `SAR`, `AED`, and `USD`.
  - `Sales Invoice` records with line items detailing items purchased by specific customers.
- **Ghost CMS**:
  - Educational articles, published posts, and rich metadata (tags, feature images, excerpts, slugs).

The goal is to replace all dummy mock arrays and static cards with unified, cached, server-side data loaders that query ERPNext and Ghost CMS directly.

---

## 2. Goals, Non-Goals & Anti-Goals

### Goals
- Fetch real digital products and guides dynamically from ERPNext `Item` & `Item Price`.
- Dynamically detect purchased products for the logged-in user by querying `Sales Invoice` line items for the user's `customerId`.
- Fetch real care packages and subscription tiers dynamically from ERPNext `Nutrition Services` items.
- Fetch real educational articles and posts dynamically from Ghost CMS Admin API (`/ghost/api/admin/posts/?filter=status:published`).
- Surface live Ghost posts and live ERPNext products on the user's dashboard (`/dashboard`) highlights.
- Implement Zod schema validation and Next.js 16 cache tags (`doctype-item`, `ghost-posts`) for instant on-demand webhook revalidation.
- Provide clean, elegant empty states and loading/error fallbacks when a user has no purchases or when content is being drafted.

### Non-Goals
- Changing the checkout gateway logic (Stripe & WhatsApp checkout flows remain intact, but receive real item codes and prices).
- Modifying clinical vital signs calculation or appointments logic (already integrated with ERPNext).
- Building an in-portal Ghost post editor (Ghost posts are authored in Ghost Admin).

### Anti-Goals
- Hardcoding fallback products or prices in application code when ERPNext is reachable.
- Direct client-side fetching that leaks API tokens or creates layout shifting.
- Bypassing the established `erpFetch` and `getGhostAdminToken` infrastructure.

---

## 3. Approaches Considered

### Approach 1: Unified Server Services with Zod Validation & Cache Tags (Chosen)
- **Architecture**:
  - Add typed functions `getStoreProducts()`, `getStorePackages()`, and `getPatientPurchasedItemCodes()` to `src/lib/erpnext/services.ts`.
  - Add `getGhostPosts()` to `src/lib/ghost/posts.ts` using the existing `getGhostAdminToken()` signer.
  - Server components (`/products`, `/packages`, `/topics`, `/dashboard`, `/`) call these services directly.
  - Responses are cached using Next.js 16 tags (`tags: ['doctype-item']`, `tags: ['ghost-posts']`), supporting immediate purge when webhooks trigger.
- **Trade-offs**: Robust, type-safe, performant, consistent with the rest of the portal.

### Approach 2: Ad-Hoc Route Queries
- **Architecture**: Each page calls `fetch()` directly without shared models or Zod schemas.
- **Trade-offs**: Fast to write initially, but fragments error handling, lacks cache tagging, and creates technical debt.

### Approach 3: Client-side SWR / TanStack Query via Route Proxies
- **Architecture**: API routes `/api/products` and `/api/topics` consumed on the client.
- **Trade-offs**: Introduces client-side waterfalls, layout shift, and unnecessary boilerplate when Server Components can render immediately.

**Decision**: Approach 1 was selected by user agreement.

---

## 4. System Architecture & Data Models

### 4.1 ERPNext Schema Definitions (`src/lib/erpnext/types.ts`)

```typescript
export const StoreProductItemSchema = z.object({
  name: z.string(), // e.g. "prod_ideal-weight-secrets-no-diet"
  item_code: z.string().optional(),
  item_name: z.string(),
  item_group: z.string(),
  marketing_title_ar: z.string().nullable().optional(),
  marketing_subtitle_ar: z.string().nullable().optional(),
  highlights_ar: z.string().nullable().optional(),
  description: z.string().nullable().optional(),
  cover_image_url: z.string().nullable().optional(),
  digital_file_url: z.string().nullable().optional(),
  item_slug: z.string().nullable().optional(),
  website_slug: z.string().nullable().optional(),
  is_published_on_web: z.number().optional().default(1),
});

export const ItemPriceSchema = z.object({
  name: z.string(),
  item_code: z.string(),
  price_list: z.string(),
  price_list_rate: z.number(),
  currency: z.string(),
});
```

### 4.2 Ghost CMS Schema Definitions (`src/lib/ghost/types.ts`)

```typescript
export const GhostPostSchema = z.object({
  id: z.string(),
  uuid: z.string(),
  title: z.string(),
  slug: z.string(),
  html: z.string().nullable().optional(),
  excerpt: z.string().nullable().optional(),
  feature_image: z.string().nullable().optional(),
  featured: z.boolean().optional(),
  status: z.string(),
  created_at: z.string().optional(),
  published_at: z.string().nullable().optional(),
  reading_time: z.number().optional(),
  tags: z.array(z.object({
    id: z.string(),
    name: z.string(),
    slug: z.string(),
  })).optional().default([]),
  primary_tag: z.object({
    id: z.string(),
    name: z.string(),
    slug: z.string(),
  }).nullable().optional(),
});
```

---

## 5. Implementation Specifications

### 5.1 Service Layer

1. **`src/lib/erpnext/services.ts`**:
   - `getStoreProducts()`: Queries ERPNext `Item` with `item_group = 'Products'`, joins with `Item Price` for active currency rates (`EGP`, `SAR`, `AED`, `USD`). Returns clean normalized product objects.
   - `getStorePackages()`: Queries ERPNext `Item` with `item_group = 'Nutrition Services'`, joins with `Item Price`. Extracts bullet points and highlights.
   - `getPatientPurchasedItemCodes(customerId: string)`: Queries `Sales Invoice` for customer and extracts all distinct purchased `item_code` values where `docstatus = 1`.

2. **`src/lib/ghost/posts.ts`**:
   - `getGhostPosts(limit?: number)`: Authenticates with short-lived JWT from `getGhostAdminToken()`. Queries `/ghost/api/admin/posts/?limit=...&include=tags,authors&filter=status:published` with Next.js cache tag `ghost-posts` (TTL 300s). Falls back gracefully if Ghost host is unreachable or contains no posts.

### 5.2 UI Routes & Components

1. **`/products` (`src/app/(portal)/products/page.tsx`)**:
   - Calls `requireAuth()` to get `customerId`.
   - Calls `getStoreProducts()` and `getPatientPurchasedItemCodes(customerId)`.
   - Splits products into:
     - **Purchased Library ("كتبي وأدلتي المقتناة")**: Items whose `name` or `item_code` is in `purchasedItemCodes`. Shows "فتح الكتاب / تحميل 📖" leading directly to `digital_file_url` or viewer. If none purchased, shows an encouraging banner.
     - **Catalog ("أدلة إكلينيكية مقترحة لرحلتك")**: Items not yet purchased, showing Arabic title, subtitle, cover image, and localized EGP/USD price with purchase CTA.

2. **`/packages` (`src/app/(portal)/packages/page.tsx`)**:
   - Fetches live packages using `getStorePackages()`.
   - Renders tier cards with live ERPNext item names, descriptions, and prices.

3. **`/topics` (`src/app/(portal)/topics/page.tsx`)**:
   - Fetches live posts from `getGhostPosts()`.
   - Renders Ghost posts grid with feature image, tags, reading time, excerpt, and external/internal read link.
   - Includes friendly fallback if zero published posts exist yet.

4. **`/dashboard` (`src/app/(portal)/dashboard/page.tsx`)**:
   - Replaces the hardcoded "الموضوعات الطبية" card with the latest published Ghost article.
   - Replaces the hardcoded "أدلة مقترحة لكِ" card with the featured product from `getStoreProducts()`.

5. **Public Homepage (`src/app/page.tsx`)**:
   - Replaces hardcoded package prices with live package data from `getStorePackages()`.

---

## 6. What Is Left to the Builder

- Exact CSS adjustments to ensure Ghost feature images look seamless in the Ghost Portal theme layout.
- Fallback image placeholder when an ERPNext product or Ghost post has no cover image.
- Formatting of multi-currency price tags (e.g., displaying `199 ج.م` or `SAR 29`).
