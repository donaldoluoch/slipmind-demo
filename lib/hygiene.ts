import type { SavedRecord } from '@/lib/schemas/record';

/**
 * "Record hygiene" — a single, honest read on how export-ready the books are.
 *
 * It is deliberately simple and explainable: a percentage of business records
 * that are fully documented, plus the amount currently "exposed" (sitting in
 * records that still need attention). No black-box scoring.
 */

export type ReadinessState = 'getting started' | 'ready' | 'almost ready' | 'needs attention';

export type HygieneSnapshot = {
  total: number;
  businessCount: number;
  documentedCount: number;
  needsReviewCount: number;
  uncategorisedCount: number;
  /** Total value of business records that still need attention. */
  exposedAmount: number;
  /** Total value of fully documented business records. */
  protectedAmount: number;
  /** 0–100. Share of business records that are export-ready. */
  score: number;
  readiness: ReadinessState;
};

export function computeHygiene(records: SavedRecord[]): HygieneSnapshot {
  const business = records.filter((r) => r.businessPersonal === 'business');
  const businessCount = business.length;

  const documented = business.filter((r) => r.status === 'complete');
  const needsReview = business.filter((r) => r.status === 'needs review');
  const uncategorised = business.filter((r) => r.status === 'uncategorised');

  const exposedAmount = business
    .filter((r) => r.status !== 'complete')
    .reduce((s, r) => s + Number(r.amount ?? 0), 0);
  const protectedAmount = documented.reduce((s, r) => s + Number(r.amount ?? 0), 0);

  const score = businessCount === 0 ? 0 : Math.round((documented.length / businessCount) * 100);

  let readiness: ReadinessState;
  if (businessCount < 3) {
    readiness = 'getting started';
  } else if (score === 100) {
    readiness = 'ready';
  } else if (score >= 80) {
    readiness = 'almost ready';
  } else {
    readiness = 'needs attention';
  }

  return {
    total: records.length,
    businessCount,
    documentedCount: documented.length,
    needsReviewCount: needsReview.length,
    uncategorisedCount: uncategorised.length,
    exposedAmount: Math.round(exposedAmount * 100) / 100,
    protectedAmount: Math.round(protectedAmount * 100) / 100,
    score,
    readiness,
  };
}
