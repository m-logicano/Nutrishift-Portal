# Data Model: Egypt & Saudi Arabia Curated Locations

**Feature**: `043-egypt-saudi-locations`  
**Date**: 2026-11-08  
**Status**: Draft  

---

## 1. Domain Entities & Interfaces

### 1.1 Curated City / District (`CuratedCity`)
Represents an individual administrative city, markaz (center), or urban qism (district).

| Field | Type | Required | Description | Example |
| :--- | :--- | :--- | :--- | :--- |
| `name` | `string` | Yes | Standard English name | `"Nasr City"` / `"Al Khobar"` |
| `nameAr` | `string` | Yes | Standard Arabic name | `"مدينة نصر"` / `"الخبر"` |
| `code` | `string` | No | Optional district/city slug or code | `"nasr-city"` |

```typescript
export interface CuratedCity {
  name: string;
  nameAr: string;
  code?: string;
}
```

---

### 1.2 Curated State / Governorate (`CuratedState`)
Represents a first-level administrative division (governorate in Egypt, administrative region in Saudi Arabia).

| Field | Type | Required | Description | Example |
| :--- | :--- | :--- | :--- | :--- |
| `isoCode` | `string` | Yes | ISO 3166-2 division code | `"C"`, `"ALX"`, `"01"`, `"04"` |
| `name` | `string` | Yes | English region / governorate name | `"Cairo"`, `"Riyadh Region"` |
| `nameAr` | `string` | Yes | Arabic region / governorate name | `"القاهرة"`, `"منطقة الرياض"` |
| `cities` | `CuratedCity[]` | Yes | List of cities and districts belonging to this division | `[...]` |

```typescript
export interface CuratedState {
  isoCode: string;
  name: string;
  nameAr: string;
  cities: CuratedCity[];
}
```

---

### 1.3 Curated Country Dataset (`CuratedCountryDataset`)
Represents the top-level container for a nation's curated geographic divisions.

| Field | Type | Required | Description | Example |
| :--- | :--- | :--- | :--- | :--- |
| `countryCode` | `'EG' \| 'SA'` | Yes | ISO 3166-1 alpha-2 country code | `"EG"` |
| `countryName` | `string` | Yes | English country name | `"Egypt"` |
| `countryNameAr` | `string` | Yes | Arabic country name | `"مصر"` |
| `states` | `CuratedState[]` | Yes | Complete list of states / governorates | `[...]` |

```typescript
export interface CuratedCountryDataset {
  countryCode: 'EG' | 'SA';
  countryName: string;
  countryNameAr: string;
  states: CuratedState[];
}
```

---

### 1.4 Location Option (`LocationOption`)
Standard dropdown option contract returned to UI consumers by `location-helpers.ts`.

| Field | Type | Required | Description | Example |
| :--- | :--- | :--- | :--- | :--- |
| `label` | `string` | Yes | Localized label displayed in UI | `"مدينة نصر"` or `"Nasr City"` |
| `value` | `string` | Yes | Stored value (ISO code for state, localized name for city) | `"مدينة نصر"`, `"C"` |
| `phoneCode` | `string` | No | Phone country calling code (for country options) | `"20"` |

```typescript
export interface LocationOption {
  label: string;
  value: string;
  phoneCode?: string;
}
```

---

## 2. Validation Schemas (Zod)

To strictly adhere to Constitution Principle VI (Strict Type Safety & Boundary Validation), the datasets are validated via runtime Zod schemas:

```typescript
import { z } from 'zod';

export const CuratedCitySchema = z.object({
  name: z.string().min(1),
  nameAr: z.string().min(1),
  code: z.string().optional(),
});

export const CuratedStateSchema = z.object({
  isoCode: z.string().min(1),
  name: z.string().min(1),
  nameAr: z.string().min(1),
  cities: z.array(CuratedCitySchema).min(1),
});

export const CuratedCountryDatasetSchema = z.object({
  countryCode: z.enum(['EG', 'SA']),
  countryName: z.string().min(1),
  countryNameAr: z.string().min(1),
  states: z.array(CuratedStateSchema).min(1),
});
```

---

## 3. Relationships & Data Flow

```text
+------------------------------+
| CuratedCountryDataset        |
| (EG or SA JSON)              |
+--------------+---------------+
               | 1
               |
               | has many (27 for EG, 13 for SA)
               v
+--------------+---------------+
| CuratedState                 |
| isoCode: "C", nameAr: "القاهرة"|
+--------------+---------------+
               | 1
               |
               | has many (20-50 per state)
               v
+--------------+---------------+
| CuratedCity                  |
| nameAr: "مدينة نصر", name: "..."|
+------------------------------+
               |
               | mapped by location-helpers.ts
               v
+------------------------------+
| LocationOption[]             |
| label: "مدينة نصر"           |
| value: "مدينة نصر"           |
+------------------------------+
               |
               | selected in QuickPatientCreateDialog
               v
+------------------------------+
| ERPNext Patient Address      |
| city: "مدينة نصر"            |
| state: "القاهرة"             |
| country: "مصر"               |
+------------------------------+
```
