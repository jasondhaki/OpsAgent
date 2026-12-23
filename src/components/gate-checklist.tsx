import { CheckIcon, HandIcon } from 'lucide-react';
import type { GateDecision } from '@/lib/contracts';
import { checkDetail, checkLabel } from '@/lib/labels';
import { Seam } from './seam';

type Check = GateDecision['checks'][number];

/** The gate's decision: verdict, seam, what held it, then what passed. Used by tickets, simulator and demo. */
export function GateChecklist({ gate, seam = true }: { gate: Pick<GateDecision, 'wouldAutosend' | 'autosend' | 'checks'>; seam?: boolean }) {
  const failed = gate.checks.filter((c) => !c.passed);
  const passed = gate.checks.filter((c) => c.passed);
  return (
    <div className="space-y-4">
      <div className="space-y-2">
        <p className="text-base font-semibold">
          {/* The gate's decision only. Whether anything was sent is in the timeline. */}
          {gate.wouldAutosend ? 'Passed every check' : 'Held for a person'}
        </p>
        {seam && <Seam checks={gate.checks} draw className="h-6 w-full gap-1.5" />}
        <p className="text-muted-foreground">
          {passed.length} of {gate.checks.length} checks passed.{' '}
          {gate.wouldAutosend ? !gate.autosend && "Auto-send isn't on for this kind of message, so a person still approves it." : 'All of them must pass before a reply can go out on its own.'}
        </p>
      </div>
      <ul aria-label="Gate checks" className="space-y-2.5">
        {failed.map((c) => <Item key={c.id} c={c} />)}
        {passed.map((c) => <Item key={c.id} c={c} />)}
      </ul>
    </div>
  );
}

function Item({ c }: { c: Check }) {
  const detail = checkDetail(c);
  return (
    <li className="flex gap-2.5">
      <span aria-hidden className={c.passed ? 'mt-0.5 text-pass' : 'mt-0.5 text-held-mark'}>
        {c.passed ? <CheckIcon className="size-4" /> : <HandIcon className="size-4" />}
      </span>
      <span className={c.passed ? 'text-muted-foreground' : 'font-medium'}>
        <span className="sr-only">{c.passed ? 'Passed: ' : 'Failed: '}</span>
        {checkLabel(c)}
        {/* Passed checks stay to one line; the detail matters when something is held. */}
        {detail && !c.passed && <span className="block font-normal text-muted-foreground">{detail}</span>}
      </span>
    </li>
  );
}
