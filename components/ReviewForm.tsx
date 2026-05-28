'use client';

import { useMemo, useState } from 'react';
import {
  CATEGORIES,
  type BusinessPersonal,
  type CategoryId,
  type DocumentKind,
  type RecordDraft,
} from '@/lib/schemas/record';
import { draftFromExtraction, vatLooksInconsistent } from '@/lib/validators';
import { ConfidenceBadge } from '@/components/ConfidenceBadge';
import type { ExtractionResult } from '@/lib/extractors';

function toNumberOrNull(v: string): number | null {
  const trimmed = v.trim();
  if (trimmed === '') return null;
  const n = Number(trimmed);
  return Number.isFinite(n) ? n : null;
}

export function ReviewForm({
  result,
  kind,
  onSave,
  onCancel,
}: {
  result: ExtractionResult;
  kind: DocumentKind;
  onSave: (draft: RecordDraft, meta: { source: 'ai' | 'heuristic'; evidenceKind: DocumentKind }) => void;
  onCancel: () => void;
}) {
  const initial = useMemo(() => draftFromExtraction(result.extraction), [result]);
  const conf = result.extraction.confidence;

  const [merchant, setMerchant] = useState(initial.merchant);
  const [date, setDate] = useState(initial.date ?? '');
  const [amount, setAmount] = useState(initial.amount == null ? '' : String(initial.amount));
  const [vatAmount, setVatAmount] = useState(
    initial.vatAmount == null ? '' : String(initial.vatAmount)
  );
  const [categoryId, setCategoryId] = useState<CategoryId | ''>(initial.categoryId ?? '');
  const [businessPersonal, setBusinessPersonal] = useState<BusinessPersonal>(
    initial.businessPersonal
  );
  const [notes, setNotes] = useState(initial.notes);

  const amountNum = toNumberOrNull(amount);
  const vatNum = toNumberOrNull(vatAmount);
  const vatWarning = vatLooksInconsistent(amountNum, vatNum);

  function save() {
    onSave(
      {
        merchant: merchant.trim(),
        date: date.trim() === '' ? null : date.trim(),
        amount: amountNum,
        currency: initial.currency,
        vatAmount: vatNum,
        categoryId: categoryId === '' ? null : categoryId,
        businessPersonal,
        notes: notes.trim(),
      },
      { source: result.source, evidenceKind: kind }
    );
  }

  return (
    <section className="card">
      <h2>2 · Review &amp; correct</h2>
      <p className="hint">
        The model extracted the fields below. Nothing is saved until you confirm — fix anything that
        looks off.
      </p>

      {result.flags.reviewRequired ? (
        <div className="callout warn">
          <strong>Needs a look before saving</strong>
          <ul>
            {result.flags.reviewReasons.map((reason) => (
              <li key={reason}>{reason}</li>
            ))}
          </ul>
        </div>
      ) : (
        <div className="callout ok">Looks clean — confirm the details and save.</div>
      )}

      <div className="row">
        <div>
          <div className="field-head">
            <label htmlFor="r-merchant">Merchant</label>
            <ConfidenceBadge level={conf.merchant} />
          </div>
          <input
            id="r-merchant"
            type="text"
            value={merchant}
            onChange={(e) => setMerchant(e.target.value)}
            placeholder="e.g. Screwfix"
          />
        </div>
        <div>
          <div className="field-head">
            <label htmlFor="r-date">Date</label>
            <ConfidenceBadge level={conf.date} />
          </div>
          <input id="r-date" type="date" value={date} onChange={(e) => setDate(e.target.value)} />
        </div>
      </div>

      <div className="row">
        <div>
          <div className="field-head">
            <label htmlFor="r-amount">Amount ({initial.currency})</label>
            <ConfidenceBadge level={conf.amount} />
          </div>
          <input
            id="r-amount"
            type="number"
            step="0.01"
            min="0"
            value={amount}
            onChange={(e) => setAmount(e.target.value)}
            placeholder="0.00"
          />
        </div>
        <div>
          <label htmlFor="r-vat">VAT amount (optional)</label>
          <input
            id="r-vat"
            type="number"
            step="0.01"
            min="0"
            value={vatAmount}
            onChange={(e) => setVatAmount(e.target.value)}
            placeholder="unknown"
          />
        </div>
      </div>

      {vatWarning && (
        <div className="callout warn">
          That VAT amount looks high relative to the total — double-check it.
        </div>
      )}

      <div className="row">
        <div>
          <div className="field-head">
            <label htmlFor="r-category">Category</label>
            <ConfidenceBadge level={conf.category} />
          </div>
          <select
            id="r-category"
            value={categoryId}
            onChange={(e) => setCategoryId(e.target.value as CategoryId | '')}
          >
            <option value="">— Select a category —</option>
            {CATEGORIES.map((c) => (
              <option key={c.id} value={c.id}>
                {c.label}
              </option>
            ))}
          </select>
        </div>
        <div>
          <label htmlFor="r-type">Business or personal</label>
          <select
            id="r-type"
            value={businessPersonal}
            onChange={(e) => setBusinessPersonal(e.target.value as BusinessPersonal)}
          >
            <option value="business">Business</option>
            <option value="personal">Personal</option>
          </select>
        </div>
      </div>

      <div className="field">
        <label htmlFor="r-notes">Notes (optional)</label>
        <input
          id="r-notes"
          type="text"
          value={notes}
          onChange={(e) => setNotes(e.target.value)}
          placeholder="e.g. for the Bristol job"
        />
      </div>

      <div className="controls">
        <button className="btn" onClick={save}>
          Save record
        </button>
        <button className="btn ghost" onClick={onCancel}>
          Discard
        </button>
      </div>

      <p className="source-note">
        Extracted by: <strong>{result.source === 'ai' ? 'Claude' : 'offline fallback parser'}</strong>
        {result.degraded ? ' (AI was unavailable, so values were parsed locally)' : ''}.
      </p>
    </section>
  );
}
