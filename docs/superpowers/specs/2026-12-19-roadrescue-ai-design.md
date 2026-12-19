# RoadRescue AI — Architecture & Weakness-Remediated Design Spec

**Date:** 2026-12-19
**Workspace:** `D:\Roadaside`
**Brand:** RoadRescue AI — *Understand. Predict. Connect. Recover.*
**Supabase Project:** `roadrescue-ai` (`potrcjqkxlmzbfossgqf`, `ap-south-1`)
**Figma Design File:** `iojeYejk2IzNNgUv4qiODv` (`https://www.figma.com/design/iojeYejk2IzNNgUv4qiODv`)

## 1. Weakness Audit & Fixes Applied

| Weakness in Original Plan | Fix Applied |
|---|---|
| Firebase/Firestore referenced in Pages, DB & Deployment while Section 9/14 require Supabase | 100% standardized on **Supabase** (Auth, PostgreSQL + RLS, Storage signed URLs, Realtime). Zero Firebase code. |
| Missing tables for multi-provider tasks, disputes, refunds, insurance, audit logs, emergency contacts, consent-gated provider location | Normalized **28-table PostgreSQL schema** with immutable `request_status_history`, `audit_logs`, `linked_service_tasks`, `complaints_disputes`, `payment_refunds`, `provider_locations`, `service_directory_pois`, and `system_settings`. |
| Matching score `S = 0.30E + 0.20D + 0.20A + 0.15T + 0.15R` lets incompatible/unverified shops score high and penalizes 0-review new providers | **Hard eligibility gates first** (`verified`, vehicle category, service category, EV HV cert if EV, radius). Cold-start prior `R = 60`, missing price prior `T = 65`, distance decay normalization `D`, transparent UI breakdown. |
| State machine missing completion confirmation, quotation rejection, disputes, no-provider fallback | Expanded to **22 controlled states** with server-enforced transition matrix, role checks per edge, optimistic `version` locking, and `Idempotency-Key` protection against duplicate bookings/charges. |
| API missing Admin, Spare Parts Orders, Insurance, Notifications, Reviews, Disputes, Webhook HMAC, Emergency SOS | Complete REST API across all 4 portals with Zod validation, JWT middleware, RBAC, rate limits, **Razorpay HMAC-SHA256 webhook verification**, coarse location redaction pre-acceptance, and MIME/size upload checks. |
| "Futuristic glass + neon glow" conflicts with anti-AI-slop design rules | Visual direction exploration (3 rendered directions side by side: A Night-Highway Cockpit, B Touring Atlas, C Anodized Service Bay). Frosted glass **only** over live 3D/map layers; zero generic purple/indigo or fake telemetry. |
| 23 flat pages overwhelm navigation; SOS fails without GPS/network | Clean 5-item driver nav (`Overview`, `Diagnose`, `Journey`, `Services`, `Requests`) + persistent **SOS** (works with manual pin fallback + offline-cached official emergency numbers 112/108/1033, separated from RoadRescue AI dispatch). |
| External keys (Gemini, Razorpay, Weather) not configured in workspace | Honest explicit **Demo / Sandbox mode** boundaries with deterministic rule-based triage & sandbox checkout labels; zero fake live GPS, fake payments, or fabricated stock. |

## 2. Controlled Request State Machine (22 States)

`REQUESTED` → `PROVIDER_ACCEPTED` | `PROVIDER_REJECTED` | `EXPIRED` | `ESCALATED` | `NO_PROVIDER_FOUND` | `CANCELLED`
`PROVIDER_REJECTED` / `EXPIRED` → `REQUESTED` (retry next eligible provider, increments `attempt_count`) | `ESCALATED` | `NO_PROVIDER_FOUND`
`PROVIDER_ACCEPTED` → `PROVIDER_ON_THE_WAY` | `ARRIVED` | `CANCELLED` | `ESCALATED`
`PROVIDER_ON_THE_WAY` → `ARRIVED` | `CANCELLED` | `ESCALATED`
`ARRIVED` → `INSPECTION` | `CANCELLED` | `DISPUTED`
`INSPECTION` → `QUOTATION_PENDING` | `CANCELLED` | `DISPUTED`
`QUOTATION_PENDING` → `APPROVED` | `QUOTATION_REJECTED` | `CANCELLED` | `DISPUTED`
`QUOTATION_REJECTED` → `QUOTATION_PENDING` (revised quote) | `CANCELLED` | `ESCALATED`
`APPROVED` → `REPAIR_IN_PROGRESS` | `CANCELLED` | `DISPUTED`
`REPAIR_IN_PROGRESS` → `COMPLETION_PENDING` | `PARTIALLY_COMPLETED` | `DISPUTED`
`PARTIALLY_COMPLETED` → `COMPLETION_PENDING` | `DISPUTED`
`COMPLETION_PENDING` → `COMPLETED` (driver confirms!) | `DISPUTED`
`COMPLETED` → `PAYMENT_COMPLETED` | `PAYMENT_FAILED` | `DISPUTED`
`PAYMENT_FAILED` → `PAYMENT_COMPLETED` (retry) | `DISPUTED` | `CANCELLED`
`PAYMENT_COMPLETED` → `REFUND_PENDING` | `DISPUTED`
`REFUND_PENDING` → `REFUNDED` | `DISPUTED`
`DISPUTED` → `APPROVED` | `COMPLETED` | `REFUND_PENDING` | `CANCELLED` (admin resolution only)

## 3. Role-Based Access Control (4 Portals)

- **Driver (`driver`)**: Owns vehicles, health records, reminders, insurance, diagnoses, journeys, service requests, part orders, reviews, complaints, notifications.
- **Mechanic / Service Provider (`provider`)**: Owns business profile, services, location sharing row, quotations on assigned requests, completion reports. **Strict PII guard:** sees only coarse pickup area before accepting; sees full address/contact only after `PROVIDER_ACCEPTED`.
- **Spare Parts Business (`parts_business`)**: Owns parts shop profile, inventory SKUs (with explicit `last_inventory_updated_at`), and fulfillment status on incoming orders.
- **Administrator (`admin`)**: Verifies providers/shops, resolves disputes & fraud flags, reviews suspicious price alerts (`> 2.0×` median band), monitors SOS requests, edits `system_settings` weights & helplines.

## 4. Software-Only & Safety Guardrails

- Zero OBD-II hardware or fake live sensor readings.
- AI diagnosis uses Gemini (`@google/genai` or REST `v1beta`) with strict JSON schema output + Zod parsing; falls back cleanly to explicitly labelled rule-based symptom triage when `GEMINI_API_KEY` is absent.
- Mandatory disclaimer on every diagnosis report: not a confirmed mechanical diagnosis; sets `do_not_drive: true` for brake/steering/smoke/overheat/EV thermal/airbag/fuel-leak cues.
- Voice input degrades gracefully to text input on browsers without `SpeechRecognition`.
- Leaflet + OpenStreetMap + OSRM routing + Open-Meteo weather (free, keyless!) with clear fallback states when offline.
