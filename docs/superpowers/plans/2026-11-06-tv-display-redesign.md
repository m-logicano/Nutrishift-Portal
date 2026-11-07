# TV Queue Display Redesign — Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: superpowers:executing-plans

**Goal:** Replace the existing TV queue display with two full-bleed, premium designs — Cinematic Ambient Glass (Dark) and Clinical Luxury (Light) — with a persistent, animated toggle that lets staff switch between them while patients see zero admin clutter.

**Architecture:** Self-contained UI-only refactor of the five TV signage components plus globals.css. No backend, action, contract, or config changes. Theme state is `localStorage`-persisted and defaults to `dark`. A new `TvDesignToggle` component handles switching. All existing bugs identified in the analysis (broken Arabic ligatures from `font-mono`, marquee keyframes missing, room-number-is-practitioner-name, clock line-break, static QR SVG, padding-boxed canvas) are fixed inline as each component is rewritten.

**Tech Stack:** Next.js App Router, React, TailwindCSS v4, Lucide-react, `qrcode.react`

**Spec:** `specs/025-doctor-duty-card-and-tv-signage/spec.md`

## Global Constraints
- RTL Arabic (`dir="rtl"`); Arabic copy never receives `font-mono`, `tracking-widest`, or `letter-spacing` classes.
- Numbers, times, ticket codes, and Latin labels may use `font-mono`.
- All components receive `design: 'cinematic' | 'luxury'` prop — no internal theme logic duplication.
- `src/config/queue-display.ts` and all contracts are read-only.
- Tailwind classes only — no inline `style={}` except for CSS custom-property animation delays.

## Review Focus
- Arabic ligature breakage: `font-mono` or `tracking-*` must never appear on any Arabic word node.
- Marquee animation: `@keyframes marquee-rtl` must be defined in `globals.css` before the components reference it.
- Room number display: `roomBadge` passed from state may contain a practitioner name string; Hero card must guard with a fallback `--` and not render raw names as clinic numbers without a label.
- QR code real scan: `qrcode.react` `QRCodeSVG` must receive the actual `mobileTrackingUrl` from state, not a static SVG icon.
- Full-bleed canvas: the `display/layout.tsx` root div and `page.tsx` wrapper must together produce a `w-screen h-screen overflow-hidden` zero-padding canvas.

---

### Task 1: CSS foundations — keyframes + design token layer

**Files:**
- Modify: `src/app/globals.css`

- [ ] Add `@keyframes marquee-rtl` that translates from `0%` to `-50%` (RTL safe; content is duplicated in the marquee component for seamless loop).
- [ ] Add `@keyframes float-glow` subtle sine pulse for ambient glows: opacity 0.08 → 0.18 → 0.08 over 4s.
- [ ] Add `@keyframes ticket-arrive` scale + fade from 0.85/0 to 1/1 over 0.45s ease-out for NOW SERVING entrance.
- [ ] Add `@keyframes status-ping` radial scale 1 → 1.5, opacity 1 → 0 over 1s infinite for the live dot badge.

---

### Task 2: `TvDesignToggle` — floating staff control pill

**Files:**
- Create: `src/components/tv/TvDesignToggle.tsx`

**Interfaces:**
- Produces: `TvDesignToggle({ design, onToggle, theme, isAudioUnlocked, onUnlockAudio, onTestChime, onFullscreen, isFullscreen, onCustomize }: TvDesignToggleProps)`
- `design: 'cinematic' | 'luxury'`; `theme: 'dark' | 'light'` (derived from design)

**Behaviour:**
- Renders a fixed pill in `top-4 left-4` (LTR corner, away from RTL content).
- Initially visible for 4 seconds then fades to 20% opacity (Tailwind group-hover / JS timer).
- Shows design toggle, fullscreen, audio-unlock, test-chime, and customize buttons.
- Design toggle uses animated sliding indicator (like a pill tab) between `🎬 سينمائي` and `🏥 طبي`.

- [ ] Create `TvDesignToggleProps` interface.
- [ ] Implement auto-hide with `useEffect` timeout: 4 s idle → `opacity-20`, hover → `opacity-100`, 150ms transition.
- [ ] Render pill container with `position: fixed; z-index: 50; top: 1rem; left: 1rem`.
- [ ] Render animated tab toggle for the two designs.
- [ ] Render remaining control buttons (fullscreen, audio, chime test, customize) as compact icon+label buttons.

---

### Task 3: `TvHeroTicketCard` — Cinematic + Luxury redesign

**Files:**
- Modify: `src/components/tv/TvHeroTicketCard.tsx`

**Interfaces:**
- Adds `design: 'cinematic' | 'luxury'` prop (default `'cinematic'`).
- Removes `theme` prop (derived from `design`).

**Cinematic variant:**
- Full-height card with deep `bg-gradient-to-br from-slate-950 via-indigo-950 to-slate-950` background.
- Ambient radial glow `bg-indigo-500/15 blur-3xl` floating top-right, animated with `float-glow`.
- Room badge: `CURRENT ACTIVE CLINIC` in `font-mono text-indigo-400 tracking-widest` (Latin only — OK).
- Clinic number: extracted, displayed only as `--` if `roomBadge` is longer than 6 chars (guard).
- Doctor card: frosted glass `bg-white/5 backdrop-blur-md border-white/10 rounded-2xl`.
- NOW SERVING hero: ticket in `text-8xl font-black` gradient text `from-emerald-400 via-teal-300 to-cyan-400` with `animate-[ticket-arrive_0.45s_ease-out]` on key change.
- Pulsing ring: `ring-4 ring-emerald-500/60 shadow-emerald-500/30 shadow-2xl` while `isPulsing`.

**Luxury variant:**
- Pure white `bg-white` card, emerald accent borders `border-emerald-500`.
- Room badge: same label, emerald text.
- Doctor card: `bg-emerald-50 border-emerald-200`.
- NOW SERVING hero: solid dark card `bg-slate-900`, ticket in same gradient text.
- Status badges use solid emerald/amber/rose fills with high contrast text.

**Bug fixes in this task:**
- Remove `font-mono` from all Arabic word strings.
- Guard `roomBadge` with `roomBadge.length <= 6 ? roomBadge : '--'` for room number display.
- Shift timer uses `tabular-nums` class on digit spans only, not on Arabic label.

- [ ] Add `design` prop; derive `isCinematic = design === 'cinematic'`.
- [ ] Implement cinematic layout per spec above.
- [ ] Implement luxury layout per spec above.
- [ ] Fix Arabic ligature bug: remove any `font-mono`/`tracking-*` from Arabic text nodes.
- [ ] Add `ticket-arrive` animation trigger on `nowServing?.ticketNumber` key change via `key` prop on the hero container.
- [ ] Guard `roomBadge` for display.

---

### Task 4: `TvNextInLineCard` — redesign both variants

**Files:**
- Modify: `src/components/tv/TvNextInLineCard.tsx`

**Interfaces:**
- Adds `design: 'cinematic' | 'luxury'` prop; removes `theme`.

**Cinematic:** Gradient border `border-cyan-400/60` with `bg-gradient-to-r from-cyan-950/60 to-slate-900`. Ticket badge `w-20 h-20 text-3xl`.
**Luxury:** `bg-gradient-to-r from-emerald-50 to-teal-50 border-emerald-500 border-2`. Ticket badge `bg-emerald-600 text-white text-3xl w-20 h-20`.

Both: larger ticket badge (from w-16 → w-20 h-20 text-3xl) and patient name `text-2xl` for 5m readability.

- [ ] Add `design` prop.
- [ ] Implement cinematic variant.
- [ ] Implement luxury variant.
- [ ] Scale up ticket badge and patient name sizes.

---

### Task 5: `TvUpcomingQueueList` — redesign both variants

**Files:**
- Modify: `src/components/tv/TvUpcomingQueueList.tsx`

**Cinematic:** Row cards `bg-slate-900/80 border-slate-700/60 hover:border-indigo-500/40`. Ticket number `text-xl font-black font-mono text-cyan-300 w-20`. Patient name `text-lg font-bold text-white`.
**Luxury:** Row cards `bg-white border-slate-200 hover:border-emerald-300 shadow-sm`. Ticket number `text-xl font-black font-mono text-emerald-700 w-20`. Patient name `text-lg font-bold text-slate-900`.

Both: stagger-delay CSS animation `style={{ animationDelay: \`${idx * 80}ms\` }}` on each row using `ticket-arrive`.

- [ ] Add `design` prop.
- [ ] Implement per-variant row styling.
- [ ] Add stagger animation on rows.
- [ ] Scale up ticket number and patient name sizes.

---

### Task 6: `TvAnnouncementMarquee` — fix animation + redesign

**Files:**
- Modify: `src/components/tv/TvAnnouncementMarquee.tsx`

**Bug fix:** Use CSS `marquee-rtl` keyframes. Duplicate the text content so the loop is seamless (`fullText + '   •   ' + fullText`).
**Cinematic:** `bg-slate-900/95 border-t border-indigo-500/30 text-slate-100`. Label pill `bg-cyan-500`.
**Luxury:** `bg-emerald-700 text-white`. Label pill `bg-white text-emerald-900`.

- [ ] Duplicate text for seamless loop.
- [ ] Replace `animate-[marquee_25s_...]` with `animate-[marquee-rtl_30s_linear_infinite]`.
- [ ] Implement per-variant styling.
- [ ] Add `design` prop; remove `theme`.

---

### Task 7: `PatientTvDualHubView` — full-bleed orchestrator

**Files:**
- Modify: `src/components/tv/PatientTvDualHubView.tsx`

**Key changes:**
- State `design: 'cinematic' | 'luxury'` replaces `theme: 'dark' | 'light'`; `localStorage` key `nutrishift_tv_design`.
- Outer container: `w-full h-screen overflow-hidden relative flex flex-col` — zero margin/padding boxing.
- Background: cinematic = `bg-slate-950` with two floating `float-glow` radial orbs; luxury = `bg-slate-50`.
- Clock block: wrap time+AM/PM in `whitespace-nowrap` on a single flex row.
- Remove admin buttons from the main header; delegate all controls to `TvDesignToggle`.
- Compose `TvDesignToggle` with all control callbacks.
- Pass `design` down to all child components replacing `theme`.
- Remove internal `theme` state entirely.

- [ ] Replace `theme` state with `design: 'cinematic' | 'luxury'`.
- [ ] Update outer container to full-bleed with flex column.
- [ ] Fix clock whitespace-nowrap.
- [ ] Remove admin buttons from header; wire `TvDesignToggle`.
- [ ] Pass `design` to all five sub-components.
- [ ] Add cinematic background orbs with `float-glow` animation.

---

### Task 8: `display/layout.tsx` + `page.tsx` — full-bleed canvas

**Files:**
- Modify: `src/app/display/layout.tsx`
- Modify: `src/app/display/queue/page.tsx`

**layout.tsx:** Root div changes from `bg-slate-950 text-slate-100 min-h-screen ...` to `w-screen h-screen overflow-hidden` only — the component controls its own background.
**page.tsx:** `<main>` changes from `p-3 md:p-6 max-w-[1700px] mx-auto min-h-screen flex flex-col justify-center` to `w-full h-full` — zero padding, no max-width.

- [ ] Update `layout.tsx` root div classes.
- [ ] Update `page.tsx` main tag classes.

---

### Task 9: QR Code — real scannable code

**Files:**
- Modify: `src/components/tv/PatientTvDualHubView.tsx` (QR section only)

**Approach:** Import `QRCodeSVG` from `qrcode.react`. Render `<QRCodeSVG value={state.mobileTrackingUrl || 'https://nutrishift.app/track'} size={56} bgColor="transparent" fgColor={isCinematic ? '#ffffff' : '#0f172a'} />`.

- [ ] `pnpm add qrcode.react`
- [ ] Replace SVG icon with `<QRCodeSVG>` in both design variants.
