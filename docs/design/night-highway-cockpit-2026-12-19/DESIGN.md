# RoadRescue AI — Design System Contract (Hybrid: Cockpit + Touring Atlas Type)

**Locked:** 2026-12-19
**Figma File:** `https://www.figma.com/design/iojeYejk2IzNNgUv4qiODv` (`iojeYejk2IzNNgUv4qiODv`)

## Direction Summary
- **World:** Night-Highway Cockpit — calm, instrument-grade roadside clarity engineered for low-light breakdowns and daytime legibility.
- **Surfaces (Asphalt-Graphite, NOT slate-900):**
  - `--bg-deep`: `#080A0D` (sidebar / deepest chrome)
  - `--bg-page`: `#0C0E11` (canvas background)
  - `--bg-card`: `#13161B` (primary raised surface)
  - `--bg-raised`: `#1A1E24` (inputs, active rows, controls)
  - `--border-subtle`: `rgba(239, 242, 246, 0.08)`
  - `--border-strong`: `rgba(239, 242, 246, 0.14)`
- **Text Roles (verified >= 4.5:1 against `#0C0E11` and `#13161B`):**
  - `--ink-primary`: `#EFF2F6` (~16.5:1)
  - `--ink-secondary`: `#B0B8C4` (~9.1:1)
  - `--ink-muted`: `#8C95A3` (~5.8:1)
- **Functional Accent & Status Roles:**
  - `--accent-amber`: `#F5A524` (primary brand action, ink `#111316` on fill -> ~9.8:1)
  - `--accent-amber-soft`: `rgba(245, 165, 36, 0.12)`
  - `--sos-red`: `#D9383E` (strictly Emergency SOS & critical do-not-drive warnings)
  - `--ev-blue`: `#56A2F5` (EV charging, routes, charging connectors)
  - `--safe-green`: `#24B881` (verified providers, safe readiness, completed states)
- **Typography (from Direction B — Touring Atlas):**
  - `--font-display`: `'Newsreader', Georgia, serif` (display hero & page titles only; upright weight 400–500, never one-word italic garnish!)
  - `--font-sans`: `'Public Sans', -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif` (body, nav, buttons, tables, forms; `tabular-nums` for dynamic counts/scores)
  - `--font-mono`: `'IBM Plex Mono', monospace` (strictly for Request IDs, order codes, invoice numbers, and GPS coordinates)
- **Material & Glass Rule:**
  - Frosted glass (`backdrop-filter: blur(16px) saturate(140%)`) appears **ONLY** over real visual depth (the interactive Three.js 3D vehicle canvas, sticky nav scrolling over content, and Leaflet map overlays). Forms, tables, and data panels use solid `#13161B` / `#1A1E24` surfaces with 1px translucent hairline borders.
- **Radii (concentric nesting):**
  - Small control / badge / keycap: `6px`
  - Input / button / nav row: `9px`
  - Card / HUD bar: `14px` (with inner controls at `8–9px` when padded `5–6px`)
  - Modal / drawer / panel: `18px`
- **Motion Grammar:**
  - Curves: `cubic-bezier(0.32, 0.72, 0, 1)` (enter/exit), `cubic-bezier(0.77, 0, 0.175, 1)` (shared layout).
  - Global `<MotionConfig reducedMotion="user">` + visible Pause/Play button on 3D canvas (WCAG 2.2.2).
  - Zero infinite pulsing dots on non-live indicators; zero `transition-all`.
- **Signature Detail:** Diagnostic amber leader-line callouts floating cleanly around the interactive 3D vehicle model (`EV`, `Car`, `Two-wheeler`, `Bus`, `Truck`), pairing calm serif display titles with crisp tabular road-signage UI.
