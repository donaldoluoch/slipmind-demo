import type { Confidence } from '@/lib/schemas/record';

export function ConfidenceBadge({ level }: { level: Confidence }) {
  return (
    <span className={`badge ${level}`} title={`Model confidence: ${level}`}>
      {level}
    </span>
  );
}
