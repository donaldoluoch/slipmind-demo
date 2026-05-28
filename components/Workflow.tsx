'use client';

import { useState } from 'react';
import type { DocumentKind } from '@/lib/schemas/record';
import type { ExtractionResult } from '@/lib/extractors';
import { useRecords } from '@/components/useRecords';
import { CaptureForm } from '@/components/CaptureForm';
import { ReviewForm } from '@/components/ReviewForm';
import { RecordsTable } from '@/components/RecordsTable';
import { Dashboard } from '@/components/Dashboard';

type Pending = { result: ExtractionResult; kind: DocumentKind } | null;

export function Workflow() {
  const { records, hydrated, addRecord, removeRecord } = useRecords();
  const [pending, setPending] = useState<Pending>(null);

  return (
    <>
      <CaptureForm onResult={(result, kind) => setPending({ result, kind })} />

      {pending && (
        <ReviewForm
          result={pending.result}
          kind={pending.kind}
          onSave={(draft, meta) => {
            addRecord(draft, meta);
            setPending(null);
          }}
          onCancel={() => setPending(null)}
        />
      )}

      {hydrated && (
        <>
          <RecordsTable records={records} onRemove={removeRecord} />
          <Dashboard records={records} />
        </>
      )}
    </>
  );
}
