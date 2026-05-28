import type { CategoryId, DocumentKind, Extraction } from '@/lib/schemas/record';

/**
 * Rule-based extractor used when no ANTHROPIC_API_KEY is configured.
 *
 * It is intentionally conservative: it would rather return null (and force a
 * review) than guess a total wrong. This keeps the demo fully usable offline,
 * gives the eval harness a deterministic target, and doubles as a sanity
 * baseline for the AI extractor.
 *
 * This is NOT the product's intelligence — it is the floor. The AI path
 * (lib/ai) is what does the real work; this just keeps the lights on.
 */

const TOTAL_KEYWORDS = [
  'amount paid',
  'total paid',
  'grand total',
  'order total',
  'invoice total',
  'amount due',
  'total due',
  'balance due',
  'total inc vat',
  'total (inc vat)',
  'total amount',
  'total',
  'amount',
  'subtotal',
  'paid',
  'charged',
];

const VAT_KEYWORDS = ['vat', 'v.a.t', 'tax'];

const CURRENCY_PATTERNS = [
  /£\s*([0-9][0-9,]*\.?\d{0,2})/,
  /GBP\s*([0-9][0-9,]*\.?\d{0,2})/i,
  /([0-9][0-9,]*\.\d{2})\s*GBP/i,
];

const CATEGORY_KEYWORDS: { id: CategoryId; words: string[] }[] = [
  { id: 'fuel', words: ['fuel', 'petrol', 'diesel', 'unleaded', 'shell', 'bp ', 'esso', 'texaco'] },
  { id: 'materials', words: ['timber', 'cement', 'paint', 'screwfix', 'toolstation', 'wickes', 'plaster'] },
  { id: 'tools', words: ['drill', 'tool', 'makita', 'dewalt', 'blade', 'saw'] },
  { id: 'software', words: ['subscription', 'saas', 'licen', 'adobe', 'github', 'figma', 'monthly plan'] },
  { id: 'phone', words: ['mobile', 'broadband', 'vodafone', 'ee ', 'o2', 'three', 'internet'] },
  { id: 'office', words: ['stationery', 'paper', 'printer', 'ink', 'staples'] },
  { id: 'travel', words: ['train', 'rail', 'trainline', 'ticket', 'parking', 'taxi', 'uber'] },
  { id: 'insurance', words: ['insurance', 'cover', 'policy', 'premium'] },
  { id: 'marketing', words: ['ads', 'advertis', 'meta', 'google ads', 'leaflet'] },
];

function parseAmount(raw: string): number | null {
  const num = parseFloat(raw.replace(/,/g, ''));
  if (!Number.isFinite(num) || num <= 0 || num > 999_999) return null;
  return Math.round(num * 100) / 100;
}

function escapeRegExp(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function collectAmounts(text: string): number[] {
  const amounts: number[] = [];
  for (const pattern of CURRENCY_PATTERNS) {
    const global = new RegExp(pattern.source, pattern.flags.includes('i') ? 'gi' : 'g');
    let match: RegExpExecArray | null;
    while ((match = global.exec(text)) !== null) {
      const amount = parseAmount(match[1]);
      if (amount !== null) amounts.push(amount);
    }
  }
  return amounts;
}

function amountNearKeyword(text: string, keyword: string): number | null {
  const lower = text.toLowerCase();
  const pattern = new RegExp(`(?<![a-z])${escapeRegExp(keyword)}(?![a-z])`, 'gi');
  let match: RegExpExecArray | null;
  while ((match = pattern.exec(lower)) !== null) {
    const idx = match.index;
    const after = text.slice(idx, idx + keyword.length + 80);
    const afterAmounts = collectAmounts(after);
    if (afterAmounts.length > 0) return afterAmounts[0];
  }
  return null;
}

function extractAmount(text: string): { amount: number | null; matched: boolean } {
  for (const keyword of TOTAL_KEYWORDS) {
    const amount = amountNearKeyword(text, keyword);
    if (amount !== null) return { amount, matched: true };
  }
  // Fall back to a bare currency scan only if there is exactly one distinct
  // amount — multiple amounts are safer as "unknown" than a wrong guess.
  const distinct = Array.from(new Set(collectAmounts(text).map((a) => a.toFixed(2)))).map(Number);
  if (distinct.length === 1) return { amount: distinct[0], matched: false };
  return { amount: null, matched: false };
}

function extractVat(text: string): number | null {
  const lower = text.toLowerCase();
  for (const keyword of VAT_KEYWORDS) {
    const pattern = new RegExp(`(?<![a-z])${escapeRegExp(keyword)}(?![a-z])`, 'gi');
    let match: RegExpExecArray | null;
    while ((match = pattern.exec(lower)) !== null) {
      // Stay on the same line so we never grab the £-prefixed grand total that
      // sits on the next line — a VAT figure lives beside its own label.
      const lineEnd = text.indexOf('\n', match.index);
      const end = lineEnd === -1 ? text.length : lineEnd;
      const window = text.slice(match.index, end);
      const amounts = collectAmounts(window);
      if (amounts.length > 0) return amounts[amounts.length - 1];
    }
  }
  return null;
}

function extractDate(text: string): string | null {
  const patterns = [/(\d{4})-(\d{2})-(\d{2})/, /(\d{1,2})[/\-.](\d{1,2})[/\-.](\d{4})/];
  for (const dp of patterns) {
    const match = text.match(dp);
    if (!match) continue;
    const a = parseInt(match[1], 10);
    const b = parseInt(match[2], 10);
    const c = parseInt(match[3], 10);
    if (a > 1900) {
      const s = `${a}-${String(b).padStart(2, '0')}-${String(c).padStart(2, '0')}`;
      if (/^\d{4}-\d{2}-\d{2}$/.test(s)) return s;
    } else if (c > 1900) {
      // DD/MM/YYYY → ISO (UK ordering)
      const s = `${c}-${String(b).padStart(2, '0')}-${String(a).padStart(2, '0')}`;
      if (/^\d{4}-\d{2}-\d{2}$/.test(s)) return s;
    }
  }
  return null;
}

const EMAIL_HEADER = /^(from|sender|subject|to|date)\s*:/i;

function cleanMerchant(raw: string): string {
  return raw
    .replace(/^your\s+/i, '')
    .replace(/\s+(receipt|invoice|order confirmation)\b.*$/i, '')
    .replace(/[#·|:;,-]\s*$/g, '')
    .replace(/\s{2,}/g, ' ')
    .trim();
}

function extractMerchant(text: string, kind: DocumentKind): string | null {
  const lines = text
    .split('\n')
    .map((l) => l.trim())
    .filter(Boolean);
  if (lines.length === 0) return null;

  if (kind === 'email') {
    const from = lines.find((l) => /^from\s*:/i.test(l));
    if (from) {
      const value = from.replace(/^from\s*:/i, '').trim();
      const named = value.match(/^"?([^"<]+?)"?\s*</);
      if (named && named[1].trim()) return cleanMerchant(named[1]);
      const domain = value.match(/@([a-z0-9-]+)\./i);
      if (domain) return cleanMerchant(domain[1].replace(/^./, (c) => c.toUpperCase()));
    }
    const subject = lines.find((l) => /^subject\s*:/i.test(l));
    if (subject) {
      const cleaned = cleanMerchant(subject.replace(/^subject\s*:/i, '').trim());
      if (cleaned) return cleaned;
    }
  }

  // For receipts/invoices the merchant is usually the first non-header line.
  const firstContent = lines.find((l) => !EMAIL_HEADER.test(l));
  return firstContent ? cleanMerchant(firstContent) : null;
}

function guessCategory(text: string): CategoryId | null {
  const lower = text.toLowerCase();
  for (const { id, words } of CATEGORY_KEYWORDS) {
    if (words.some((w) => lower.includes(w))) return id;
  }
  return null;
}

function looksLikeExpense(text: string, amount: number | null): boolean {
  if (amount !== null) return true;
  const lower = text.toLowerCase();
  return ['receipt', 'invoice', 'order', 'total', 'payment', 'paid', '£'].some((s) =>
    lower.includes(s)
  );
}

/** Deterministic extraction with no external calls. */
export function extractWithHeuristics(input: { kind: DocumentKind; text: string }): Extraction {
  const { kind, text } = input;

  const { amount, matched } = extractAmount(text);
  const date = extractDate(text);
  const merchant = extractMerchant(text, kind);
  const categoryHint = guessCategory(text);

  // Plausibility guard: VAT can never exceed the gross total, and UK VAT is at
  // most ~16.67% of the gross. If our guess fails that, drop it rather than
  // report a nonsensical figure — "unknown" beats "wrong".
  let vatAmount = extractVat(text);
  if (vatAmount != null && amount != null && (vatAmount >= amount || vatAmount > amount * 0.21)) {
    vatAmount = null;
  }

  return {
    isExpenseEvidence: looksLikeExpense(text, amount),
    merchant,
    date,
    amount,
    currency: 'GBP',
    vatAmount,
    categoryHint,
    confidence: {
      // A keyword-anchored total is "medium"; a bare currency guess is "low".
      amount: amount == null ? 'low' : matched ? 'medium' : 'low',
      date: date == null ? 'low' : 'medium',
      merchant: merchant == null ? 'low' : 'low',
      category: categoryHint == null ? 'low' : 'low',
    },
  };
}
