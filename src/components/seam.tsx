import type { CSSProperties } from 'react';
import { cn } from 'cn';
import type { GateDecision } from '@/lib/contracts';

/**
 * The gate drawn as a line of stitching: one stitch per check. A flat stitch passed; a loose one
 * is holding the reply back. Shape carries the meaning, colour only reinforces it.
 */
export function Seam({ checks, draw = false, className }: { checks: GateDecision['checks']; draw?: boolean; className?: string }) {
  const passed = checks.filter((c) => c.passed).length;
  return (
    <span role="img" aria-label={`${passed} of ${checks.length} gate checks passed`} className={cn('flex h-4 w-40 items-center gap-1', draw && 'seam-draw', className)}>
      {checks.map((c, i) => (
        <span key={c.id} className="stitch" data-loose={c.passed ? undefined : ''} style={{ '--i': i } as CSSProperties} />
      ))}
    </span>
  );
}
