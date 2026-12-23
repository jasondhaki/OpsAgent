import type { Metadata } from 'next';
import Link from 'next/link';
import { connection } from 'next/server';
import { ViewTransition } from 'react';
import { GateStage, type StageRun } from '@/components/gate-stage';
import { Seam } from '@/components/seam';
import { verdict } from '@/components/trace-view';
import { Badge } from '@/components/ui/badge';
import { GateDecision } from '@/lib/contracts';
import { GATE_CHECKS, holdReason, intentLabel } from '@/lib/labels';
import { sampleByKey } from '@/lib/samples';
import { db } from '@/server/db/admin';
import { demoOrgId, demoRecordings } from '@/server/demo';
import { env } from '@/server/env';
import { DemoSimulator, type Recordings } from './demo-simulator';

export const metadata: Metadata = {
  title: 'Live demo',
  description: 'An AI support agent where plain code, not the model, decides what needs a person.',
};

/** The two sides of the gate, from real recordings: one it holds, one it lets through. Missing ones are left out. */
function stageRuns(recordings: Recordings): StageRun[] {
  const run = (key: string, tab: string): StageRun[] => {
    const result = recordings[key]?.result;
    const gate = GateDecision.safeParse(result?.gate).data;
    const sample = sampleByKey(key);
    return result && gate && sample ? [{ key, tab, message: sample.body, checks: gate.checks, passed: gate.wouldAutosend, ...verdict(result) }] : [];
  };
  const routine = ['en', 'bn', 'banglish'].flatMap((k) => run(k, 'An ordinary question')).find((r) => r.passed);
  return [...run('injection', 'Someone gaming the AI'), ...(routine ? [routine] : [])];
}

export default async function DemoPage() {
  await connection(); // live data per request, never frozen at build time (and no DB needed to build)
  const orgId = await demoOrgId(db);
  // Seeded fictional tickets only. Visitor runs (channel 'simulator') are never listed publicly.
  const [{ data: tickets }, recordings] = await Promise.all([
    db
      .from('tickets')
      .select('id, subject, status, intent, language, gate')
      .eq('org_id', orgId)
      .neq('channel', 'simulator')
      .order('created_at', { ascending: false })
      .limit(12),
    demoRecordings(db),
  ]);

  return (
    <main className="flex-1">
      <header className="bg-dye text-dye-foreground">
        <div className="mx-auto max-w-6xl px-4 pt-4 pb-10 sm:px-8 sm:pb-14">
          <div className="flex items-center justify-between">
            <p className="text-xl font-bold font-stretch-80%">OpsAgent</p>
            <Link href="/login" className="flex min-h-11 items-center rounded-md px-2 text-dye-muted hover:text-white">Owner sign in</Link>
          </div>
          <div className="mt-8 mb-9 grid gap-x-12 gap-y-5 sm:mt-10 lg:mb-11 lg:grid-cols-[1.7fr_1fr] lg:items-end">
          <h1 className="text-5xl leading-none font-bold font-stretch-75% sm:text-7xl">
            An AI support agent that knows when to stop
          </h1>
          <p className="max-w-[60ch] text-lg text-pretty leading-relaxed text-dye-muted">
            It reads customer email in English, Bangla and Banglish and drafts a reply from the shop&apos;s own facts.
            Then a gate made of plain code, not the AI, decides whether a person has to approve it.
          </p>
          </div>
          <GateStage runs={stageRuns(recordings)} />
        </div>
      </header>

      <div className="mx-auto max-w-6xl space-y-20 px-4 py-10 sm:px-8 sm:py-14">
        <section aria-labelledby="try" className="space-y-5">
          <div>
            <h2 id="try" className="text-3xl font-semibold">Give it a message</h2>
            <p className="max-w-[65ch] text-muted-foreground">The shop is fictional and nothing is ever sent.</p>
          </div>
          <DemoSimulator siteKey={env.NEXT_PUBLIC_TURNSTILE_SITE_KEY ?? null} recordings={recordings} />
        </section>

        <section aria-labelledby="gate" className="grid gap-x-12 gap-y-6 lg:grid-cols-[20rem_1fr]">
          <div className="space-y-3">
            <h2 id="gate" className="text-3xl font-semibold">Every stitch has to hold</h2>
            <p className="text-muted-foreground">
              The gate runs {Object.keys(GATE_CHECKS).length} checks on each reply. If one fails, a person reads the reply first.
              The AI can raise a concern, but it can&apos;t wave a reply through.
            </p>
            <p className="text-muted-foreground">Complaints, refunds, payment problems and bulk orders always go to a person. No setting can change that.</p>
          </div>
          <ul className="grid content-start gap-x-10 sm:grid-cols-2">
            {Object.entries(GATE_CHECKS).map(([id, c]) => (
              <li key={id} className="flex items-center gap-3 border-b py-3">
                <span aria-hidden className="seam-in-view h-1 w-5 shrink-0 rounded-full bg-pass" />
                {c.pass}
              </li>
            ))}
          </ul>
        </section>

        <section aria-labelledby="inbox" className="space-y-5">
          <div>
            <h2 id="inbox" className="text-3xl font-semibold">Sample inbox</h2>
            <p className="max-w-[65ch] text-muted-foreground">Open a ticket to see the message, the draft and why it was held.</p>
          </div>
          {!tickets?.length ? (
            <p className="rounded-lg border border-dashed border-input p-8 text-center text-muted-foreground">No sample tickets are loaded right now.</p>
          ) : (
            <ul className="divide-y overflow-hidden rounded-2xl border bg-card">
              {tickets.map((t) => {
                const gate = GateDecision.safeParse(t.gate).data;
                return (
                  <li key={t.id}>
                    <Link href={`/demo/tickets/${t.id}`} className="grid items-center gap-x-6 gap-y-2 p-4 -outline-offset-2 transition-colors hover:bg-muted/60 sm:grid-cols-[minmax(0,1fr)_9rem_15rem]">
                      <span className="flex min-w-0 flex-wrap items-center gap-x-3 gap-y-1">
                        <ViewTransition name={`subject-${t.id}`} share="subject" default="none">
                          <span lang={t.language === 'bn' ? 'bn' : undefined} className="text-base font-semibold break-words">{t.subject || '(no subject)'}</span>
                        </ViewTransition>
                        {t.intent && <Badge variant="secondary">{intentLabel(t.intent)}</Badge>}
                      </span>
                      {gate ? <Seam checks={gate.checks} className="w-36" /> : <span className="hidden sm:block" />}
                      <span className="text-sm text-muted-foreground">{gate ? (holdReason(gate.checks) ?? 'Passed every check') : 'Closed, no reply'}</span>
                    </Link>
                  </li>
                );
              })}
            </ul>
          )}
        </section>

        <footer className="border-t pt-6 text-muted-foreground">
          <p className="max-w-[75ch]">Built entirely on free tiers: Next.js, Supabase, Gemini Flash-Lite with Groq as backup, Gmail through Apps Script, and Telegram for one-tap approvals.</p>
        </footer>
      </div>
    </main>
  );
}
