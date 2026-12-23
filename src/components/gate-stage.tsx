'use client';

import { RotateCcwIcon } from 'lucide-react';
import { useState, type CSSProperties } from 'react';
import { cn } from 'cn';
import type { GateDecision } from '@/lib/contracts';
import { checkLabel } from '@/lib/labels';
import { isBangla } from '@/lib/format';

export type StageRun = { key: string; tab: string; message: string; checks: GateDecision['checks']; title: string; detail: string; passed: boolean };

/**
 * The gate at work on a recorded run: a needle sews one stitch per check, failed ones spring loose,
 * then the verdict lands. All timing is CSS (`--i`, `--n`), so it plays without waiting for
 * hydration and shows the finished state when motion is reduced.
 */
export function GateStage({ runs }: { runs: StageRun[] }) {
  const [at, setAt] = useState(0);
  const [plays, setPlays] = useState(0);
  const run = runs[at];
  if (!run) return null;
  const play = (i: number) => {
    setAt(i);
    setPlays((n) => n + 1);
  };

  return (
    <section aria-label="The gate checking a real recorded reply" className="on-dye">
      <div className="flex flex-wrap items-center gap-2">
        {runs.map((r, i) => (
          <button
            key={r.key}
            type="button"
            aria-pressed={i === at}
            onClick={() => play(i)}
            className={cn(
              'min-h-11 rounded-full px-4 text-dye-muted transition-[background-color,color,scale] duration-200 hover:text-white focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white active:scale-97',
              i === at && 'bg-white/15 font-semibold text-white',
            )}
          >
            {r.tab}
          </button>
        ))}
        <button type="button" onClick={() => play(at)} aria-label="Play again" className="group/replay grid size-11 place-items-center rounded-full text-dye-muted hover:text-white focus-visible:outline-2 focus-visible:outline-white">
          <RotateCcwIcon aria-hidden className="size-4.5 transition-transform duration-500 group-active/replay:-rotate-180" />
        </button>
      </div>

      {/* key: remount so the CSS sequence starts over */}
      <div key={plays} className="stage mt-5 lg:min-h-66" style={{ '--n': run.checks.length } as CSSProperties}>
        <div className="grid gap-x-10 gap-y-6 lg:grid-cols-[1.35fr_1fr]">
          <blockquote lang={isBangla(run.message) ? 'bn' : undefined} className="max-w-[44ch] rounded-2xl rounded-bl-sm bg-card px-5 py-4 text-lg leading-snug text-card-foreground sm:text-xl">
            {run.message}
          </blockquote>
          <div role="status" className="stage-verdict order-last lg:order-none">
            <p className={cn('text-4xl leading-none font-bold font-stretch-75% sm:text-5xl', run.passed ? 'text-pass' : 'text-held')}>{run.title}</p>
            <p className="mt-2 max-w-[48ch] text-dye-muted">{run.detail}</p>
          </div>
          <div className="lg:col-span-2">
            <div className="relative">
              <ol aria-label="Gate checks" className="grid auto-cols-fr grid-flow-col gap-x-1.5 sm:gap-x-3">
                {run.checks.map((c, i) => (
                  <li key={c.id} style={{ '--i': i } as CSSProperties} className="min-w-0">
                    <span aria-hidden className="flex h-14 items-center justify-center lg:justify-start"><span className="stitch" data-loose={c.passed ? undefined : ''} /></span>
                    <span className={cn('stage-label block text-sm leading-tight text-balance break-words max-lg:sr-only', c.passed ? 'text-dye-muted' : 'font-semibold text-held')}>
                      <span className="sr-only">{c.passed ? 'Passed: ' : 'Held: '}</span>
                      {checkLabel(c)}
                    </span>
                  </li>
                ))}
              </ol>
              <span aria-hidden className="needle">
                <svg viewBox="0 0 64 12" className="w-16"><path d="M0 6 L50 2.6 Q64 3 64 6 Q64 9 50 9.4 Z" fill="currentColor" /><path d="M6 6 H14" stroke="var(--dye)" strokeWidth="1.6" strokeLinecap="round" /></svg>
              </span>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
