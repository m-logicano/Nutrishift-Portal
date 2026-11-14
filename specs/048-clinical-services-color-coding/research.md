# Research: 048-Clinical Services Localization & Centralized Color Coding

## Technical Decisions & Findings

### Decision 1: Architecture of the Centralized Presentation Registry

- **Context**:  
  Currently, appointment items in `AppointmentsDirectory.tsx`, `AppointmentsCalendarView.tsx`, and `QueuePatientCard.tsx` extract raw strings:
  `{appt.billingItem || appt.appointmentType || 'كشف عيادة'}`.
  ERPNext stores `billing_item` as an item code (e.g., `new_visit`), which results in raw snake_case leaking into the UI.
- **Decision**:  
  Decompose presentation into three decoupled layers:
  1. `src/config/service-presentation.config.ts`: Pure styling definitions (Tailwind classes, borders, badges, dot indicators, theme mappings, Lucide icon keys). Free of server-only dependencies so it can safely be imported anywhere.
  2. `src/copy/services.ts`: Localized dictionary supporting Arabic (`ar`) and English (`en`) for all clinical services, diagnostic scans, and subscription packages.
  3. `src/modules/catalog/domain/service-presentation.ts`: Domain presentation resolver (`resolveServicePresentation(code, locale)`) that maps raw codes, package IDs, or fallback appointment types into a strongly-typed presentation object:
     ```ts
     export interface ServicePresentation {
       key: string;
       category: ServiceCategory;
       name: string;
       badgeClass: string;
       dotClass: string;
       borderClass: string;
       iconName: string;
     }
     ```
  4. `src/components/ui/service-badge.tsx`: A lightweight, reusable UI component (`<ServiceBadge />`) with options for displaying the icon, dot, or compact tag.
- **Rationale**:  
  Adheres to the Project Constitution Principle II (No Hardcoded Values) and Principle V (View-Component Separation). Client components can import `<ServiceBadge />` without dragging in server-only ERPNext gateways.
- **Alternatives Considered**:  
  - *Storing localized labels directly in ERPNext MariaDB*: Rejected because MariaDB item docs in ERPNext are monolithic single-language fields (`item_name`) and updating ERPNext DocType translations requires Frappe translation files not easily synced per client session.
  - *Ad-hoc switch/case inside `AppointmentsDirectory.tsx`*: Rejected as an anti-pattern violating Single Responsibility and DRY.

---

### Decision 2: Canonical Clinical Nutrition Services & Code Aliasing

- **Context**:  
  The user specified three primary nutrition services:
  1. `كشف تغذية` (Nutrition Initial Consultation / Examination)
  2. `متابعة تغذية أولى` (Nutrition Follow-up 1)
  3. `متابعة تغذية ثانية` (Nutrition Follow-up 2)
  Existing code uses `new_visit`, `1st_revisit`, and `2nd_revisit`, and seeders have `كشف جديد`, `اعادة كشف ( اول مرة )`, and `اعادة كشف ( ثاني مرة )`.
- **Decision**:  
  - Treat the 3 services as canonical:
    - Code `new_visit` (alias `nutrition_consultation`, `consultation`):
      - Arabic: `كشف تغذية`
      - English: `Nutrition Consultation`
      - Type: `consultation`, Duration: 30 min, Standard Rate: 200 EGP
    - Code `1st_revisit` (alias `nutrition_followup_1`, `followup_1`):
      - Arabic: `متابعة تغذية أولى`
      - English: `Nutrition Follow-up 1`
      - Type: `follow_up`, Duration: 20 min, Standard Rate: 100 EGP
    - Code `2nd_revisit` (alias `nutrition_followup_2`, `followup_2`):
      - Arabic: `متابعة تغذية ثانية`
      - English: `Nutrition Follow-up 2`
      - Type: `follow_up`, Duration: 20 min, Standard Rate: 100 EGP
  - In `src/modules/catalog/service.ts`, update `CLINICAL_SERVICE_NAMES`:
    ```ts
    new_visit: 'كشف تغذية',
    '1st_revisit': 'متابعة تغذية أولى',
    '2nd_revisit': 'متابعة تغذية ثانية',
    ```
  - In `erpnext_hms_seeders/data/02_service_items.csv`, update item names to match these canonical clinical terms.
  - In `resolveServicePresentation()`, support case-insensitive normalized lookup with aliases so existing appointments already booked with `new_visit` immediately render as `كشف تغذية` without requiring database data migrations.
- **Rationale**:  
  Preserves backwards compatibility with ERPNext records and existing test suites while immediately delivering the requested clinical naming in the UI.

---

### Decision 3: Semantic Color Palette & Accessibility (WCAG AA)

- **Context**:  
  A visual system is needed to make the appointment table easily scannable by receptionists and doctors.
- **Decision**:  
  Define explicit semantic color tokens:
  | Category | Service Examples | Palette Key | Tailwind Badge Classes | Indicator Dot |
  |---|---|---|---|---|
  | `consultation` | `new_visit`, `consultation`, `كشف تغذية` | Emerald | `bg-emerald-50 text-emerald-800 border-emerald-300 dark:bg-emerald-950/40 dark:text-emerald-300` | `bg-emerald-500` |
  | `follow_up_1` | `1st_revisit`, `متابعة تغذية أولى` | Sky / Blue | `bg-sky-50 text-sky-800 border-sky-300 dark:bg-sky-950/40 dark:text-sky-300` | `bg-sky-500` |
  | `follow_up_2` | `2nd_revisit`, `متابعة تغذية ثانية` | Indigo | `bg-indigo-50 text-indigo-800 border-indigo-300 dark:bg-indigo-950/40 dark:text-indigo-300` | `bg-indigo-500` |
  | `vip` | `vip_visit`, `كشف مميز` | Amber / Gold | `bg-amber-50 text-amber-800 border-amber-300 dark:bg-amber-950/40 dark:text-amber-300` | `bg-amber-500` |
  | `free` | `free_visit`, `كشف مجاني` | Slate | `bg-slate-100 text-slate-700 border-slate-300 dark:bg-slate-800 dark:text-slate-300` | `bg-slate-500` |
  | `inbody_scan` | `inbody_scan`, `SRV-INBODY-770`, `ecg` | Teal | `bg-teal-50 text-teal-800 border-teal-300 dark:bg-teal-950/40 dark:text-teal-300` | `bg-teal-500` |
  | `package` | `prod_*`, `SRV-NUTRI-PLAN-*`, `pkg-*` | Purple | `bg-purple-50 text-purple-800 border-purple-300 dark:bg-purple-950/40 dark:text-purple-300` | `bg-purple-500` |
  | `online` | `online_nutrition_program`, `telehealth` | Rose | `bg-rose-50 text-rose-800 border-rose-300 dark:bg-rose-950/40 dark:text-rose-300` | `bg-rose-500` |
  | `default` | Unknown services | Zinc | `bg-zinc-100 text-zinc-800 border-zinc-200 dark:bg-zinc-800 dark:text-zinc-200` | `bg-zinc-400` |
- **Rationale**:  
  All color pairs have a contrast ratio of ≥ 5:1 on light backgrounds, exceeding WCAG AA minimum standards (4.5:1).
