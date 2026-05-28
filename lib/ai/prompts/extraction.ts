import { CATEGORIES, CATEGORY_IDS, type DocumentKind } from '@/lib/schemas/record';

/**
 * The extraction prompt — the portable, version-controlled asset.
 *
 * Design goals:
 *  - One stable, frozen system prompt so it can be prompt-cached (no dates,
 *    no per-request IDs interpolated in — see docs/prompt-design.md).
 *  - Explicit confidence rubric so "low" actually means "a human should look".
 *  - Explicit edge cases (not-an-expense, multiple totals, UK date order).
 *  - Output shape is enforced separately by a JSON schema (EXTRACTION_JSON_SCHEMA)
 *    AND re-validated with zod after the call — belt and braces.
 *
 * Keep all prompt text in this file. Never hard-code prompts in route handlers.
 */

const CATEGORY_LINES = CATEGORIES.map((c) => `  - "${c.id}" — ${c.label} (HMRC: ${c.hmrcBox})`).join(
  '\n'
);

export const EXTRACTION_SYSTEM_PROMPT = `You are a careful pre-accounting data extractor for a UK self-employed expense app. You read messy financial evidence — till receipts, supplier invoices, and forwarded order-confirmation emails — and return ONE structured JSON record.

Your job is extraction and classification, NOT final accounting judgement. A human reviews every record before it is saved, so when a value is unclear it is far better to return null with low confidence than to guess. A confident wrong number is the worst possible output.

FIELDS
- isExpenseEvidence: true if this text plausibly evidences a business purchase or payment. false for spam, marketing with no transaction, personal messages, or unrelated content.
- merchant: the trading name a customer would recognise (e.g. "Screwfix", not "SCREWFIX DIRECT LTD"). Convert ALL-CAPS to Title Case. null if not determinable.
- date: the transaction date in ISO format YYYY-MM-DD. UK sources use DD/MM/YYYY — convert accordingly (e.g. 03/04/2025 is 3 April, i.e. 2025-04-03). null if no date is present.
- amount: the FINAL total actually paid or due, as a number (not a string). Include VAT if it is part of the total. If several totals appear (subtotal, VAT, grand total), use the grand total / amount paid. null if you cannot identify the total.
- currency: ISO-like currency code, "GBP" unless another currency is explicit.
- vatAmount: the VAT shown as a separate line, as a number. null if VAT is not separately stated (this is common and fine).
- categoryHint: your best single category from the list below, or null if genuinely unclear. This is a suggestion only.
- confidence: a confidence level for merchant, amount, date, and category.

CONFIDENCE RUBRIC (apply per field)
- "high": the value is explicitly and unambiguously present in the text.
- "medium": the value is present but required inference, cleanup, or there was minor ambiguity.
- "low": the value was guessed, partially legible, or you are not sure. Use "low" for any field you set to null.

CATEGORIES (use the id on the left)
${CATEGORY_LINES}

EDGE CASES
- Multiple amounts: prefer the one next to "total", "amount paid", "grand total", or "balance due".
- Forwarded emails: the real merchant is the original sender/brand, not the person who forwarded it. If the email references an attachment ("see attached invoice") but contains no amount, set amount to null and confidence.amount to "low".
- Not an expense: if isExpenseEvidence is false, still return the object with nulls and low confidence; do not refuse.
- Never invent a VAT number, date, or total that is not supported by the text.

Return only the structured record. Do not add commentary.`;

/**
 * JSON schema for structured output (output_config.format).
 * Constrained to the structured-outputs feature set: every object sets
 * additionalProperties:false, nullability is expressed via type unions, and
 * there are no numeric/length constraints (those are re-checked by zod).
 */
export const EXTRACTION_JSON_SCHEMA = {
  type: 'object',
  additionalProperties: false,
  properties: {
    isExpenseEvidence: { type: 'boolean' },
    merchant: { type: ['string', 'null'] },
    date: {
      type: ['string', 'null'],
      description: 'ISO date YYYY-MM-DD, or null',
    },
    amount: { type: ['number', 'null'] },
    currency: { type: 'string' },
    vatAmount: { type: ['number', 'null'] },
    categoryHint: { enum: [...CATEGORY_IDS, null] },
    confidence: {
      type: 'object',
      additionalProperties: false,
      properties: {
        merchant: { enum: ['high', 'medium', 'low'] },
        amount: { enum: ['high', 'medium', 'low'] },
        date: { enum: ['high', 'medium', 'low'] },
        category: { enum: ['high', 'medium', 'low'] },
      },
      required: ['merchant', 'amount', 'date', 'category'],
    },
  },
  required: [
    'isExpenseEvidence',
    'merchant',
    'date',
    'amount',
    'currency',
    'vatAmount',
    'categoryHint',
    'confidence',
  ],
} as const;

const KIND_HINT: Record<DocumentKind, string> = {
  receipt: 'This is a till/point-of-sale receipt.',
  invoice: 'This is a supplier invoice.',
  email: 'This is a forwarded email that may contain a receipt or invoice.',
};

/**
 * The volatile half of the request. Everything that changes per request lives
 * here (after the cached system prefix), never in the system prompt.
 */
export function buildExtractionUserPrompt(input: { kind: DocumentKind; text: string }): string {
  return `${KIND_HINT[input.kind]}\n\nEvidence:\n"""\n${input.text}\n"""`;
}
