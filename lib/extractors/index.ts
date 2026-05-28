import type { Extraction } from '@/lib/schemas/record';
import { evaluateExtraction, type ExtractionFlags } from '@/lib/validators';
import { AnthropicExtractionProvider } from '@/lib/ai/providers/anthropic';
import type { ExtractionInput } from '@/lib/ai/types';
import { extractWithHeuristics } from '@/lib/extractors/heuristic-text';

/**
 * Extraction orchestration.
 *
 * Strategy:
 *   1. If ANTHROPIC_API_KEY is set, extract with Claude.
 *   2. If the AI path fails for any reason (bad key, rate limit, malformed
 *      output), degrade gracefully to the local heuristic parser and force a
 *      review — never hard-fail the user's capture.
 *   3. With no key at all, use the heuristic parser directly. This is what
 *      lets the whole demo run offline with zero configuration.
 */

export type ExtractionResult = {
  extraction: Extraction;
  source: 'ai' | 'heuristic';
  flags: ExtractionFlags;
  /** True when we wanted AI but had to fall back at runtime. */
  degraded: boolean;
};

export async function extractRecord(input: ExtractionInput): Promise<ExtractionResult> {
  const hasApiKey = Boolean(process.env.ANTHROPIC_API_KEY);

  if (hasApiKey) {
    try {
      const extraction = await new AnthropicExtractionProvider().extract(input);
      return {
        extraction,
        source: 'ai',
        flags: evaluateExtraction(extraction),
        degraded: false,
      };
    } catch {
      return degradedResult(input);
    }
  }

  const extraction = extractWithHeuristics(input);
  return {
    extraction,
    source: 'heuristic',
    flags: evaluateExtraction(extraction),
    degraded: false,
  };
}

function degradedResult(input: ExtractionInput): ExtractionResult {
  const extraction = extractWithHeuristics(input);
  const flags = evaluateExtraction(extraction);
  return {
    extraction,
    source: 'heuristic',
    degraded: true,
    flags: {
      ...flags,
      reviewRequired: true,
      reviewReasons: [
        'AI extraction was unavailable — values parsed by the offline fallback',
        ...flags.reviewReasons,
      ],
    },
  };
}
