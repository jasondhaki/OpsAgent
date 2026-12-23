import { cn } from 'cn';
import { SAMPLES } from '@/lib/samples';

export type Sample = (typeof SAMPLES)[number];

/** The ready-made messages, shared by the simulator and the public demo. */
export function SamplePicker({ selected, onPick, disabled }: { selected: string | null; onPick: (s: Sample) => void; disabled?: boolean }) {
  return (
    <div className="flex flex-wrap gap-2" role="group" aria-label="Sample messages">
      {SAMPLES.map((s) => (
        <button
          key={s.key}
          type="button"
          disabled={disabled}
          aria-pressed={selected === s.key}
          onClick={() => onPick(s)}
          className={cn(
            'min-h-11 rounded-md border border-input bg-card px-3 text-sm hover:bg-muted focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring disabled:opacity-50 md:min-h-9',
            selected === s.key && 'border-primary bg-primary font-semibold text-primary-foreground hover:bg-primary',
          )}
        >
          {s.label}
        </button>
      ))}
    </div>
  );
}

const STEPS = ['Hiding personal details', 'Reading the message', 'Looking up the facts', 'Writing a reply', 'Checking the draft'];

/** Shown while a run is in flight. The server answers once at the end, so this lists the work without faking progress. */
export function RunPending() {
  return (
    <div role="status" className="space-y-4">
      <p className="text-2xl font-semibold font-stretch-90%">Running…</p>
      <p className="text-muted-foreground">This usually takes a few seconds.</p>
      <ul className="animate-pulse space-y-3 border-l border-input pl-5">{STEPS.map((s) => <li key={s}>{s}</li>)}</ul>
    </div>
  );
}
