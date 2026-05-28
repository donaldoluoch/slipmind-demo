'use client';

import { computeHygiene } from '@/lib/hygiene';
import { recordsToCsv } from '@/lib/exports/csv';
import type { SavedRecord } from '@/lib/schemas/record';

function downloadCsv(records: SavedRecord[]) {
  const csv = recordsToCsv(records, {
    preparedFor: 'Demo sole trader',
    generatedOn: new Date().toISOString().slice(0, 10),
  });
  const blob = new Blob([csv], { type: 'text/csv;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `slipmind-export-${new Date().toISOString().slice(0, 10)}.csv`;
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(url);
}

export function Dashboard({ records }: { records: SavedRecord[] }) {
  const h = computeHygiene(records);

  return (
    <section className="card">
      <h2>Record hygiene</h2>
      <p className="hint">
        A simple, explainable read on how export-ready the books are: the share of business records
        that are fully documented.
      </p>

      <div className="dash">
        <div
          className="score-ring"
          style={{ ['--pct' as string]: String(h.score) }}
          role="img"
          aria-label={`Hygiene score ${h.score} out of 100`}
        >
          <div className="inner">
            <div className="pct">{h.score}</div>
            <div className="lbl">hygiene</div>
          </div>
        </div>

        <div style={{ width: '100%' }}>
          <p style={{ margin: '0 0 12px' }}>
            Status: <span className="readiness">{h.readiness}</span>
          </p>
          <div className="stats">
            <div className="stat">
              <div className="k">Business records</div>
              <div className="v">{h.businessCount}</div>
            </div>
            <div className="stat">
              <div className="k">Documented</div>
              <div className="v">{h.documentedCount}</div>
            </div>
            <div className="stat">
              <div className="k">Need attention</div>
              <div className="v">{h.needsReviewCount + h.uncategorisedCount}</div>
            </div>
            <div className="stat">
              <div className="k">Exposed amount</div>
              <div className="v">£{h.exposedAmount.toFixed(2)}</div>
            </div>
          </div>
        </div>
      </div>

      <div className="controls">
        <button className="btn" onClick={() => downloadCsv(records)} disabled={records.length === 0}>
          Export accountant-ready CSV
        </button>
      </div>
    </section>
  );
}
