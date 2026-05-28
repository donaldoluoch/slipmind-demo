import type {
  BusinessPersonal,
  CategoryId,
  Extraction,
  RecordDraft,
  RecordStatus,
} from '@/lib/schemas/record';

/**
 * The guardrail layer. None of this calls a model — it turns an extraction
 * into honest signals about what still needs a human:
 *   - which fields are missing
 *   - whether the record should be flagged for review before it counts
 *   - what status to show
 *
 * The rule of thumb throughout: when unsure, surface it. A flagged record the
 * user glances at is cheap; a wrong number that silently reaches an accountant
 * is not.
 */

export type ExtractionFlags = {
  /** Human-readable names of fields the model could not confidently fill. */
  missingFields: string[];
  /** True if the record must be reviewed before it can be treated as complete. */
  reviewRequired: boolean;
  /** Short reasons, shown to the user so the ask is never a mystery. */
  reviewReasons: string[];
};

const CRITICAL_FIELDS: { key: keyof Extraction; label: string }[] = [
  { key: 'merchant', label: 'Merchant' },
  { key: 'amount', label: 'Amount' },
  { key: 'date', label: 'Date' },
];

export function evaluateExtraction(extraction: Extraction): ExtractionFlags {
  const criticalMissing: string[] = [];
  for (const field of CRITICAL_FIELDS) {
    if (extraction[field.key] == null) {
      criticalMissing.push(field.label);
    }
  }

  const missingFields = [...criticalMissing];
  // VAT missing is worth surfacing but is NOT on its own a reason to block a
  // record — many small traders are not VAT registered, and plenty of receipts
  // have no separable VAT line. It informs; it does not gate.
  if (extraction.vatAmount == null) {
    missingFields.push('VAT amount');
  }

  const reviewReasons: string[] = [];

  if (!extraction.isExpenseEvidence) {
    reviewReasons.push('This may not be expense evidence');
  }

  if (criticalMissing.length > 0) {
    reviewReasons.push(`Missing or unreadable: ${criticalMissing.join(', ')}`);
  }

  // Any low-confidence critical field means a human should look.
  const lowConfidenceFields = (['merchant', 'amount', 'date'] as const).filter(
    (k) => extraction.confidence[k] === 'low'
  );
  if (lowConfidenceFields.length > 0) {
    reviewReasons.push(`Low confidence on: ${lowConfidenceFields.join(', ')}`);
  }

  if (extraction.categoryHint == null) {
    reviewReasons.push('No category suggested');
  }

  const reviewRequired = reviewReasons.length > 0;
  return { missingFields, reviewRequired, reviewReasons };
}

/**
 * Status of a *saved* record, derived purely from its confirmed contents.
 * Personal items are out of scope for business expenses, so they are always
 * "complete" once filed.
 */
export function deriveStatus(record: {
  businessPersonal: BusinessPersonal;
  categoryId: CategoryId | null;
  amount: number | null;
}): RecordStatus {
  if (record.businessPersonal === 'personal') return 'complete';
  if (!record.categoryId) return 'uncategorised';
  if (record.amount == null || !(record.amount > 0)) return 'needs review';
  return 'complete';
}

/**
 * Turn an extraction into an editable draft for the review form. This is where
 * a guess becomes something a human can correct — every value is pre-filled but
 * nothing is committed.
 */
export function draftFromExtraction(extraction: Extraction): RecordDraft {
  return {
    merchant: extraction.merchant ?? '',
    date: extraction.date,
    amount: extraction.amount,
    currency: extraction.currency || 'GBP',
    vatAmount: extraction.vatAmount,
    categoryId: extraction.categoryHint,
    businessPersonal: 'business',
    notes: '',
  };
}

/** Defensive cross-check: does a VAT amount even make sense against the total? */
export function vatLooksInconsistent(amount: number | null, vatAmount: number | null): boolean {
  if (amount == null || vatAmount == null) return false;
  // VAT can never exceed the gross total, and UK VAT is at most 20% of net,
  // i.e. ~16.67% of gross. Allow a little slack for rounding.
  return vatAmount > amount || vatAmount > amount * 0.21;
}
