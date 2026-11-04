# Development Workflow

> **Scope**: How to approach, plan, and execute every task in this project.
> Follow this sequence every time — no shortcuts.

---

## The Mandatory Sequence

```
1. UNDERSTAND → 2. PLAN → 3. CONFIRM → 4. IMPLEMENT → 5. VERIFY → 6. DOCUMENT
```

Each step is a gate. Do not advance without completing the previous step.

---

## Step 1 — Understand

Before anything else:
- Read the relevant spec in `specs/[feature]/spec.md`
- Read the relevant plan in `specs/[feature]/plan.md`
- Read the relevant tasks in `specs/[feature]/tasks.md`
- Check `project-docs/` for architectural context
- Ask clarifying questions if intent is ambiguous — **never assume**

---

## Step 2 — Plan

For any change touching more than one file:

Write a brief plan containing:
- **What**: What will change and why
- **Files**: Which files will be created / modified / deleted
- **Risks**: What could break, what has side effects
- **Approach**: Key design decisions

Do this **in the chat response** before writing a single line of code.

---

## Step 3 — Confirm

- State the plan to the user
- Wait for explicit acknowledgment before starting
- If a task is trivial (single-file, self-evident), state intent and proceed — but don't skip stating it

---

## Step 4 — Implement

- Follow `engineering-principles.md` at all times
- Follow `code-patterns.md` for project-specific patterns
- No hardcoded values (see `engineering-principles.md §2`)
- No silent error swallowing (see `engineering-principles.md §1`)
- Write tests alongside implementation (same PR / same commit)

---

## Step 5 — Verify

Before declaring anything done:
```bash
pnpm lint          # Must pass — zero warnings
pnpm type-check    # Must pass — zero errors
pnpm test          # Must pass — all green
pnpm build         # Must succeed — no build errors
```

Never say "done" if any of the above fails. Fix it first.

---

## Step 6 — Document

- Update relevant `spec.md` or `plan.md` if the implementation differs from the design
- Mark completed tasks in `tasks.md`
- Update JSDoc for any changed public API

---

## Breaking Changes Protocol

1. **Stop** when you realize a change is breaking
2. **Document** what breaks and why the change is necessary
3. **Ask** the user for authorization before proceeding
4. **Implement** only after written approval
5. **Never** add compatibility shims without authorization (see `engineering-principles.md §4`)

---

## Git Commit Convention

```
type(scope): short imperative description

Types: feat | fix | refactor | test | chore | docs | perf | style
Scope: feature name or module (e.g., patient-modal, financial-tab, auth)

Examples:
  feat(patient-modal): add quick search with keyboard navigation
  fix(financial-tab): correct invoice total rounding for partial payments
  refactor(erpnext): extract patient API into typed repository interface
```

- One logical change per commit
- No "WIP" commits on main
- No commented-out code in commits

---

## Branching

```
main              ← production-ready only
feature/[id]-[description]   ← new features
fix/[id]-[description]       ← bug fixes
refactor/[description]       ← refactors (no behavior change)
```
