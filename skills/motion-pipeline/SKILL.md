---
name: motion-pipeline
description: Orchestrates Emil Kowalski's 4-step UI motion pipeline (subtract, discover, implement, review) on a component, screen, or feature. Use when asked to polish, refactor, or add animations using the full motion workflow.
---

# 4-Step UI Motion Pipeline

When invoked on a target component, route, or feature, execute these four phases strictly in order. Do not skip directly to writing animation code.

## Phase 1: Subtract (Speed & Restraint)
1. Invoke the `emil:remove-animations` skill on the target files.
2. Identify and strip unnecessary motion from high-frequency actions (100+/day interactions such as keyboard shortcuts, command menus, repeated list hovers, and instant toggles).
3. Summarize what was removed and why before proceeding.

## Phase 2: Discover (High-Leverage Opportunities)
1. Invoke the `emil:find-animation-opportunities` skill on the cleaned target.
2. Identify only the interactions where motion clarifies spatial origin, hierarchy, or state transitions.
3. Explicitly list what will **not** be animated.
4. For each approved opportunity, note its **interaction frequency** (e.g., low/occasional vs. frequent) and **trigger origin** (e.g., button corner, cursor, keyboard).

## Phase 3: Implement (Token-Aligned Execution)
1. Inspect the codebase's existing CSS variables or Tailwind theme for `--ease-*` and `--duration-*` tokens. Extend them rather than inventing parallel easing curves.
2. Invoke `emil:animate` (or `emil:animate-expo` if React Native / Expo) to implement the approved opportunities from Phase 2.
3. Enforce these hard constraints:
   - Anchor `transform-origin` to the trigger element (never default to `center` for popovers/menus).
   - Never animate from `scale(0)` (use `scale(0.95)` or `scale(0.96)` with opacity).
   - Never use `transition: all`; transition explicit GPU-composited properties (`transform`, `opacity`, `clip-path`).
   - Gate hover effects behind `@media (hover: hover) and (pointer: fine)`.
   - Include `prefers-reduced-motion` support.

## Phase 4: Gate & Fix Loop (Strict PR Review)
1. Run `emil:review-animations` on the modified files. If you cannot invoke it (Claude Code reserves it for the user), ask the user to run `/emil:review-animations` and wait for its verdict.
2. Inspect the generated `Before / After / Why` table and verdict.
3. If the verdict is **Block** or any issue is flagged, pass the exact flagged items back into `emil:animate` to patch them, then repeat the review as in step 1 until the verdict is **Approve**.
4. Output a concise final summary of the changes and the final `Before / After / Why` audit table.
