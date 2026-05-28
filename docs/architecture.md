# Architecture

A deliberately small system. The whole point is the *layer before accounting*:
get evidence in, structure it, let a human confirm it, get clean data out.

## High-level flow

```
┌────────────┐   POST /api/extract   ┌──────────────────────┐
│  Capture   │ ────────────────────▶ │  extractRecord()      │
│  (client)  │                       │  lib/extractors       │
└────────────┘                       └──────────┬───────────┘
       ▲                                         │
       │                          ┌──────────────┴───────────────┐
       │                          │ ANTHROPIC_API_KEY set?        │
       │                          │   yes → Claude (lib/ai)        │
       │                          │   no  → heuristic parser       │
       │                          │   AI error → degrade to        │
       │                          │             heuristic + flag   │
       │                          └──────────────┬───────────────┘
       │                                         │ Extraction + flags
┌──────┴──────┐   confirm/correct   ┌────────────▼───────────┐
│   Review    │ ◀────────────────── │  validators (guardrails)│
│  (client)   │ ──────────────────▶ │  missing / review / status
└──────┬──────┘      save           └─────────────────────────┘
       │
┌──────▼──────┐      ┌──────────────┐      ┌─────────────────────┐
│  Records    │ ───▶ │  Hygiene     │ ───▶ │  CSV export          │
│ (localStore)│      │  score       │      │  (injection-safe)    │
└─────────────┘      └──────────────┘      └─────────────────────┘
```

## Layers and why they're separate

| Layer | Path | Responsibility |
|---|---|---|
| **UI** | `app/`, `components/` | Capture, review, records table, dashboard. No business logic beyond presentation. |
| **API** | `app/api/extract/route.ts` | Validates the request (zod) and delegates. Thin on purpose. |
| **Orchestration** | `lib/extractors/index.ts` | Chooses AI vs heuristic, handles graceful degradation. |
| **AI** | `lib/ai/` | The provider interface, the Claude provider, and the prompt — the portable asset. |
| **Heuristic** | `lib/extractors/heuristic-text.ts` | Deterministic, offline fallback. The floor, not the intelligence. |
| **Schemas** | `lib/schemas/record.ts` | The shared data model + zod validation. One source of truth. |
| **Guardrails** | `lib/validators/` | Turns an extraction into honest signals: missing fields, review-required, status. |
| **Exports** | `lib/exports/csv.ts` | Accountant-ready CSV with formula-injection protection. |
| **Hygiene** | `lib/hygiene.ts` | A single explainable "how export-ready are the books" score. |

The boundary that matters most is **Extraction (a guess)** vs **SavedRecord (a confirmed fact)**. They are different types in `lib/schemas/record.ts`, which forces the human review step between them. An extraction is never a record until a person says so.

## The two extraction paths

The provider-agnostic `ExtractionProvider` interface (`lib/ai/types.ts`) means the workflow doesn't care who produced the structured data:

- **Claude** (`lib/ai/providers/anthropic.ts`) — the real path. Frozen, prompt-cached system prompt; structured output constrained by a JSON schema; result re-validated with zod.
- **Heuristic** (`lib/extractors/heuristic-text.ts`) — a conservative regex parser used when there's no API key, so the demo runs offline with zero setup. It also gives the eval harness a deterministic target and acts as a sanity baseline.

The orchestrator degrades from AI to heuristic on any runtime failure (bad key, rate limit, malformed output) and forces a review when it does — the user is never blocked, and never silently handed a worse result without being told.

## What's simplified for the demo

This is a portfolio demo, not the production codebase. The real product differs in ways that don't change the core pattern:

| Concern | This demo | Production |
|---|---|---|
| Persistence | `localStorage` in the browser | Supabase (Postgres) with row-level security per user |
| Auth | None | Supabase Auth; every row scoped to a user |
| Input | Pasted text | Photo upload (vision extraction), inbound email forwarding, OCR |
| Export | CSV download | CSV + PDF, plus an accountant share link |
| Rate limiting | Request size cap only | Per-user daily quotas, abuse protection |
| Persistence of evidence | Not stored | Private object storage with signed URLs |

The vision path, email-forwarding ingestion, billing, and the accountant-facing side are intentionally out of scope here. The pattern they all share — **messy evidence → structured record → human review → export → quality score** — is what this repo demonstrates end to end.
