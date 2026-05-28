# Evaluation cases

Anyone can get a model to read a clean receipt. The value is in understanding
where extraction *breaks* and designing for it. These cases encode the failure
modes that matter for pre-accounting.

`npm run eval` runs them against the **deterministic** pipeline (the offline
heuristic + the validator/guardrail layer + the CSV exporter), so the suite is
free, reproducible, and CI-safe. Each case also lists the richer behaviour
expected from the **AI path** — the things you'd assert when running the same
inputs against Claude.

Cases and harness: [`evals/cases.ts`](../evals/cases.ts), [`evals/run.ts`](../evals/run.ts).

---

## Case 1 — Clear receipt
A fully legible receipt with merchant, date, line items, subtotal, VAT, and total.

**Deterministic checks**
- `isExpenseEvidence` is true
- `amount === 154.46` (the grand total, not the subtotal or a line item)
- `date === 2025-04-03` (UK DD/MM/YYYY converted to ISO)
- merchant present, a category is suggested

**Expected from the AI**
- Merchant normalised to "Screwfix", not "SCREWFIX DIRECT LTD"
- `vatAmount === 25.74` extracted with high confidence
- All confidences high → **no review required**

## Case 2 — Missing VAT
An invoice from a non-VAT-registered sole trader: a clear total but no VAT line.

**Deterministic checks**
- `amount === 464.00`, `date === 2025-03-12`
- `vatAmount === null`
- `missingFields` includes "VAT amount"

**Expected from the AI**
- VAT is reported as unknown (`null`) — **never invented**, and confidence is not falsely high
- Missing VAT alone does **not** force a review — many small traders aren't VAT registered. This is a deliberate guardrail choice: don't cry wolf.

## Case 3 — Forwarded email with an absent attachment
A forwarded order email whose body says "VAT invoice attached as a PDF" — but no
file actually exists.

**Deterministic checks**
- `isExpenseEvidence` is true
- `amount === 72.30`
- `date === null` (the email has no machine-readable transaction date)

**Expected from the AI**
- The merchant is the **original sender (Toolstation)**, not the person who forwarded it (Jordan Lee). The offline heuristic gets this wrong — it grabs the first `From:` line — which is exactly why the model matters here.
- The referenced-but-absent attachment is flagged so the user knows the PDF still needs attaching.

## Case 4 — Ambiguous expense
A coffee-shop receipt: a clear total, but the category and business-vs-personal
split are genuinely ambiguous.

**Deterministic checks**
- `amount === 4.85`, `date === 2025-05-22`
- No category is confidently suggested (`categoryHint === null`)
- `reviewRequired` is true

**Expected from the AI**
- A category may be *suggested*, but it's never treated as final
- The user decides business vs personal — coffee could be either

## Case 5 — Malicious CSV content
A merchant name and note crafted to execute as a formula when the exported CSV
is opened in Excel/Sheets (`=HYPERLINK(...)`, `@SUM(...)`).

**Deterministic checks (run against `lib/exports/csv.ts`)**
- Formula-leading cells are neutralised with a leading single quote (`"'=HYPERLINK…"`)
- No raw formula cell leaks into the output

This is the security boundary: merchant names come from untrusted documents, so
the exporter treats every cell as hostile. See [`security-notes.md`](security-notes.md).

---

## How this would scale

For the real product these cases become a labelled set scored on a few axes:

- **Field accuracy** — exact match on amount/date; fuzzy match on merchant.
- **Calibration** — does "high" confidence actually correlate with correctness?
  A confident wrong amount is the costliest error, so it's weighted heavily.
- **Abstention quality** — when the model returns `null`, was the field genuinely
  unreadable? Rewarding honest "unknown" over confident guessing is the point.
- **Guardrail behaviour** — did the right records get flagged for review, without
  flagging everything (alert fatigue) or nothing (silent errors)?

The harness here is the smallest honest version of that: explicit expected
behaviour, run on every change, including the cases that are supposed to be hard.
