/**
 * Runnable eval harness — `npm run eval`.
 *
 * It exercises the deterministic core of the pipeline (the offline heuristic
 * extractor + the guardrail/validator layer + the CSV exporter), so it is
 * free, reproducible, and CI-safe — no API key, no network.
 *
 * The cases encode real failure modes (missing VAT, forwarded-email sender
 * confusion, ambiguous category, CSV formula injection), not just the happy
 * path. See docs/evals.md for the behaviour expected from the AI path on the
 * same cases.
 */
import { extractWithHeuristics } from '@/lib/extractors/heuristic-text';
import { evaluateExtraction } from '@/lib/validators';
import { recordsToCsv } from '@/lib/exports/csv';
import type { SavedRecord } from '@/lib/schemas/record';
import { CSV_INJECTION_CASE, EXTRACTION_CASES, type ExtractionCase } from './cases';

type Check = { label: string; pass: boolean; detail?: string };

function approxEqual(a: number | null | undefined, b: number | null | undefined): boolean {
  if (a == null || b == null) return a === b;
  return Math.abs(a - b) < 0.005;
}

function checkExtractionCase(c: ExtractionCase): Check[] {
  const extraction = extractWithHeuristics({ kind: c.kind, text: c.input });
  const flags = evaluateExtraction(extraction);
  const e = c.expect;
  const checks: Check[] = [];

  if (e.isExpenseEvidence !== undefined) {
    checks.push({
      label: `isExpenseEvidence === ${e.isExpenseEvidence}`,
      pass: extraction.isExpenseEvidence === e.isExpenseEvidence,
      detail: `got ${extraction.isExpenseEvidence}`,
    });
  }
  if (e.amount !== undefined) {
    checks.push({
      label: `amount === ${e.amount}`,
      pass: approxEqual(extraction.amount, e.amount),
      detail: `got ${extraction.amount}`,
    });
  }
  if (e.date !== undefined) {
    checks.push({
      label: `date === ${JSON.stringify(e.date)}`,
      pass: extraction.date === e.date,
      detail: `got ${JSON.stringify(extraction.date)}`,
    });
  }
  if (e.vatAmount !== undefined) {
    checks.push({
      label: `vatAmount === ${e.vatAmount}`,
      pass: approxEqual(extraction.vatAmount, e.vatAmount),
      detail: `got ${extraction.vatAmount}`,
    });
  }
  if (e.merchantPresent !== undefined) {
    const present = extraction.merchant != null && extraction.merchant.length > 0;
    checks.push({
      label: `merchant present === ${e.merchantPresent}`,
      pass: present === e.merchantPresent,
      detail: `got ${JSON.stringify(extraction.merchant)}`,
    });
  }
  if (e.categorySuggested !== undefined) {
    const suggested = extraction.categoryHint != null;
    checks.push({
      label: `category suggested === ${e.categorySuggested}`,
      pass: suggested === e.categorySuggested,
      detail: `got ${JSON.stringify(extraction.categoryHint)}`,
    });
  }
  if (e.reviewRequired !== undefined) {
    checks.push({
      label: `reviewRequired === ${e.reviewRequired}`,
      pass: flags.reviewRequired === e.reviewRequired,
      detail: `reasons: ${flags.reviewReasons.join(' | ') || 'none'}`,
    });
  }
  if (e.missingFieldsInclude) {
    for (const field of e.missingFieldsInclude) {
      checks.push({
        label: `missingFields includes "${field}"`,
        pass: flags.missingFields.includes(field),
        detail: `missing: ${flags.missingFields.join(', ') || 'none'}`,
      });
    }
  }
  return checks;
}

function checkCsvInjection(): Check[] {
  const record: SavedRecord = {
    id: 'csv-1',
    merchant: CSV_INJECTION_CASE.maliciousMerchant,
    date: '2025-01-01',
    amount: 10,
    currency: 'GBP',
    vatAmount: null,
    categoryId: 'office',
    businessPersonal: 'business',
    notes: CSV_INJECTION_CASE.maliciousNote,
    status: 'complete',
    source: 'ai',
    evidenceKind: 'receipt',
    createdAt: new Date('2025-01-01').toISOString(),
  };

  const csv = recordsToCsv([record]);
  const dataLine = csv.split('\n').find((l) => l.includes('HYPERLINK')) ?? '';

  const checks: Check[] = [];
  checks.push({
    label: 'merchant formula is neutralised with a leading quote',
    pass: dataLine.includes(`"'=HYPERLINK`),
    detail: dataLine.slice(0, 60),
  });
  checks.push({
    label: 'note formula is neutralised with a leading quote',
    pass: csv.includes(`"'@SUM`),
    detail: 'note cell',
  });
  checks.push({
    label: 'no raw formula cell leaks (no unquoted ,= or ,@)',
    pass: !/,[=+@]/.test(csv),
    detail: 'scanned all cells',
  });
  return checks;
}

function main() {
  let total = 0;
  let passed = 0;
  const groups: { title: string; checks: Check[] }[] = [];

  for (const c of EXTRACTION_CASES) {
    groups.push({ title: `${c.id} — ${c.title}`, checks: checkExtractionCase(c) });
  }
  groups.push({ title: `${CSV_INJECTION_CASE.id} — ${CSV_INJECTION_CASE.title}`, checks: checkCsvInjection() });

  console.log('\nSlipMind extraction evals (deterministic / offline path)\n');
  for (const group of groups) {
    console.log(group.title);
    for (const check of group.checks) {
      total += 1;
      if (check.pass) passed += 1;
      const mark = check.pass ? '  ✓' : '  ✗';
      const detail = !check.pass && check.detail ? `  — ${check.detail}` : '';
      console.log(`${mark} ${check.label}${detail}`);
    }
    console.log('');
  }

  console.log(`Result: ${passed}/${total} checks passed`);
  if (passed !== total) {
    process.exitCode = 1;
  }
}

main();
