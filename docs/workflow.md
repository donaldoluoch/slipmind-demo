# Workflow

```
Capture → Extract → Classify → Review → Save → Export
```

The product is one short loop, repeated. Each stage exists to move a piece of
evidence one step closer to being usable by an accountant — and to keep a human
in control at the point where it matters.

## 1. Capture

The user pastes evidence and picks a type (receipt / invoice / forwarded email),
or loads one of the bundled samples. Input is capped (20k chars) and validated
at the API boundary.

- **Code:** `components/CaptureForm.tsx` → `POST /api/extract`

## 2. Extract

The orchestrator produces a structured `Extraction`: merchant, date, amount,
currency, VAT, a category hint, and a confidence for each field. With a key,
this is Claude; without one, the offline heuristic parser. Every field can be
`null` — the system would rather admit "unknown" than guess.

- **Code:** `lib/extractors/index.ts`, `lib/ai/`, `lib/extractors/heuristic-text.ts`

## 3. Classify

The model suggests a single category mapped to an HMRC self-assessment box. This
is a **suggestion only** — it is pre-selected in the review form but never
treated as final, and "no clear category" is a valid, flagged outcome.

- **Code:** `lib/schemas/record.ts` (the category set), `lib/ai/prompts/extraction.ts`

## 4. Review (the load-bearing step)

The extraction becomes an editable draft. The form shows each field with its
confidence badge and a plain-English list of why the record needs attention
(missing fields, low confidence, ambiguous category, possible non-receipt).
Nothing is saved until the user confirms.

- **Code:** `components/ReviewForm.tsx`, `lib/validators/`

## 5. Save

On confirmation the draft becomes a `SavedRecord` with a derived status:

- `complete` — categorised, has an amount (or is a personal item)
- `needs review` — missing/uncertain amount
- `uncategorised` — no category chosen

- **Code:** `components/useRecords.ts`, `lib/validators/deriveStatus`

## 6. Export

The dashboard shows a hygiene score (share of business records fully documented)
and exports an accountant-ready CSV — every cell escaped against spreadsheet
formula injection, with a UTF-8 BOM so totals and the £ symbol render correctly
in Excel.

- **Code:** `components/Dashboard.tsx`, `lib/hygiene.ts`, `lib/exports/csv.ts`

## Design principles threaded through every stage

1. **A guess is not a fact.** Extraction and SavedRecord are distinct types; the
   review step is the bridge.
2. **Surface uncertainty, don't bury it.** Confidence and missing-field flags are
   first-class, not buried in logs.
3. **Degrade, don't fail.** No key, or a flaky model call, still leaves the user
   with a usable (if flagged) record.
4. **The boring output is the product.** A clean, safe CSV an accountant can
   import is the actual deliverable — not a chat transcript.
