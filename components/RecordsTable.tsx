'use client';

import { categoryLabel, type SavedRecord } from '@/lib/schemas/record';

function money(currency: string, n: number | null): string {
  const symbol = currency === 'GBP' ? '£' : '';
  return n == null ? '—' : `${symbol}${n.toFixed(2)}`;
}

function statusClass(status: SavedRecord['status']): string {
  return `status-pill status-${status.replace(/\s+/g, '-')}`;
}

export function RecordsTable({
  records,
  onRemove,
}: {
  records: SavedRecord[];
  onRemove: (id: string) => void;
}) {
  if (records.length === 0) {
    return (
      <section className="card">
        <h2>Records</h2>
        <p className="empty">No records yet. Capture some evidence above to get started.</p>
      </section>
    );
  }

  return (
    <section className="card">
      <h2>Records ({records.length})</h2>
      <div style={{ overflowX: 'auto' }}>
        <table>
          <thead>
            <tr>
              <th>Date</th>
              <th>Merchant</th>
              <th className="num">Amount</th>
              <th>Category</th>
              <th>Type</th>
              <th>Status</th>
              <th aria-label="actions" />
            </tr>
          </thead>
          <tbody>
            {records.map((r) => (
              <tr key={r.id}>
                <td>{r.date ?? '—'}</td>
                <td>{r.merchant || '—'}</td>
                <td className="num">{money(r.currency, r.amount)}</td>
                <td>{categoryLabel(r.categoryId)}</td>
                <td>{r.businessPersonal === 'business' ? 'Business' : 'Personal'}</td>
                <td>
                  <span className={statusClass(r.status)}>{r.status}</span>
                </td>
                <td className="num">
                  <button
                    className="btn ghost small"
                    onClick={() => onRemove(r.id)}
                    aria-label={`Delete record for ${r.merchant || 'unknown merchant'}`}
                  >
                    Delete
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </section>
  );
}
