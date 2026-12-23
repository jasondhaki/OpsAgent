import Link from 'next/link';
import type { CSSProperties, ReactNode } from 'react';
import { z } from 'zod';
import { GateChecklist } from '@/components/gate-checklist';
import { Seam } from '@/components/seam';
import { Badge } from '@/components/ui/badge';
import { buttonVariants } from '@/components/ui/button';
import { Classification, DraftOutput, GateDecision, GroundednessReport, ValidatorReport } from '@/lib/contracts';
import { humanize, isBangla } from '@/lib/format';
import { holdReason, intentLabel, languageLabel, riskLabel, violationLabel } from '@/lib/labels';

export type TraceResult = {
  outcome: string;
  reason?: string;
  trace: { step: string; ms: number; data: unknown }[];
  draft?: { body: string } | null;
  gate?: { wouldAutosend: boolean } | null;
};

const seconds = (ms: number) => (ms < 1000 ? `${ms} ms` : `${(ms / 1000).toFixed(1)} s`);

export function verdict(r: TraceResult): { title: string; detail: string } {
  const gate = GateDecision.safeParse(r.gate).data;
  if (r.reason === 'spam') return { title: 'Closed as spam', detail: 'No reply is written.' };
  if (r.reason === 'ai_unavailable') return { title: 'Held for a person', detail: 'The AI was unavailable, so a person answers.' };
  if (r.outcome === 'deferred') return { title: 'Not finished', detail: 'It ran out of time. Run it again.' };
  if (!gate) return { title: humanize(r.outcome), detail: '' };
  return gate.wouldAutosend
    ? { title: 'Passed every check', detail: 'A reply like this could go out without review, if the owner turns that on for this kind of message.' }
    : { title: 'Held for a person', detail: holdReason(gate.checks) ?? '' };
}

/** Step-by-step pipeline trace (dashboard simulator and public demo). */
export function TraceView({ result, ms, ticketHref, note }: { result: TraceResult; ms?: number; ticketHref: string | null; note?: string }) {
  const v = verdict(result);
  const gate = GateDecision.safeParse(result.gate).data;
  return (
    <div className="space-y-6">
      {note && <p role="status" className="rounded-lg bg-muted px-3 py-2 text-sm">{note}</p>}
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <p className="text-2xl leading-tight font-semibold font-stretch-90% first-letter:uppercase">{v.title}</p>
          {v.detail && <p className="text-muted-foreground">{v.detail}</p>}
          {ms !== undefined && <p className="text-sm text-muted-foreground">Live run, {seconds(ms)}</p>}
        </div>
        {ticketHref && <Link href={ticketHref} className={buttonVariants({ variant: 'outline', size: 'sm' })}>Open ticket</Link>}
      </div>
      {gate && <Seam checks={gate.checks} draw className="h-6 w-full gap-1.5" />}
      {result.draft && (
        <div className="rounded-xl rounded-br-sm bg-secondary p-4">
          <p className="mb-1 text-sm text-muted-foreground">Drafted reply</p>
          <p lang={isBangla(result.draft.body) ? 'bn' : undefined} className="text-base leading-relaxed break-words whitespace-pre-wrap">{result.draft.body}</p>
        </div>
      )}
      <ol className="thread relative space-y-6 pl-5" style={{ '--n': result.trace.length } as CSSProperties}>
        {result.trace.map((s, i) => {
          const { title, body } = describe(s.step, s.data);
          return (
            <li key={i} style={{ '--i': i } as CSSProperties} className="relative space-y-2 text-sm before:absolute before:top-2 before:-left-[1.6rem] before:size-2.5 before:rounded-full before:bg-primary before:ring-4 before:ring-card">
              <div className="flex items-baseline justify-between gap-3">
                <h3 className="text-base font-semibold">{title}</h3>
                {s.ms > 0 && <span className="shrink-0 text-muted-foreground tabular-nums">{seconds(s.ms)}</span>}
              </div>
              {body}
              <details>
                <summary className="w-fit text-muted-foreground">Raw data</summary>
                <pre className="mt-2 max-h-72 overflow-auto rounded-lg bg-muted p-3 font-mono text-xs">{JSON.stringify(s.data, null, 2)}</pre>
              </details>
            </li>
          );
        })}
      </ol>
    </div>
  );
}

const Failed = z.object({ error: z.string() });
const Redacted = z.object({ redacted: z.string(), found: z.record(z.string(), z.number()), ruleFlags: z.array(z.string()) });
const Context = z.object({ chunks: z.array(z.object({ id: z.string(), title: z.string().nullable(), similarity: z.number() })), facts: z.unknown(), orderVerified: z.boolean() });

/** Plain-language summary of one step. Recorded traces can be old, so anything unrecognised falls back to raw data only. */
function describe(step: string, data: unknown): { title: string; body: ReactNode } {
  const failed = Failed.safeParse(data).data;
  const muted = (t: ReactNode) => <p className="text-muted-foreground">{t}</p>;
  const say = (title: string, body: ReactNode) => ({ title, body: failed ? <p className="text-destructive">This step failed, so the message goes to a person.</p> : body });

  switch (step) {
    case 'redact_rules': {
      const d = Redacted.safeParse(data).data;
      const hidden = d ? Object.values(d.found).reduce((a, b) => a + b, 0) : 0;
      return say('Hide personal details, apply keyword rules', d && (
        <>
          {muted(hidden ? `${hidden} personal ${hidden === 1 ? 'detail' : 'details'} hidden before the AI sees the message.` : 'No emails, phone numbers or payment IDs to hide.')}
          <Flags flags={d.ruleFlags} none="No keyword rule matched." />
        </>
      ));
    }
    case 'classify': {
      const d = Classification.safeParse(data).data;
      return say('Work out what the customer wants', d && (
        <>
          <p><strong className="font-semibold">{intentLabel(d.intent)}</strong>, {languageLabel(d.language)}, {d.sentiment} mood, {d.urgency} urgency</p>
          {muted(d.reasoning)}
          <Flags flags={d.riskFlags} none="The AI saw no risks." />
        </>
      ));
    }
    case 'context': {
      const d = Context.safeParse(data).data;
      return say("Look up the shop's facts", d && (
        d.chunks.length ? (
          <ul className="space-y-1.5">
            {d.chunks.map((c, i) => (
              <li key={c.id} className="grid grid-cols-[1fr_5rem_2.5rem] items-center gap-3">
                <span className="truncate">{c.title ?? 'Untitled'}</span>
                <span aria-hidden className="h-1.5 rounded-full bg-muted"><span className="grow-x block h-full rounded-full bg-primary" style={{ '--i': i + 4, width: `${Math.max(0, Math.min(1, c.similarity)) * 100}%` } as CSSProperties} /></span>
                <span className="text-right tabular-nums">{Math.round(c.similarity * 100)}%</span>
              </li>
            ))}
          </ul>
        ) : muted(d.orderVerified ? 'Order found, and the sender matches the email on file.' : d.facts ? 'Checked the order system. Order details are only shared with the email on file.' : 'Not needed: this kind of message gets an acknowledgement, not an answer.')
      ));
    }
    case 'draft': {
      const d = DraftOutput.safeParse(data).data;
      return say('Write a reply', d && muted(d.needsHumanBecause ? `The AI asked for a person: ${d.needsHumanBecause}` : `Uses ${d.citedChunkIds.length} ${d.citedChunkIds.length === 1 ? 'source' : 'sources'} from the knowledge base.`));
    }
    case 'validate': {
      const d = ValidatorReport.safeParse(data).data;
      return say('Check numbers, promises and links', d && (
        d.passed ? muted('Nothing unsupported in the draft.') : (
          <ul className="list-disc space-y-0.5 pl-5">{d.violations.map((x, i) => <li key={i} className="break-words">{violationLabel(x.code)}: {x.detail}</li>)}</ul>
        )
      ));
    }
    case 'groundedness': {
      const d = GroundednessReport.safeParse(data).data;
      return say('Confirm every claim has a source', d && (
        <>
          {muted(d.verdict === 'supported' ? 'Every claim is supported.' : `${humanize(d.verdict)}.`)}
          {d.unsupportedClaims.length > 0 && <ul className="list-disc pl-5">{d.unsupportedClaims.map((c, i) => <li key={i}>{c}</li>)}</ul>}
        </>
      ));
    }
    case 'gate': {
      const d = GateDecision.safeParse(data).data;
      return say('The gate decides', d && <GateChecklist gate={d} seam={false} />);
    }
    default:
      return say(humanize(step), null);
  }
}

function Flags({ flags, none }: { flags: string[]; none: string }) {
  if (!flags.length) return <p className="text-muted-foreground">{none}</p>;
  return <p className="flex flex-wrap gap-1.5">{flags.map((f) => <Badge key={f} variant="destructive">{riskLabel(f)}</Badge>)}</p>;
}
