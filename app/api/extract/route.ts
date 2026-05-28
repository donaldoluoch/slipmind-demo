import { NextResponse } from 'next/server';
import { z } from 'zod';
import { DOCUMENT_KINDS } from '@/lib/schemas/record';
import { extractRecord } from '@/lib/extractors';

export const runtime = 'nodejs';
export const maxDuration = 30;

const MAX_TEXT_LENGTH = 20_000;

const requestSchema = z.object({
  kind: z.enum(DOCUMENT_KINDS),
  text: z.string().trim().min(1, 'Paste some text first').max(MAX_TEXT_LENGTH),
});

export async function POST(request: Request) {
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: 'Invalid JSON body' }, { status: 400 });
  }

  const parsed = requestSchema.safeParse(body);
  if (!parsed.success) {
    const message = parsed.error.issues[0]?.message ?? 'Invalid request';
    return NextResponse.json({ error: message }, { status: 400 });
  }

  try {
    const result = await extractRecord(parsed.data);
    return NextResponse.json(result);
  } catch {
    // The orchestrator already degrades to heuristics on AI failure, so
    // reaching here means something more fundamental went wrong.
    return NextResponse.json(
      { error: 'Extraction failed. You can still enter the details manually.' },
      { status: 500 }
    );
  }
}
