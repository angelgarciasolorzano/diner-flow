# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Project Overview

`diner-flow` is a React 19 + TypeScript SPA that visualizes a **Discrete Event Simulation (DES)** of a single-restaurant service flow: arrival → mesero (waiter) → cocina (kitchen) → mesa (table) → caja (cashier) → exit. The user can change arrival rate, capacities (meseros / cocineros / mesas / cajas), and simulation speed live, and watch customers, queue lengths, table occupancy, and KPIs update in real time.

## Commands

All commands run from the repository root. There is no test runner configured.

| Task | Command |
| --- | --- |
| Dev server (HMR) | `npm run dev` |
| Production build (type-checks then bundles) | `npm run build` |
| Preview built bundle | `npm run preview` |
| Lint (`.ts`/`.tsx` only) | `npm run lint` |
| Type-check only | `npx tsc -b` |

The build script is `tsc -b && vite build` — TypeScript project-references type-checking runs **before** the Vite bundle, so type errors fail the build. `noEmit` is on for the app project, so `tsc` only validates.

## Architecture

Three layers, with a clear data-flow direction:

1. **Simulation engine** ([src/simulation/](src/simulation/)) — pure TypeScript, no React.
   - [src/simulation/engine.ts](src/simulation/engine.ts) is the DES: a priority queue (`MinHeap` from `mnemonist`), a list of `ResourcePool` instances (one per `ResourceKind`), and a `StatsCollector`. Runs synchronously via `sim.runUntil(targetTime)`.
   - [src/simulation/resources.ts](src/simulation/resources.ts) defines `ResourcePool` (FIFO queue + release-and-promote). The **mesa** pool is special — releasing a mesa also advances the next `waiting_table` customer to `waiting_waiter` (atomic in `releaseMesaAndAdvance`); **never** release mesa from `handleStageEnd` (double-release bug).
   - [src/simulation/distributions.ts](src/simulation/distributions.ts) holds the RNG and `exponential` (inter-arrivals) / `triangular` (service times).
   - [src/simulation/statistics.ts](src/simulation/statistics.ts) is the rolling KPI/series collector.
   - [src/simulation/presets.ts](src/simulation/presets.ts) ships `defaultParams`.
2. **Reactive store** ([src/store/useSimulationStore.ts](src/store/useSimulationStore.ts)) — zustand. Owns the `Simulation` instance (kept outside reactive state to avoid serializing it on every tick) and exposes a derived `Snapshot` + play/pause/reset/speed/param-setter actions. The RAF loop in [src/App.tsx](src/App.tsx) calls `tick(wallMs)`; the store converts wall time → sim minutes (`dtWallSec * speed / 60`) and runs `sim.runUntil(target)` before publishing a new snapshot.
3. **UI** ([src/App.tsx](src/App.tsx) + [src/components/](src/components/)) — pure presentation. Reads `snapshot` from the store; layouts all SVG coordinates in [src/components/layout.ts](src/components/layout.ts) (single source of truth for entrance, mesero station, kitchen, cashier, tables, exit).

The `Snapshot` exposes per-table occupancy (`tableOccupants: (string | null)[]` indexed by `tableIndex`) and `numMesas`. **Always use `tableOccupants[i] !== null` for "is this table occupied?"** — `resources.mesa.busy` is a count and will drift.

### Customer stages

`Customer.stage` ∈ `arriving | waiting_table | waiting_waiter | ordering | waiting_food | cooking | eating | waiting_cashier | paying | leaving`. The seat-bound stages (`waiting_waiter`, `ordering`, `eating`) all share the same `tableIndex`; `positionForCustomer` renders them on top of the table. See [src/components/layout.ts](src/components/layout.ts) for the visual mapping (entrance queue, mesero station, kitchen queue with horizontal staggering, cashier FIFO slots with hash-based `paying` distribution).

## Stack & Tooling Notes

- **React 19.2** with the new JSX transform (`jsx: "react-jsx"` in [tsconfig.app.json](tsconfig.app.json)).
- **Vite 8** with `@vitejs/plugin-react` **plus** `@rolldown/plugin-babel` running `babel-plugin-react-compiler` (see [vite.config.ts](vite.config.ts)) **plus** `@tailwindcss/vite`. The React Compiler is enabled — it auto-memoizes components and hooks. This measurably slows dev and build; do not "fix" the slowdown by removing the Babel plugin.
- **Tailwind CSS v4** (no `tailwind.config.js`, no PostCSS) wired via the `@tailwindcss/vite` plugin. Design tokens live in [src/index.css](src/index.css) under `@theme { --color-* / --font-* / --shadow-elev }`; light-mode overrides sit in `@media (prefers-color-scheme: light)`. Pure CSS is kept only for: `@theme`, the `prefers-color-scheme` override, `@layer base` resets, the range-slider pseudo-elements (`@utility slider` + global `input[type='range']` track), and SVG `fill`/`stroke` attributes (which stay inline on the elements — they're dynamic per stage/occupancy and Tailwind doesn't reach them).
- **TypeScript ~6.0** in strict-bundler mode. [tsconfig.app.json](tsconfig.app.json) enforces: `noUnusedLocals`, `noUnusedParameters`, `noFallthroughCasesInSwitch`, `verbatimModuleSyntax`, `erasableSyntaxOnly`. Implications for new code:
  - `verbatimModuleSyntax` — `import type { Foo }` is required for type-only imports; do not use `import { Foo }` for types.
  - `erasableSyntaxOnly` — no `enum`, no `namespace`, no `parameter properties` on constructors. Use `as const` objects or string-literal unions instead of enums.
- **ESLint 10 (flat config)** at [eslint.config.js](eslint.config.js) — `js.recommended`, `tseslint.recommended`, `react-hooks` (flat recommended), and `react-refresh` (Vite preset). The latter means exporting components must keep a stable identity compatible with HMR; prefer named exports for non-root components and `default export` only for `App`-style roots.

## Code Layout

```
src/
  main.tsx                              # React entry — <StrictMode><App /></StrictMode>.
  App.tsx                               # Composition root + RAF loop driver.
  index.css                             # @import "tailwindcss" + @theme tokens + @layer base + @utility slider.
  simulation/
    engine.ts                           # DES: priority queue, ResourcePool orchestration, snapshot.
    resources.ts                        # ResourcePool (FIFO queue + release/promote).
    distributions.ts                    # RNG + exponential/triangular.
    statistics.ts                       # Rolling KPIs + time series.
    presets.ts                          # defaultParams.
    index.ts                            # Barrel.
  store/
    useSimulationStore.ts               # zustand store + Snapshot type.
  components/
    layout.ts                           # All SVG coordinates + positionForCustomer + colorForStage.
    RestaurantView.tsx                  # Main SVG canvas (mesero station, kitchen, tables, cashier, legend).
    Table.tsx                           # One mesa rectangle + LIBRE/OCUPADA + M{n} label + floating occupant-stage badge.
    Customer.tsx                        # One customer circle (colored by stage) + ClipboardList overlay in 'ordering'.
    ResourceStation.tsx                 # Reusable kitchen/cashier card with capacity slots.
    Controls.tsx                        # Left panel: sliders for arrival rate and the four capacities.
    SpeedControl.tsx                    # Header: play/pause + 1×/5×/20×/60× speed pills.
    KpiPanel.tsx                        # Right panel: KPI cards + Recharts sparklines.
    Sparkline.tsx                       # Single Recharts LineChart (used by KpiPanel).
  types/
    index.ts                            # CustomerStage, ResourceKind, Customer, Kpis, SimulationParams, ...
```

Two TypeScript projects ([tsconfig.app.json](tsconfig.app.json) for `src/`, [tsconfig.node.json](tsconfig.node.json) for [vite.config.ts](vite.config.ts)) are orchestrated by the root [tsconfig.json](tsconfig.json) via `references`.

## Conventions When Extending

- **Tailwind first.** Prefer utility classes in JSX. Re-add a CSS file only if you hit something Tailwind genuinely can't do (pseudo-elements, media queries on tokens, `@keyframes`).
- **SVG `fill` / `stroke` / `opacity` stay inline.** They depend on per-customer/per-table runtime values (stage color, occupancy, badge color) and Tailwind doesn't reach SVG attributes.
- **Static `<g transform>` outside, animated `<motion.g>` inside.** framer-motion overrides the outer `transform`, so if you need both a static position and a per-frame `y`/`scale`, nest them — the outer `<g transform="translate(...)">` positions, the inner `<motion.g animate={{...}}>` animates. Used in [src/components/Table.tsx](src/components/Table.tsx) for the floating stage badge and in [src/components/RestaurantView.tsx](src/components/RestaurantView.tsx) for the mesero breathing effect.
- **Layout coordinates are centralized.** Add or move any visual landmark (entrance, kitchen, table grid, cashier slot, exit) by editing [src/components/layout.ts](src/components/layout.ts), not by patching components.
- **Customer-stage color** uses `colorForStage` in [src/components/layout.ts](src/components/layout.ts); **don't** hardcode stage colors per-component.
- **Resource capacity changes** go through the store: `setCapacity('mesero' | 'cocinero' | 'mesa' | 'caja', n)`. The store clamps, mutates the engine, and republishes the snapshot — the engine and UI never drift.
- **State to avoid storing in zustand**: the `Simulation` instance itself, internal RNG state, and any per-event logging buffer — keep them on the engine and read via `sim.snapshot()`.
- Design tokens (colors, fonts, shadows) are CSS custom properties exposed via Tailwind's `@theme` in [src/index.css](src/index.css); use `bg-bg-elev`, `text-text-muted`, `border-border`, `text-good`/`text-warn`/`text-bad`, `shadow-elev`, etc., rather than hard-coding hex values.
