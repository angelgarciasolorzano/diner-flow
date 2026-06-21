# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Project Overview

`diner-flow` is a React 19 + TypeScript SPA scaffolded from the Vite starter template. The current `App.tsx` is the unmodified Vite welcome page (counter + hero + docs/social sections) — it is intended to be replaced with the real diner-flow application.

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

## Stack & Tooling Notes

- **React 19.2** with the new JSX transform (`jsx: "react-jsx"` in [tsconfig.app.json](tsconfig.app.json)).
- **Vite 8** with `@vitejs/plugin-react` **plus** `@rolldown/plugin-babel` running `babel-plugin-react-compiler` (see [vite.config.ts](vite.config.ts)). The React Compiler is enabled — it auto-memoizes components and hooks. This measurably slows dev and build; do not "fix" the slowdown by removing the Babel plugin.
- **TypeScript ~6.0** in strict-bundler mode. `tsconfig.app.json` enforces: `noUnusedLocals`, `noUnusedParameters`, `noFallthroughCasesInSwitch`, `verbatimModuleSyntax`, `erasableSyntaxOnly`. Implications for new code:
  - `verbatimModuleSyntax` — `import type { Foo }` is required for type-only imports; do not use `import { Foo }` for types.
  - `erasableSyntaxOnly` — no `enum`, no `namespace`, no `parameter properties` on constructors. Use `as const` objects or string-literal unions instead of enums.
- **ESLint 10 (flat config)** at [eslint.config.js](eslint.config.js) — `js.recommended`, `tseslint.recommended`, `react-hooks` (flat recommended), and `react-refresh` (Vite preset). The latter means exporting components must keep a stable identity compatible with HMR; prefer named exports for non-root components and `default export` only for `App`-style roots.

## Code Layout

```
src/
  main.tsx        # React entry — creates the root inside <div id="root"> and renders <App /> in <StrictMode>.
  App.tsx         # Single page component (currently the unmodified Vite starter).
  index.css       # Global tokens (light/dark CSS variables) and element styles. Defines the design system colors.
  App.css         # Component-scoped styles for App.tsx (hero, counter, next-steps, social).
  assets/         # Imported images bundled by Vite (hero.png, react.svg, vite.svg).
public/           # Static assets served at site root (favicon.svg, icons.svg sprite referenced via <use href="/icons.svg#…">).
index.html        # Vite HTML entry; mounts to <div id="root"> and loads /src/main.tsx as a module.
```

Two TypeScript projects ([tsconfig.app.json](tsconfig.app.json) for `src/`, [tsconfig.node.json](tsconfig.node.json) for [vite.config.ts](vite.config.ts)) are orchestrated by the root [tsconfig.json](tsconfig.json) via `references`.

## Conventions When Extending

- Public SVG icons live as a single sprite in [public/icons.svg](public/icons.svg); reference them with `<svg><use href="/icons.svg#icon-id" /></svg>` (see the `#docs` / `#social` blocks in `App.tsx` for the pattern).
- Design tokens (colors, fonts, shadows) are CSS custom properties on `:root` in [src/index.css](src/index.css) and switch automatically via `prefers-color-scheme: dark`. Use these tokens rather than hard-coding colors.
- The app has **no router, state library, or data layer yet** — when adding one, install it and wire it from `main.tsx` so `App.tsx` stays a presentational composition root.
