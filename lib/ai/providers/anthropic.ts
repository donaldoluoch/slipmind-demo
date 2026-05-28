import Anthropic from '@anthropic-ai/sdk';
import { extractionSchema, type Extraction } from '@/lib/schemas/record';
import {
  EXTRACTION_JSON_SCHEMA,
  EXTRACTION_SYSTEM_PROMPT,
  buildExtractionUserPrompt,
} from '@/lib/ai/prompts/extraction';
import type { ExtractionInput, ExtractionProvider } from '@/lib/ai/types';

/**
 * Claude-backed extraction.
 *
 * Best-practice choices, all documented in docs/prompt-design.md:
 *  - Default model claude-opus-4-7 (override with AI_MODEL).
 *  - The large, frozen system prompt is prompt-cached (cache_control on the
 *    system block) so repeated extractions reuse the prefix once it exceeds
 *    the model's minimum cacheable size.
 *  - Structured output via output_config.format (a JSON schema) so the model
 *    is constrained to the record shape — then re-validated with zod.
 *  - effort: "low" — extraction is a fast, well-scoped task, not a reasoning
 *    problem. No temperature is set: it is removed on Opus 4.7.
 *  - max_tokens is small; one compact JSON object is all we want back.
 */

const DEFAULT_MODEL = 'claude-opus-4-7';

export class AnthropicExtractionProvider implements ExtractionProvider {
  readonly name = 'ai' as const;
  private client: Anthropic;
  private model: string;

  constructor() {
    this.client = new Anthropic({ apiKey: process.env.ANTHROPIC_API_KEY });
    this.model = process.env.AI_MODEL || DEFAULT_MODEL;
  }

  async extract(input: ExtractionInput): Promise<Extraction> {
    const message = await this.client.messages.create({
      model: this.model,
      max_tokens: 1024,
      system: [
        {
          type: 'text',
          text: EXTRACTION_SYSTEM_PROMPT,
          // Frozen prefix → cache it. Volatile text lives in the user turn.
          cache_control: { type: 'ephemeral' },
        },
      ],
      // Constrain the response to our record shape and keep the call cheap/fast.
      // `effort` is valid on Opus 4.x and Sonnet 4.6; remove it if you switch
      // the model to Haiku, which does not support it.
      output_config: {
        effort: 'low',
        format: {
          type: 'json_schema',
          schema: EXTRACTION_JSON_SCHEMA,
        },
      },
      messages: [{ role: 'user', content: buildExtractionUserPrompt(input) }],
    });

    const raw = message.content
      .filter((block): block is Anthropic.TextBlock => block.type === 'text')
      .map((block) => block.text)
      .join('')
      .trim();

    if (!raw) {
      throw new Error('Model returned an empty response');
    }

    // Defensive: strip any stray code fences before parsing. With structured
    // output this should already be clean JSON.
    const cleaned = raw.replace(/^```(?:json)?\s*|\s*```$/g, '').trim();

    let parsed: unknown;
    try {
      parsed = JSON.parse(cleaned);
    } catch {
      throw new Error('Model response was not valid JSON');
    }

    // Re-validate against our own schema — never trust the shape blindly.
    return extractionSchema.parse(parsed);
  }
}
