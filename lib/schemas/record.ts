import { z } from 'zod';

/**
 * The shared data model for the demo.
 *
 * Two shapes matter here:
 *  - `Extraction` — what the AI (or the heuristic fallback) produces from raw
 *    evidence. Every field can be null and every field carries a confidence.
 *  - `RecordDraft` / `SavedRecord` — what a human confirms and what we store.
 *
 * Keeping extraction (a guess) and the saved record (a confirmed fact)
 * as distinct types is deliberate: it forces a human review step between
 * "the model thinks" and "this is true", which is the whole point of the
 * product.
 */

/* ── Categories ──────────────────────────────────────────────────────────
 * UK self-employment expense categories, mapped to the HMRC self-assessment
 * box they roll up into. The AI suggests a category; it is never final until
 * the user confirms it. Mirrors the categories used by the real product.
 */
export const CATEGORIES = [
  { id: 'materials', label: 'Materials & stock', hmrcBox: 'Cost of sales' },
  { id: 'fuel', label: 'Fuel', hmrcBox: 'Car, van and travel' },
  { id: 'vehicle', label: 'Vehicle running costs', hmrcBox: 'Car, van and travel' },
  { id: 'travel', label: 'Travel (not vehicle)', hmrcBox: 'Car, van and travel' },
  { id: 'tools', label: 'Tools & equipment', hmrcBox: 'Other expenses' },
  { id: 'office', label: 'Office & admin', hmrcBox: 'Office costs' },
  { id: 'phone', label: 'Telephone & internet', hmrcBox: 'Office costs' },
  { id: 'software', label: 'Software & subscriptions', hmrcBox: 'Office costs' },
  { id: 'professional', label: 'Professional fees', hmrcBox: 'Legal and financial costs' },
  { id: 'insurance', label: 'Insurance', hmrcBox: 'Legal and financial costs' },
  { id: 'bank', label: 'Bank & finance charges', hmrcBox: 'Legal and financial costs' },
  { id: 'marketing', label: 'Advertising & marketing', hmrcBox: 'Advertising and business entertainment' },
  { id: 'subcontractors', label: 'Subcontractors', hmrcBox: 'Subcontractor costs' },
  { id: 'training', label: 'Training', hmrcBox: 'Other expenses' },
  { id: 'other', label: 'Other', hmrcBox: 'Other expenses' },
] as const;

export type CategoryId = (typeof CATEGORIES)[number]['id'];
export const CATEGORY_IDS = CATEGORIES.map((c) => c.id) as [CategoryId, ...CategoryId[]];

export function categoryLabel(id: CategoryId | null | undefined): string {
  if (!id) return 'Uncategorised';
  return CATEGORIES.find((c) => c.id === id)?.label ?? 'Uncategorised';
}

export function categoryHmrcBox(id: CategoryId | null | undefined): string | null {
  if (!id) return null;
  return CATEGORIES.find((c) => c.id === id)?.hmrcBox ?? null;
}

/* ── Document kinds ───────────────────────────────────────────────────── */
export const DOCUMENT_KINDS = ['receipt', 'invoice', 'email'] as const;
export type DocumentKind = (typeof DOCUMENT_KINDS)[number];

/* ── Confidence ───────────────────────────────────────────────────────── */
export const CONFIDENCE_LEVELS = ['high', 'medium', 'low'] as const;
export type Confidence = (typeof CONFIDENCE_LEVELS)[number];
export const confidenceSchema = z.enum(CONFIDENCE_LEVELS);

/* ── Extraction (the AI's / heuristic's guess) ────────────────────────── */
const isoDate = z
  .string()
  .regex(/^\d{4}-\d{2}-\d{2}$/, 'date must be ISO YYYY-MM-DD')
  .nullable();

export const extractionConfidenceSchema = z.object({
  merchant: confidenceSchema,
  amount: confidenceSchema,
  date: confidenceSchema,
  category: confidenceSchema,
});
export type ExtractionConfidence = z.infer<typeof extractionConfidenceSchema>;

export const extractionSchema = z.object({
  /** True when the evidence actually looks like a purchase/expense, not spam or a photo of a cat. */
  isExpenseEvidence: z.boolean(),
  merchant: z.string().trim().min(1).nullable(),
  date: isoDate,
  amount: z.number().positive().nullable(),
  currency: z.string().trim().min(1).default('GBP'),
  vatAmount: z.number().nonnegative().nullable(),
  categoryHint: z.enum(CATEGORY_IDS).nullable(),
  confidence: extractionConfidenceSchema,
});
export type Extraction = z.infer<typeof extractionSchema>;

/* ── Records (what the human confirms and we keep) ────────────────────── */
export type BusinessPersonal = 'business' | 'personal';
export type RecordStatus = 'complete' | 'needs review' | 'uncategorised';

export type RecordDraft = {
  merchant: string;
  date: string | null;
  amount: number | null;
  currency: string;
  vatAmount: number | null;
  categoryId: CategoryId | null;
  businessPersonal: BusinessPersonal;
  notes: string;
};

export type SavedRecord = RecordDraft & {
  id: string;
  status: RecordStatus;
  /** Where the structured data came from: real model or the offline fallback. */
  source: 'ai' | 'heuristic';
  /** Snapshot of the original evidence + model confidence, for audit. */
  evidenceKind: DocumentKind;
  createdAt: string;
};
