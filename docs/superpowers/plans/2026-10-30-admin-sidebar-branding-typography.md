# Admin Console Collapsible Sidebar, Nutrishift Logo, and Modern Typography Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Transform the Nutrishift Admin Console layout from a horizontal navbar to a reactive collapsible vertical sidebar, display the authentic Nutrishift logo, and apply modern Arabic typography (Alexandria, Cairo, Zain).

**Architecture:** A client-side collapsible sidebar (`AdminSidebar.tsx`) with localStorage persistence and icon tooltips, positioned on the right for RTL layout, integrated into `src/app/admin/layout.tsx` alongside a lightweight context top-bar. Global Google Fonts injection delivers Alexandria as primary UI typography with Cairo and Zain support.

**Tech Stack:** Next.js 15 (App Router), React 19, Tailwind CSS v4, Lucide React, Vitest.

**Spec:** `docs/superpowers/specs/2026-10-30-admin-sidebar-branding-typography-design.md`

## Global Constraints
- Layout direction: RTL (`dir="rtl"`) with sidebar anchored on the right.
- Default state: Sidebar defaults to open (`isCollapsed = false`).
- Color palette: Medical Pearl Slate (`#F8FAFC`), Emerald (`#059669`), Royal Gold (`#C59B48`), Slate (`#0F172A`).
- Fonts: Google Fonts `Alexandria`, `Cairo`, and `Zain`.
- Logo: Official Nutrishift logo asset at `/logo_Nutri-General_smooth_lines.jpg`.

## Review Focus
1. First render SSR flash of collapsed state: Ensure default is always open on SSR and localStorage only read on mount.
2. Tooltips in collapsed mode: Each icon link must display a clear title/tooltip when collapsed so users know where they are navigating.
3. Mobile drawer compatibility: Small screens (< lg) must continue to access full navigation seamlessly without double scrollbars.
4. Active route matching: Currently active link must be highlighted with emerald accent in both expanded and collapsed states.
5. Role-based visibility: Settings link (`/admin/settings`) must remain restricted to `admin` staff role.

---

### Task 1: Arabic Typography Integration (Alexandria, Cairo, Zain)

**Files:**
- Modify: `src/app/layout.tsx:20-27`
- Modify: `src/app/globals.css:103-162`
- Test: `test/admin-typography.test.ts`

**Interfaces:**
- Consumes: Google Fonts API URL loading `Alexandria`, `Cairo`, `Zain`.
- Produces: CSS font family variables and class utilities for `'Alexandria', 'Cairo', 'Zain', sans-serif`.

- [ ] **Step 1: Write test for font configuration**

Create `test/admin-typography.test.ts`:
```typescript
import { describe, it, expect } from 'vitest';
import fs from 'fs';
import path from 'path';

describe('Admin Typography Configuration', () => {
  it('imports Alexandria, Cairo, and Zain in RootLayout', () => {
    const layoutContent = fs.readFileSync(path.resolve(__dirname, '../src/app/layout.tsx'), 'utf-8');
    expect(layoutContent).toContain('family=Alexandria');
    expect(layoutContent).toContain('family=Cairo');
    expect(layoutContent).toContain('family=Zain');
  });

  it('declares Alexandria in globals.css admin font stack', () => {
    const cssContent = fs.readFileSync(path.resolve(__dirname, '../src/app/globals.css'), 'utf-8');
    expect(cssContent).toMatch(/Alexandria.*Cairo.*Zain/);
  });
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `pnpm vitest run test/admin-typography.test.ts`
Expected: FAIL (Alexandria and Zain not yet found in layout.tsx or globals.css).

- [ ] **Step 3: Update `src/app/layout.tsx` and `src/app/globals.css`**

In `src/app/layout.tsx`, update Google Fonts `<link>`:
```html
<link
  href="https://fonts.googleapis.com/css2?family=Alexandria:wght@300;400;500;600;700;800;900&family=Cairo:wght@400;500;600;700;800;900&family=Zain:wght@300;400;700;800;900&family=Plus+Jakarta+Sans:wght@500;600;700;800&display=swap"
  rel="stylesheet"
/>
```

In `src/app/globals.css`, update font-family stacks:
```css
body {
  font-family: 'Alexandria', 'Cairo', 'Zain', system-ui, -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif !important;
  ...
}

.admin-root,
.admin-root h1,
.admin-root h2,
.admin-root h3,
.admin-root h4,
.admin-root h5,
.admin-root h6,
.admin-root button,
.admin-root input,
.admin-root select,
.admin-root textarea {
  font-family: 'Alexandria', 'Cairo', 'Zain', system-ui, -apple-system, sans-serif !important;
}
```

- [ ] **Step 4: Run test to verify it passes**

Run: `pnpm vitest run test/admin-typography.test.ts`
Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add src/app/layout.tsx src/app/globals.css test/admin-typography.test.ts
git commit -m "style(admin): integrate Alexandria, Cairo, and Zain typography"
```

---

### Task 2: Create Reactive Collapsible `AdminSidebar` Component

**Files:**
- Create: `src/components/admin/AdminSidebar.tsx`
- Test: `test/admin-sidebar.test.ts`

**Interfaces:**
- Consumes:
  - `staffRole?: string`
  - `staffName?: string`
  - `staffEmail?: string`
- Produces: Collapsible sidebar React component with categorized navigation, Nutrishift logo, tooltips, and state toggle.

- [ ] **Step 1: Write test for `AdminSidebar` component structure and roles**

Create `test/admin-sidebar.test.ts`:
```typescript
import { describe, it, expect } from 'vitest';
import fs from 'fs';
import path from 'path';

describe('AdminSidebar Component', () => {
  it('contains the official Nutrishift logo and navigation categories', () => {
    const sidebarCode = fs.readFileSync(path.resolve(__dirname, '../src/components/admin/AdminSidebar.tsx'), 'utf-8');
    expect(sidebarCode).toContain('logo_Nutri-General_smooth_lines.jpg');
    expect(sidebarCode).toContain('/admin/dashboard');
    expect(sidebarCode).toContain('/admin/appointments');
    expect(sidebarCode).toContain('/admin/patients');
    expect(sidebarCode).toContain('/admin/documents');
    expect(sidebarCode).toContain('/admin/ops');
  });

  it('handles role-based access for settings route', () => {
    const sidebarCode = fs.readFileSync(path.resolve(__dirname, '../src/components/admin/AdminSidebar.tsx'), 'utf-8');
    expect(sidebarCode).toContain("staffRole === 'admin'");
    expect(sidebarCode).toContain('/admin/settings');
  });

  it('supports collapsed state and toggle persistence', () => {
    const sidebarCode = fs.readFileSync(path.resolve(__dirname, '../src/components/admin/AdminSidebar.tsx'), 'utf-8');
    expect(sidebarCode).toContain('isCollapsed');
    expect(sidebarCode).toContain('setIsCollapsed');
    expect(sidebarCode).toContain('nutrishift_admin_sidebar_collapsed');
  });
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `pnpm vitest run test/admin-sidebar.test.ts`
Expected: FAIL (file does not exist).

- [ ] **Step 3: Implement `src/components/admin/AdminSidebar.tsx`**

Implement `AdminSidebar` client component:
- State `isCollapsed` initialized to `false` (default open).
- In `useEffect`, read `localStorage.getItem('nutrishift_admin_sidebar_collapsed')` and sync.
- Toggle button flipping state and writing to `localStorage`.
- Official logo from `/logo_Nutri-General_smooth_lines.jpg` with fallback and clinic title.
- Navigation grouped into sections:
  1. **العمليات والمتابعة**: Dashboard, Appointments, Patients.
  2. **الملفات والخطط**: Documents.
  3. **النظام والعيادة**: Settings (if admin), System Ops.
- In collapsed mode: Width shrinks to `w-20` (80px), hides text, centers icons with HTML `title` attributes for tooltips.
- In expanded mode: Width `w-64` (256px), shows group headings, labels, badges, and clinic metadata.
- Bottom card: Staff avatar/name, role label, Patient Portal link (`/dashboard`), Logout button.

- [ ] **Step 4: Run test to verify it passes**

Run: `pnpm vitest run test/admin-sidebar.test.ts`
Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add src/components/admin/AdminSidebar.tsx test/admin-sidebar.test.ts
git commit -m "feat(admin): implement collapsible AdminSidebar with real logo"
```

---

### Task 3: Integrate `AdminSidebar` into `src/app/admin/layout.tsx`

**Files:**
- Modify: `src/app/admin/layout.tsx`
- Test: `test/admin-layout-structure.test.ts`

**Interfaces:**
- Consumes: `requireStaff()` from `@/lib/auth/guards`, `AdminSidebar` from `@/components/admin/AdminSidebar`.
- Produces: Two-column responsive admin shell (Sidebar on right for RTL, main workspace with topbar on left).

- [ ] **Step 1: Write test for AdminLayout structure**

Create `test/admin-layout-structure.test.ts`:
```typescript
import { describe, it, expect } from 'vitest';
import fs from 'fs';
import path from 'path';

describe('AdminLayout Structure', () => {
  it('renders AdminSidebar instead of horizontal navigation in header', () => {
    const layoutCode = fs.readFileSync(path.resolve(__dirname, '../src/app/admin/layout.tsx'), 'utf-8');
    expect(layoutCode).toContain('<AdminSidebar');
    expect(layoutCode).not.toContain('<nav className="hidden lg:flex items-center gap-1.5 mr-2">');
  });

  it('preserves CommandPalette search and MobileNavDrawer in topbar', () => {
    const layoutCode = fs.readFileSync(path.resolve(__dirname, '../src/app/admin/layout.tsx'), 'utf-8');
    expect(layoutCode).toContain('<CommandPalette');
    expect(layoutCode).toContain('<MobileNavDrawer');
  });
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `pnpm vitest run test/admin-layout-structure.test.ts`
Expected: FAIL.

- [ ] **Step 3: Update `src/app/admin/layout.tsx`**

Refactor `AdminLayout`:
- Wrap layout in a horizontal flex container for desktop:
  ```tsx
  <div className="admin-root min-h-screen bg-[#F8FAFC] text-slate-900 flex font-sans w-full" dir="rtl">
    <AdminBodyClass />
    {/* Desktop Sidebar (hidden on mobile, visible on lg+) */}
    <div className="hidden lg:block shrink-0">
      <AdminSidebar
        staffRole={staff.staffRole}
        staffName={staff.name || undefined}
        staffEmail={staff.email}
      />
    </div>

    {/* Main Content Column */}
    <div className="flex-1 flex flex-col min-w-0 min-h-screen overflow-x-hidden">
      {/* Streamlined Top Bar */}
      <header className="border-b border-slate-200/90 bg-white/95 backdrop-blur-md sticky top-0 z-30 w-full shadow-xs">
        <div className="px-4 sm:px-6 lg:px-8 py-3 flex items-center justify-between w-full">
          {/* Left/Start: Mobile Hamburger Drawer & Quick breadcrumb */}
          <div className="flex items-center gap-3">
            <div className="lg:hidden">
              <MobileNavDrawer staffRole={staff.staffRole} staffName={staff.name || staff.email} />
            </div>
            <div className="font-semibold text-sm text-slate-700 flex items-center gap-2">
              <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse" />
              <span>لوحة الإدارة الإكلينيكية</span>
            </div>
          </div>

          {/* Right/End: Quick Search & Status */}
          <div className="flex items-center gap-3">
            <CommandPalette />
            <div className="hidden sm:flex flex-col text-left border-l border-slate-200 pl-4">
              <span className="text-sm font-semibold text-slate-900">{staff.name || staff.email}</span>
              <span className="text-xs text-emerald-700 font-medium">{roleLabel}</span>
            </div>
            <Link
              href="/dashboard"
              className="text-xs px-3 py-1.5 rounded-xl bg-slate-100 text-slate-700 hover:bg-slate-200 hover:text-slate-900 border border-slate-200 transition flex items-center gap-1.5 shrink-0"
              title="بوابة المرضى"
            >
              <span>بوابة المريض</span>
              <ExternalLink className="w-3.5 h-3.5" />
            </Link>
          </div>
        </div>
      </header>

      {/* Main Workspace Page */}
      <main className="flex-1 p-4 sm:p-6 lg:p-8 w-full max-w-[1440px] mx-auto">
        {children}
      </main>
    </div>
  </div>
  ```

- [ ] **Step 4: Run test to verify it passes**

Run: `pnpm vitest run test/admin-layout-structure.test.ts`
Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add src/app/admin/layout.tsx test/admin-layout-structure.test.ts
git commit -m "refactor(admin): integrate AdminSidebar into AdminLayout with clean topbar"
```

---

### Task 4: Regression Testing & Full Verification

**Files:**
- Test: Full test suite (`pnpm test`)
- Verify build: `pnpm build` or TypeScript check (`pnpm exec tsc --noEmit`)

- [ ] **Step 1: Run complete vitest test suite**

Run: `pnpm vitest run`
Expected: All tests pass (including existing 19 test files and 3 new test files).

- [ ] **Step 2: Run TypeScript type check**

Run: `pnpm exec tsc --noEmit`
Expected: 0 type errors.

- [ ] **Step 3: Commit any adjustments and cleanup**

```bash
git add -A
git commit -m "chore(admin): finalize sidebar, logo branding, and typography updates"
```
