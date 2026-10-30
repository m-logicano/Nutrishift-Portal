# Clinical Obsidian, Emerald & Royal Gold (shadcn/ui) Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Transform the NutriShift Admin Console into a world-class canonical shadcn/ui design system tuned to the "Clinical Obsidian, Emerald & Royal Gold" identity.

**Architecture & Identity:**
- **Base Theme (`.admin-root`)**: Deep obsidian base (`#030c08`), elevated card surfaces (`#081711`), subtle emerald borders (`#152e24`), pure white text with high readability.
- **Degrees of Green**: Vibrant medical emerald (`#10b981` / `#059669`) for primary actions, active indicators, and health metrics.
- **Degrees of Gold**: Royal Egyptian ochre (`#C59B48` / `#d97706` / `#f59e0b`) for VIP statuses, pending counters, and attention tags.
- **Components**: Canonical shadcn primitives (`Card`, `Button`, `Badge`, `Table`, `Input`, `Tabs`, `Separator`) in `src/components/ui/`.

---

## Task 1: Setup `components.json` & shadcn Theming Tokens in `src/app/globals.css`

**Files:**
- Create: `components.json`
- Modify: `src/app/globals.css`

- [ ] **Step 1.1**: Create `components.json` declaring aliases `@/components` and `@/lib/utils` with standard modern configuration.
- [ ] **Step 1.2**: In `src/app/globals.css`, define `.admin-root` theme variables (`--background`, `--foreground`, `--card`, `--card-foreground`, `--primary`, `--primary-foreground`, `--accent`, `--accent-foreground`, `--secondary`, `--secondary-foreground`, `--muted`, `--muted-foreground`, `--border`, `--input`, `--ring`, `--radius`).
- [ ] **Step 1.3**: Verify CSS compilation without errors.

---

## Task 2: Build Canonical shadcn/ui Primitives in `src/components/ui/`

**Files:**
- Create: `src/components/ui/button.tsx`
- Create: `src/components/ui/card.tsx`
- Create: `src/components/ui/badge.tsx`
- Create: `src/components/ui/input.tsx`
- Create: `src/components/ui/table.tsx`
- Create: `src/components/ui/tabs.tsx`
- Create: `src/components/ui/separator.tsx`

- [ ] **Step 2.1**: Implement `Button` (`src/components/ui/button.tsx`) with variants: `default` (emerald), `gold` (ochre/amber), `outline`, `secondary`, `ghost`, `destructive`.
- [ ] **Step 2.2**: Implement `Card` suite (`src/components/ui/card.tsx`): `Card`, `CardHeader`, `CardTitle`, `CardDescription`, `CardContent`, `CardFooter`.
- [ ] **Step 2.3**: Implement `Badge` (`src/components/ui/badge.tsx`) with variants: `default` (emerald), `gold`, `secondary`, `outline`, `destructive`.
- [ ] **Step 2.4**: Implement `Input` (`src/components/ui/input.tsx`) with dark pine background and emerald focus ring.
- [ ] **Step 2.5**: Implement `Table` suite (`src/components/ui/table.tsx`): `Table`, `TableHeader`, `TableBody`, `TableHead`, `TableRow`, `TableCell`.
- [ ] **Step 2.6**: Implement `Tabs` suite (`src/components/ui/tabs.tsx`) using `@radix-ui/react-tabs`.
- [ ] **Step 2.7**: Implement `Separator` (`src/components/ui/separator.tsx`).
- [ ] **Step 2.8**: Write unit tests in `test/shadcn-components.test.ts` to verify variants and rendering.

---

## Task 3: Redesign Admin Layout (`src/app/admin/layout.tsx`)

**Files:**
- Modify: `src/app/admin/layout.tsx`
- Modify: `src/components/admin/NavLink.tsx`

- [ ] **Step 3.1**: Update `src/components/admin/NavLink.tsx` to use canonical shadcn styling with emerald glow active states.
- [ ] **Step 3.2**: Refactor `src/app/admin/layout.tsx` with:
  - Deep obsidian glass header (`bg-[#040e09]/90 backdrop-blur border-b border-[#132c21]`).
  - NutriShift Brand with Emerald/Gold luxury badge.
  - Active responsive navigation (`lg:flex` desktop, `lg:hidden` drawer).
  - Quick Search shortcut pill (`⌘K`), Staff profile badge, and patient portal switch button.
  - Main container set to `max-w-[1440px] w-full mx-auto` with clean padding.
- [ ] **Step 3.3**: Verify responsive layout in desktop and mobile viewport.

---

## Task 4: Redesign Admin Dashboard (`src/app/admin/dashboard/page.tsx`)

**Files:**
- Modify: `src/app/admin/dashboard/page.tsx`

- [ ] **Step 4.1**: Upgrade Welcome Hero Banner with Obsidian-Emerald radial gradient, live clinic indicator, and canonical shadcn `<Button>` actions.
- [ ] **Step 4.2**: Upgrade 4 KPI Cards using canonical `<Card>`:
  - Appointments Count (Emerald)
  - Pending Review Plans (Royal Gold)
  - Available Dietitians (Teal)
  - Branch & Fees (Gold currency tag)
- [ ] **Step 4.3**: Upgrade "Today's Appointments" section with canonical `<Card>` and clean appointment row styling.
- [ ] **Step 4.4**: Upgrade "Plans Pending Approval" section with canonical `<Card>`, gold badge counter, and quick review links.

---

## Task 5: Refactor Admin Subcomponents to use shadcn Primitives

**Files:**
- Modify: `src/components/admin/AppointmentStatusBtn.tsx`
- Modify: `src/components/admin/ApproveDocumentBtn.tsx`

- [ ] **Step 5.1**: Update `AppointmentStatusBtn` to use canonical `<Button>` and `<Badge>`.
- [ ] **Step 5.2**: Update `ApproveDocumentBtn` to use canonical `<Button>`.
- [ ] **Step 5.3**: Run `pnpm test` to verify all integration logic remains intact.

---

## Task 6: Final Verification & Browser Audit

- [ ] **Step 6.1**: Run `pnpm test` ensuring all tests pass.
- [ ] **Step 6.2**: Check Next.js dev server output on `http://localhost:3001/admin/dashboard`.
- [ ] **Step 6.3**: Verify visual hierarchy, color contrast, typography, and spacing.
