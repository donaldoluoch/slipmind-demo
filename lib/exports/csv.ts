import {
  categoryHmrcBox,
  categoryLabel,
  type SavedRecord,
} from '@/lib/schemas/record';

/**
 * Accountant-ready CSV export.
 *
 * The one non-obvious thing here is CSV injection protection. A merchant or
 * note that starts with =, +, -, @ (or a tab/CR) is treated as a formula by
 * Excel/Sheets and can execute when the file is opened. Since our merchant
 * names come from untrusted documents, every cell is escaped and any
 * formula-leading value is prefixed with a single quote. See
 * docs/security-notes.md and eval case 5.
 */

export type ExportMeta = {
  preparedFor?: string;
  generatedOn?: string; // ISO date; injected by the caller, never hard-coded here
};

/** Escape one value for safe CSV embedding (quotes, commas, and formula injection). */
export function csvCell(value: string): string {
  if (!value) return '""';
  let safe = value.replace(/"/g, '""');
  if (/^[=+\-@\t\r]/.test(safe)) {
    safe = `'${safe}`;
  }
  return `"${safe}"`;
}

function proofStatus(status: SavedRecord['status']): string {
  switch (status) {
    case 'complete':
      return 'Documented';
    case 'needs review':
      return 'Needs review';
    case 'uncategorised':
      return 'Uncategorised';
    default:
      return status;
  }
}

function money(n: number | null): string {
  return Number(n ?? 0).toFixed(2);
}

const COLUMNS = ['Date', 'Merchant', 'Amount', 'VAT', 'Type', 'Category', 'HMRC Box', 'Proof Status', 'Notes'];

export function recordsToCsv(records: SavedRecord[], meta: ExportMeta = {}): string {
  const lines: string[] = [];

  const businessTotal = records
    .filter((r) => r.businessPersonal === 'business')
    .reduce((s, r) => s + Number(r.amount ?? 0), 0);
  const documented = records.filter((r) => r.status === 'complete').length;
  const flagged = records.length - documented;

  // Metadata comments (ignored by spreadsheet imports, useful for humans).
  lines.push('# SlipMind expense export (demo)');
  if (meta.preparedFor) lines.push(`# Prepared for: ${meta.preparedFor}`);
  if (meta.generatedOn) lines.push(`# Generated: ${meta.generatedOn}`);
  lines.push(`# Records: ${records.length}`);
  lines.push(`# Business total: ${businessTotal.toFixed(2)}`);
  lines.push(`# Documented: ${documented} | Needs attention: ${flagged}`);
  lines.push('#');

  lines.push(COLUMNS.join(','));

  for (const r of records) {
    lines.push(
      [
        csvCell(r.date ?? ''),
        csvCell(r.merchant ?? ''),
        money(r.amount),
        r.vatAmount == null ? '' : money(r.vatAmount),
        r.businessPersonal === 'business' ? 'Business' : 'Personal',
        csvCell(categoryLabel(r.categoryId)),
        csvCell(categoryHmrcBox(r.categoryId) ?? ''),
        csvCell(proofStatus(r.status)),
        csvCell(r.notes ?? ''),
      ].join(',')
    );
  }

  // UTF-8 BOM so Excel reads £ and other symbols correctly.
  return '﻿' + lines.join('\n');
}
