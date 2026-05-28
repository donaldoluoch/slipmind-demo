import type { DocumentKind, Extraction } from '@/lib/schemas/record';

/**
 * Provider-agnostic extraction interface.
 *
 * The durable asset here is the workflow and the prompt — not the vendor.
 * Anything that can turn raw evidence text into a structured `Extraction`
 * implements this. Today that's Claude (lib/ai/providers/anthropic.ts) and a
 * local heuristic (lib/extractors/heuristic-text.ts).
 */
export interface ExtractionInput {
  kind: DocumentKind;
  /** Raw pasted text: receipt body, invoice body, or a forwarded email. */
  text: string;
}

export interface ExtractionProvider {
  readonly name: 'ai' | 'heuristic';
  extract(input: ExtractionInput): Promise<Extraction>;
}
