# Design Document: Admin Console Collapsible Sidebar, Nutrishift Real Logo, and Modern Arabic Typography

## Intent & The Why
The Nutrishift Clinic Admin Console currently uses a horizontal top navigation bar that is running out of space as new administrative features and operational workflows are added. To accommodate future expansion, improve ergonomic navigation, strengthen clinical branding, and enhance Arabic readability, the navigation must transition to an expandable/collapsible vertical sidebar, feature the genuine Nutrishift logo, and adopt modern Arabic typography (Alexandria, Cairo, Zain).

---

## Goals, Non-Goals, and Anti-Goals

### Goals
1. **Collapsible Vertical Sidebar**:
   - Provide an expandable/collapsible sidebar on the right (RTL), defaulting to open (`w-64` / 256px) and collapsible into icons-only (`w-20` / 80px).
   - Categorize navigation into clear sections (العمليات والمتابعة, الملفات والخطط, النظام والتهيئة) with room for numerous future sections.
   - Smooth CSS transitions (`transition-all duration-300`) with hover tooltips/labels when collapsed.
   - Preserve staff identity, quick portal switch (`/dashboard`), and sign-out actions.
   - Maintain mobile responsiveness via the existing `MobileNavDrawer`.
2. **Official Nutrishift Logo Integration**:
   - Replace placeholder shield icon with the genuine Nutrishift logo (`/assets/images/logo_Nutri-General_smooth_lines.jpg` or `/logo_Nutri-General_smooth_lines.jpg`).
   - Neatly styled with soft rounded border, subtle shadow, and brand title in both expanded and collapsed states.
3. **Typography Elevation (Alexandria, Cairo, Zain)**:
   - Import Google Fonts for `Alexandria` (weights 300..900), `Cairo` (weights 400..900), and `Zain` (weights 300..900).
   - Configure font stack prioritizing `'Alexandria', 'Cairo', 'Zain', sans-serif` for admin headings, UI controls, navigation items, and data tables.
4. **Clean Top Bar**:
   - Maintain a streamlined top bar on the main content area with breadcrumbs/page title context, `Ctrl+K` CommandPalette search, and staff quick info.

### Non-Goals
- Modifying portal patient-facing views (patient dashboard, diet plan viewer, etc.).
- Changing API routes or backend authentication logic.

### Anti-Goals
- Cluttered, fixed-only sidebars that consume unnecessary screen width on laptops without an option to collapse.
- Heavy JavaScript-bloated layout shift or flickering during page loads.

---

## Constraints
- **RTL Direction**: Primary sidebar positioned on the right side of the screen (`right: 0`, margin/padding on appropriate RTL axes).
- **Next.js 15 App Router**: Server layout (`AdminLayout`) wraps client components cleanly without breaking server-rendered data or guards (`requireStaff`).
- **Tailwind CSS v4 & shadcn/ui**: Consistent with established pearl slate (`#F8FAFC`), emerald (`#059669`), and royal gold (`#C59B48`) theme variables.

---

## Approaches Considered & Chosen

### Approach 1: Reactive Client Sidebar with Smooth Transitions & Tooltips (CHOSEN)
- **Description**: A dedicated `AdminSidebar` client component managing `isCollapsed` state (defaulting to open, persisted in `localStorage`).
- **Trade-offs**: Fast, zero latency toggling, clean icon tooltips, smooth layout animations, standard shadcn/Next.js dashboard architecture.
- **Why Chosen**: User explicitly approved this approach for its responsiveness, aesthetic polish, and seamless default-open state.

### Approach 2: Server Cookie-Driven Collapsible Sidebar (Alternative)
- **Description**: Storing sidebar state strictly in HTTP cookies read on the server.
- **Trade-offs**: Slightly slower toggling; requires cookie mutation endpoints or server actions.

---

## Technical Details & Component Architecture

### 1. `AdminSidebar` Component (`src/components/admin/AdminSidebar.tsx`)
- Props: `staffRole?: string`, `staffName?: string`, `staffEmail?: string`.
- State: `isCollapsed` (boolean, defaults to `false`, syncs with `localStorage.getItem('nutrishift_admin_sidebar_collapsed')`).
- Header:
  - Official Nutrishift logo image (`/logo_Nutri-General_smooth_lines.jpg`).
  - Clinic title ("نيوتري شيفت") and subtitle ("لوحة الإدارة الإكلينيكية") with gold badge ("إدارة").
  - Collapse toggle button (`ChevronRight` / `ChevronLeft` or `PanelRightClose` / `PanelRightOpen`) with tooltip.
- Navigation Groups:
  1. **العمليات والمتابعة**:
     - الرئيسية (`/admin/dashboard`) - `LayoutDashboard`
     - مكتب الحجوزات (`/admin/appointments`) - `CalendarDays`
     - سجل المرضى (`/admin/patients`) - `Users`
  2. **الملفات والخطط**:
     - خزينة الخطط والمستندات (`/admin/documents`) - `FileText`
  3. **النظام والتهيئة**:
     - القيم الافتراضية للعيادة (`/admin/settings`) - `Sliders` (Staff role `admin` only)
     - حالة الطوابير والعمليات (`/admin/ops`) - `Activity`
- Footer:
  - Staff user avatar & role badge.
  - Portal switch button to `/dashboard` ("بوابة المريض").
  - Logout button (`/api/auth/signout`).

### 2. Layout Integration (`src/app/admin/layout.tsx`)
- Replaces the top horizontal `<header>` nav with:
  - `<AdminSidebar staffRole={staff.staffRole} staffName={staff.name} staffEmail={staff.email} />`
  - A responsive flex layout: Desktop displays sidebar on the right, main content on the left (RTL).
  - A slim sticky topbar for mobile drawer, page search (`CommandPalette`), and quick actions.

### 3. Font Integration (`src/app/layout.tsx` & `src/app/globals.css`)
- In `src/app/layout.tsx`:
  - Google Fonts link: `https://fonts.googleapis.com/css2?family=Alexandria:wght@300;400;500;600;700;800;900&family=Cairo:wght@400;500;600;700;800;900&family=Zain:wght@300;400;700;800;900&display=swap`.
- In `src/app/globals.css`:
  - Update `.admin-root` and body font stacks to `'Alexandria', 'Cairo', 'Zain', system-ui, -apple-system, sans-serif`.
  - Provide utility classes if needed (`font-alexandria`, `font-cairo`, `font-zain`).

---

## What's Left to the Builder
- Implementing `AdminSidebar.tsx` with clean RTL styling, smooth transitions, and tooltips.
- Integrating `AdminSidebar` into `src/app/admin/layout.tsx` while keeping `MobileNavDrawer` for mobile breakpoints.
- Updating font stylesheets in `src/app/layout.tsx` and `src/app/globals.css`.
- Verifying all existing tests pass and taking a visual check / test run.
