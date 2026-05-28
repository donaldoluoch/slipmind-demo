'use client';

import { useState } from 'react';
import { DOCUMENT_KINDS, type DocumentKind } from '@/lib/schemas/record';
import { SAMPLES } from '@/lib/sample-data';
import type { ExtractionResult } from '@/lib/extractors';

const KIND_LABEL: Record<DocumentKind, string> = {
  receipt: 'Receipt',
  invoice: 'Invoice',
  email: 'Forwarded email',
};

export function CaptureForm({
  onResult,
}: {
  onResult: (result: ExtractionResult, kind: DocumentKind, text: string) => void;
}) {
  const [kind, setKind] = useState<DocumentKind>('receipt');
  const [text, setText] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function extract() {
    setBusy(true);
    setError(null);
    try {
      const res = await fetch('/api/extract', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ kind, text }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error ?? 'Something went wrong.');
        return;
      }
      onResult(data as ExtractionResult, kind, text);
    } catch {
      setError('Could not reach the extractor.');
    } finally {
      setBusy(false);
    }
  }

  return (
    <section className="card">
      <h2>1 · Capture evidence</h2>
      <p className="hint">
        Paste a receipt, an invoice, or a forwarded order email. Or load a sample to see the flow.
      </p>

      <div className="samples">
        {SAMPLES.map((s) => (
          <button
            key={s.id}
            type="button"
            className="btn ghost small"
            onClick={() => {
              setKind(s.kind);
              setText(s.text);
              setError(null);
            }}
          >
            {s.label}
          </button>
        ))}
      </div>

      <div className="field">
        <label>Type</label>
        <div className="kinds" role="group" aria-label="Document type">
          {DOCUMENT_KINDS.map((k) => (
            <button
              key={k}
              type="button"
              aria-pressed={kind === k}
              onClick={() => setKind(k)}
            >
              {KIND_LABEL[k]}
            </button>
          ))}
        </div>
      </div>

      <div className="field">
        <label htmlFor="evidence">Evidence text</label>
        <textarea
          id="evidence"
          value={text}
          placeholder="Paste the receipt / invoice / email text here…"
          onChange={(e) => setText(e.target.value)}
        />
      </div>

      {error && <div className="callout warn">{error}</div>}

      <div className="controls">
        <button className="btn" onClick={extract} disabled={busy || text.trim().length === 0}>
          {busy ? 'Extracting…' : 'Extract with AI'}
        </button>
        {text && (
          <button className="btn ghost" onClick={() => setText('')} disabled={busy}>
            Clear
          </button>
        )}
      </div>
    </section>
  );
}
