# RoadRescue AI

**Understand. Predict. Connect. Recover.**

- **Live site (frontend):** https://roadrescue-ai.netlify.app
- **Status:** Frontend deployed on Netlify; Express backend (`server/`) runs locally until deployed to a Node host and connected via `VITE_API_URL`.

Software-only intelligent vehicle assistance, emergency coordination, and predictive journey intelligence platform supporting **two-wheelers, cars, buses, trucks, and EVs** — without OBD-II devices or physical sensors.

## Architecture (Modular Monolith)

- **`client/`** — React 18, TypeScript, Vite, Tailwind CSS v4, React Router, Zustand, Framer Motion (`<MotionConfig reducedMotion="user">`), **Three.js / React Three Fiber** interactive 3D vehicles, Leaflet + OpenStreetMap, Lucide icons, Supabase Auth JS client.
- **`server/`** — Node.js, Express, TypeScript, Zod validation, Helmet, CORS, rate limiting, Supabase JWT + RBAC middleware, 22-state server-enforced workflow engine, hard-gated matching engine (`S = 0.30E + 0.20D + 0.20A + 0.15T + 0.15R`), Gemini symptom triage with safety guardrails + rule-based fallback, OSRM routing + Open-Meteo weather, Razorpay HMAC-SHA256 webhook verification + sandbox demo mode.
- **`supabase/migrations/`** — Normalized 28-table PostgreSQL schema, strict Row-Level Security (RLS) policies, anti-role-escalation triggers, duplicate-provider detection, private `roadrescue-uploads` storage bucket, system settings, and clearly labelled demo POIs.
- **Figma Design System** — [RoadRescue AI — Design System & UI/UX](https://www.figma.com/design/iojeYejk2IzNNgUv4qiODv) (`Night-Highway Cockpit` dark asphalt palette + `Touring Atlas` typography: `Newsreader`, `Public Sans`, `IBM Plex Mono`).

## Live Supabase Project

- **Ref:** `potrcjqkxlmzbfossgqf` (`ap-south-1`, Mumbai)
- **URL:** `https://potrcjqkxlmzbfossgqf.supabase.co`
- All 6 migrations (`01_core_identity_and_vehicles`, `02_marketplace_and_lifecycle`, `03_rls_policies`, `04_storage_and_seed`, `05_security_hardening`, `06_remaining_fk_indexes`) are applied and verified with Supabase Security Advisors.

## Local Development Setup

```bash
# 1. Copy env templates (never commit real secrets!)
cp .env.example server/.env
cp .env.example client/.env

# 2. Start Backend API (port 4000)
cd server
npm install
npm test       # runs Vitest unit tests (state machine, matching gates, AI guardrails, HMAC)
npm run dev

# 3. Start Frontend (port 5173)
cd ../client
npm install
npm run dev
```

## Deployment (Netlify or Vercel)

- **Netlify:** Root [netlify.toml](netlify.toml) + `client/public/_redirects` configure `base = "client"`, `publish = "dist"`, SPA fallback (`/* -> /index.html 200`), and HTTP security headers. Set `VITE_SUPABASE_URL`, `VITE_SUPABASE_ANON_KEY`, and `VITE_API_URL` in Netlify Site configuration → Environment variables.
- **Vercel:** Root `vercel.json` builds `client/` (`client/dist`) with SPA rewrites and security headers (`nosniff`, `SAMEORIGIN`, `strict-origin-when-cross-origin`, `Permissions-Policy`).
- Set these environment variables in Vercel Project Settings:
  - `VITE_SUPABASE_URL` = `https://potrcjqkxlmzbfossgqf.supabase.co`
  - `VITE_SUPABASE_ANON_KEY` = your Supabase publishable/anon key
  - `VITE_API_URL` = deployed Express backend URL (`server/` deployed on Render, Railway, Fly.io, or a separate Node host with `CORS_ORIGIN` pointing to your Vercel URL).

## Optional Live API Keys (`server/.env`)

- `SUPABASE_SERVICE_ROLE_KEY` — enables server-authoritative state transitions & audit logs (from Supabase Dashboard → Settings → API).
- `GEMINI_API_KEY` — enables live multimodal Gemini diagnosis (when omitted, runs explicitly labelled rule-based safety triage).
- `RAZORPAY_KEY_ID`, `RAZORPAY_KEY_SECRET`, `RAZORPAY_WEBHOOK_SECRET` — enables live Razorpay sandbox/production checkout + HMAC webhook verification (when omitted, runs explicitly labelled Sandbox Demo checkout).

## Security & Honesty Guarantees

- **Zero fake telemetry, fake GPS, fake stock, or fake payments.** Unconfigured integrations clearly display Sandbox/Demo labels.
- **Official emergency services (India: `112`, `108`, `1033`)** are cached offline and clearly separated from RoadRescue AI roadside dispatch.
- **Coarse location privacy:** unaccepted providers never see exact pickup addresses/coordinates.
- **No self-escalation:** Postgres trigger prevents users from changing their own `role` to `admin`.
- **Accessibility:** WCAG AA+ contrast, native `<dialog>` modals, visible focus rings, keyboard paths, `prefers-reduced-motion`, and a visible Pause/Play rotation toggle on the 3D vehicle canvas (WCAG 2.2.2).
