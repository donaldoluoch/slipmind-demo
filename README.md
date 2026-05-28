# SlipMind AI Records Demo

SlipMind is a **pre-accounting memory layer** for sole traders. It turns messy receipts, invoices, forwarded emails, and quick notes into **structured records** that a human can review, correct, and export for an accountant.

This repository is a cleaned, self-contained demo of that core idea — built to show *how* I turn unstructured financial evidence into reliable, usable records with AI, with the right guardrails around the model.

> **Runs with zero configuration.** With no API key set, extraction falls back to a deterministic offline parser so you can click through the entire workflow immediately. Add an `ANTHROPIC_API_KEY` to see real AI extraction.

---

## What this demo shows

- **AI-assisted extraction** from unstructured evidence (receipt / invoice / forwarded email text)
- **Structured output** — one validated JSON record per document
- **Confidence levels** per field, so "not sure" is visible rather than hidden
- **Missing-evidence flags** (e.g. no VAT line, no machine-readable date, referenced-but-absent attachment)
- **A human review step** — nothing is saved until a person confirms it
- **Category suggestions** mapped to HMRC self-assessment boxes (suggested, never final)
- **Accountant-ready CSV export** with CSV-injection protection and a UTF-8 BOM
- **A simple, explainable hygiene score** for how export-ready the books are
- **Graceful degradation** — if the AI is unavailable, the app still works and flags the record for review

## Why I built it

Sole traders routinely lose financial proof before it ever reaches accounting software — receipts fade in a glovebox, invoices sit unread in an inbox. This demo explores the layer *before* accounting: capturing, structuring, and reviewing evidence early enough that it's actually useful at year end. The product is free for the trader; the value accrues upstream to the accountant who receives clean, categorised records.

## Workflow

```
Capture → Extract → Classify → Review → Save → Export
```

Paste a receipt / invoice / email → the model extracts merchant, date, amount, VAT, a category, and a confidence for each → the user reviews and corrects → the record is saved → the dashboard shows a hygiene score and an accountant-ready export.

## AI design

The AI does **extraction and classification, not final accounting judgement.**

- A single, frozen system prompt (prompt-cached) defines the task, the field rules, the category set, and an explicit confidence rubric.
- The response is constrained to the record shape with a JSON schema (structured output) and then **re-validated with zod** — the app never trusts the model's shape blindly.
- The model runs at low `effort` with no sampling temperature (it's a scoped extraction task, not a reasoning problem).
- A provider-agnostic interface (`lib/ai`) keeps the workflow and prompt as the durable asset, independent of any one vendor.

See [`docs/prompt-design.md`](docs/prompt-design.md).

## Guardrails

- No automatic submission anywhere — a human confirms every record
- Per-field confidence levels; any low-confidence critical field forces a review
- Missing-field warnings (amount / date / merchant / VAT)
- "Not expense evidence" detection for spam and non-receipts
- The model never invents a total, date, or VAT number not supported by the text
- CSV export escapes formula-like values to prevent spreadsheet injection
- Example data only

## Stack

Next.js (App Router) · React · TypeScript · Anthropic Claude · zod · CSV export. Records persist client-side (localStorage) for the demo; [`docs/architecture.md`](docs/architecture.md) describes the production persistence layer (Supabase with row-level security).

## Getting started

```bash
npm install
npm run dev
# open http://localhost:3000
```

Optional — enable real AI extraction:

```bash
cp .env.example .env.local
# set ANTHROPIC_API_KEY in .env.local
```

Run the evals (offline, no key needed):

```bash
npm run eval
```

## Repository layout

```
app/                  Next.js app (UI + /api/extract)
components/           Capture → Review → Records → Dashboard
lib/
  ai/                 Provider interface, Claude provider, the extraction prompt
  extractors/         Orchestration + the offline heuristic parser
  schemas/            zod schemas + the shared data model (records, categories)
  validators/         Missing-field / review-required / status logic (the guardrails)
  exports/            Accountant-ready CSV (with injection protection)
  hygiene.ts          The hygiene score
docs/                 architecture · workflow · prompt-design · evals · security-notes
sample-data/          Example receipt / invoice / forwarded email
evals/                Runnable evaluation harness + cases
```

## Where the eval thinking lives

Most "AI app" demos show a chatbot. The more important signal is understanding the **failure modes**: missing VAT, forwarded-email sender confusion, ambiguous categories, and malicious spreadsheet content. Those are captured as runnable cases in [`evals/`](evals) and documented in [`docs/evals.md`](docs/evals.md).

## Status

Prototype / portfolio demo. Not the production codebase. Example data only — no real customers, merchants, accountants, or keys.

## License

Code in this repository is licensed under the Apache License 2.0 — see [`LICENSE`](LICENSE).

The SlipMind name, brand identity, product strategy, business model, prompts, sample business workflows, and non-code documentation are not granted for commercial reuse except where explicitly stated.

## Brand and commercial use

This repository is provided as a technical and portfolio demonstration. The SlipMind name, logo, visual identity, product positioning, commercial workflows, and business model are not licensed for reuse. You may use the code under the Apache License 2.0, but you may not present a derivative product as SlipMind or imply association with SlipMind.
