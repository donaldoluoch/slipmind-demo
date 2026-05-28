'use client';

import { useCallback, useEffect, useState } from 'react';
import { deriveStatus } from '@/lib/validators';
import type { DocumentKind, RecordDraft, SavedRecord } from '@/lib/schemas/record';

/**
 * Records live in the browser (localStorage) for this demo — no database, no
 * accounts, nothing to leak. docs/architecture.md describes how the real
 * product swaps this for an authenticated, row-level-secured store.
 */
const STORAGE_KEY = 'slipmind-demo-records-v1';

function load(): SavedRecord[] {
  if (typeof window === 'undefined') return [];
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    return raw ? (JSON.parse(raw) as SavedRecord[]) : [];
  } catch {
    return [];
  }
}

export function useRecords() {
  const [records, setRecords] = useState<SavedRecord[]>([]);
  const [hydrated, setHydrated] = useState(false);

  useEffect(() => {
    setRecords(load());
    setHydrated(true);
  }, []);

  useEffect(() => {
    if (!hydrated) return;
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(records));
    } catch {
      /* storage full / disabled — non-fatal for a demo */
    }
  }, [records, hydrated]);

  const addRecord = useCallback(
    (draft: RecordDraft, meta: { source: 'ai' | 'heuristic'; evidenceKind: DocumentKind }) => {
      const record: SavedRecord = {
        ...draft,
        id:
          typeof crypto !== 'undefined' && 'randomUUID' in crypto
            ? crypto.randomUUID()
            : `rec_${Date.now()}_${Math.random().toString(36).slice(2)}`,
        status: deriveStatus(draft),
        source: meta.source,
        evidenceKind: meta.evidenceKind,
        createdAt: new Date().toISOString(),
      };
      setRecords((prev) => [record, ...prev]);
    },
    []
  );

  const removeRecord = useCallback((id: string) => {
    setRecords((prev) => prev.filter((r) => r.id !== id));
  }, []);

  const clearRecords = useCallback(() => setRecords([]), []);

  return { records, hydrated, addRecord, removeRecord, clearRecords };
}
