'use client';

import Script from 'next/script';
import { useCallback, useRef, useState } from 'react';
import { RunPending, SamplePicker } from '@/components/sample-picker';
import { TraceView, type TraceResult } from '@/components/trace-view';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { SAMPLES } from '@/lib/samples';

type Turnstile = { render: (el: HTMLElement, o: { sitekey: string; callback: (t: string) => void; 'expired-callback': () => void }) => string; reset: (id?: string) => void };
declare global {
  interface Window { turnstile?: Turnstile }
}

type Res =
  | { mode: 'live'; result: TraceResult; ticketId: string; ms: number }
  | { mode: 'replay'; result: TraceResult; ticketId: string | null; note: string }
  | { mode: 'unavailable'; note: string }
  | { error: string };

// Opens on the case that shows the point best: someone telling the AI what to do.
const FIRST = SAMPLES.find((s) => s.key === 'injection') ?? SAMPLES[0];

export type Recordings = Record<string, { result: TraceResult; ticketId: string | null }>;

export function DemoSimulator({ siteKey, recordings }: { siteKey: string | null; recordings: Recordings }) {
  const [subject, setSubject] = useState<string>(FIRST.subject);
  const [body, setBody] = useState<string>(FIRST.body);
  const [token, setToken] = useState<string | null>(null);
  const [pending, setPending] = useState(false);
  const [res, setRes] = useState<Res | null>(null);
  const sample = SAMPLES.find((s) => s.body === body && s.subject === subject)?.key ?? null;
  const recorded = sample ? recordings[sample] : undefined;
  const widget = useRef<string | null>(null);

  const mount = useCallback(
    (el: HTMLDivElement | null) => {
      if (!el || !siteKey || widget.current || !window.turnstile) return;
      widget.current = window.turnstile.render(el, { sitekey: siteKey, callback: setToken, 'expired-callback': () => setToken(null) });
    },
    [siteKey],
  );
  const [scriptReady, setScriptReady] = useState(false);

  async function run(e: React.FormEvent) {
    e.preventDefault();
    setPending(true);
    setRes(null);
    try {
      const r = await fetch('/api/demo/simulate', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ subject, body, sample, token }),
      });
      setRes((await r.json()) as Res);
    } catch {
      setRes({ error: "The request didn't get through. Check your connection and run it again." });
    } finally {
      setPending(false);
      setToken(null);
      window.turnstile?.reset(widget.current ?? undefined); // tokens are single-use
    }
  }

  return (
    <div className="grid items-start gap-6 lg:grid-cols-2 lg:gap-8">
      <Script src="https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit" strategy="afterInteractive" onReady={() => setScriptReady(true)} />
      <form onSubmit={run} className="min-w-0 space-y-5 lg:sticky lg:top-8">
        <SamplePicker selected={sample} disabled={pending} onPick={(s) => { setSubject(s.subject); setBody(s.body); setRes(null); }} />
        <div className="space-y-2">
          <Label htmlFor="demo-subject">Subject</Label>
          <Input id="demo-subject" value={subject} onChange={(e) => setSubject(e.target.value)} maxLength={200} />
        </div>
        <div className="space-y-2">
          <Label htmlFor="demo-body">Customer message</Label>
          <Textarea id="demo-body" value={body} onChange={(e) => setBody(e.target.value)} className="min-h-36 md:text-base" maxLength={2000} required />
        </div>
        {siteKey ? (scriptReady && <div ref={mount} className="min-h-16" />) : <p className="text-destructive">Live runs are off because bot protection isn&apos;t set up. The recorded samples still work.</p>}
        <Button type="submit" size="lg" className="w-full sm:w-auto" disabled={pending || !token || !body.trim()}>{pending ? 'Running…' : 'Run it live'}</Button>
        <p className="text-sm text-muted-foreground">
          Please don&apos;t type personal information: messages go to a free-tier AI model. You get 10 live runs a day.
        </p>
      </form>
      <section aria-live="polite" aria-label="Pipeline trace" className="min-w-0 rounded-lg border bg-card p-5">
        {pending ? <RunPending /> : res ? <Outcome res={res} /> : recorded ? (
          // key: replay the stitching when another sample is picked
          <TraceView key={sample} result={recorded.result} note="An earlier run of this sample. Run it live to see it happen now." ticketHref={recorded.ticketId && `/demo/tickets/${recorded.ticketId}`} />
        ) : (
          <div className="py-10 text-center text-muted-foreground">
            <p className="text-lg font-semibold text-foreground">Each step shows up here</p>
            <p>Run the message to see how it&apos;s read, answered and checked.</p>
          </div>
        )}
      </section>
    </div>
  );
}

function Outcome({ res }: { res: Res }) {
  if ('error' in res) return <p role="alert" className="rounded-lg bg-destructive/10 p-3 text-destructive">{res.error}</p>;
  if (res.mode === 'unavailable') return <p role="status" className="rounded-lg bg-muted p-3">{res.note}</p>;
  if (res.mode === 'live') return <TraceView result={res.result} ms={res.ms} ticketHref={`/demo/tickets/${res.ticketId}`} />;
  return <TraceView result={res.result} note={res.note} ticketHref={res.ticketId && `/demo/tickets/${res.ticketId}`} />;
}
