# Prompt & model design

The prompt is the durable, version-controlled asset — more so than any single
model or vendor. It lives in `lib/ai/prompts/extraction.ts` and nowhere else.

## Goals

1. **Reliable structured output** — one JSON record matching our schema, every time.
2. **Honest confidence** — "low" must actually mean "a human should look".
3. **No fabrication** — never invent a total, date, or VAT number.
4. **Cheap and fast** — extraction is a scoped task, not a reasoning problem.

## Model configuration (`lib/ai/providers/anthropic.ts`)

| Choice | Value | Why |
|---|---|---|
| Model | `claude-opus-4-7` (env `AI_MODEL`) | Strong extraction out of the box; swap to `claude-sonnet-4-6` to trade a little accuracy for cost/latency. |
| `output_config.effort` | `low` | Extraction is well-scoped; low effort keeps latency and tokens down. (Valid on Opus 4.x and Sonnet 4.6 — remove it for Haiku.) |
| Temperature | *not set* | Removed on Opus 4.7. Behaviour is steered by the prompt, not sampling. |
| `max_tokens` | `1024` | One compact JSON object is all we want back. |
| Thinking | off (default) | No multi-step reasoning needed for field extraction. |

## Structured output, then validation

We constrain the response with a JSON schema (`output_config.format`,
`EXTRACTION_JSON_SCHEMA`) so the model returns exactly our record shape. The
schema is written to the structured-output feature set: every object sets
`additionalProperties: false`, nullability is expressed as type unions
(`["string", "null"]`), and there are no numeric/length constraints.

We then **re-parse the result with zod** (`extractionSchema.parse`). The model is
not the last line of defense for shape — our own schema is. This belt-and-braces
approach means a future model change, or a switch to a provider without
structured output, can't silently corrupt the data model.

## Prompt caching

The system prompt is **frozen**: it contains the task, the field rules, the full
category list, the confidence rubric, and the edge-case handling — but no dates,
no per-request IDs, nothing volatile. That lets us mark it with
`cache_control: { type: "ephemeral" }` so repeated extractions reuse the cached
prefix.

The volatile half of the request — the document type hint and the pasted
evidence — lives in the **user** turn, after the cached prefix
(`buildExtractionUserPrompt`). This ordering is the whole game with prompt
caching: stable content first, volatile content last.

> Caching only kicks in once the prefix exceeds the model's minimum cacheable
> size (4096 tokens on Opus 4.7). A small prompt simply won't cache — no error,
> just no saving. As the category set and few-shot guidance grow, the cache
> starts paying off; verify with `usage.cache_read_input_tokens`.

## The confidence rubric

The single most useful part of the prompt. Without an explicit rubric, "low"
drifts. We pin it:

- **high** — explicitly and unambiguously present in the text
- **medium** — present but required inference or cleanup
- **low** — guessed, partially legible, or set to null

The validator layer then treats any low-confidence *critical* field (merchant,
amount, date) as a reason to force review. Confidence isn't decoration — it
drives the guardrails.

## Edge cases encoded in the prompt

- **Multiple totals** → prefer the value next to "total / amount paid / grand total / balance due".
- **Forwarded emails** → the merchant is the original sender/brand, not the forwarder.
- **Referenced-but-absent attachment** → extract what's in the body, set amount null + low confidence if the figure is only "in the attached PDF".
- **Not an expense** → return the object with nulls and `isExpenseEvidence: false`; never refuse.
- **UK dates** → DD/MM/YYYY converted to ISO YYYY-MM-DD.

These map directly to the cases in [`evals.md`](evals.md).

## Provider independence

`lib/ai/types.ts` defines a tiny `ExtractionProvider` interface. Claude implements
it; so does the offline heuristic. The workflow depends on the interface, not the
vendor — which is also what makes the offline, zero-config demo possible.
