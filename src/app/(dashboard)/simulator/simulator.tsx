'use client';

import { useActionState, useState } from 'react';
import { RunPending, SamplePicker } from '@/components/sample-picker';
import { TraceView } from '@/components/trace-view';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { submitKeepingValues } from '@/lib/form';
import { SAMPLES } from '@/lib/samples';
import { simulateAction } from './actions';

export function Simulator() {
  const [state, run, pending] = useActionState(simulateAction, null);
  const [subject, setSubject] = useState('');
  const [body, setBody] = useState('');
  const selected = SAMPLES.find((s) => s.body === body && s.subject === subject)?.key ?? null;

  return (
    <div className="grid items-start gap-8 lg:grid-cols-2">
      <form onSubmit={submitKeepingValues(run)} className="space-y-5 lg:sticky lg:top-8">
        <SamplePicker selected={selected} disabled={pending} onPick={(s) => { setSubject(s.subject); setBody(s.body); }} />
        <div className="space-y-2">
          <Label htmlFor="from">From</Label>
          <Input id="from" name="from" type="email" defaultValue="customer@example.com" required />
        </div>
        <div className="space-y-2">
          <Label htmlFor="subject">Subject</Label>
          <Input id="subject" name="subject" value={subject} onChange={(e) => setSubject(e.target.value)} maxLength={200} />
        </div>
        <div className="space-y-2">
          <Label htmlFor="body">Message</Label>
          <Textarea id="body" name="body" value={body} onChange={(e) => setBody(e.target.value)} className="min-h-40 md:text-base" maxLength={8000} required />
        </div>
        <Button type="submit" size="lg" className="w-full sm:w-auto" disabled={pending}>{pending ? 'Running…' : 'Run message'}</Button>
        <p className="text-sm text-muted-foreground">Uses the real AI and your knowledge base. The result also lands in the queue, marked as a simulator ticket. Limit: 50 runs a day.</p>
      </form>

      <section aria-live="polite" aria-label="Pipeline trace" className="min-w-0 rounded-lg border bg-card p-5">
        {pending ? <RunPending /> : !state ? (
          <div className="py-10 text-center text-muted-foreground">
            <p className="text-lg font-semibold text-foreground">Each step shows up here</p>
            <p>Pick a sample or write your own message, then run it.</p>
          </div>
        ) : state.ok ? (
          <TraceView result={state.result} ms={state.ms} ticketHref={`/tickets/${state.ticketId}`} />
        ) : (
          <p role="alert" className="rounded-lg bg-destructive/10 p-3 text-destructive">{state.error}</p>
        )}
      </section>
    </div>
  );
}
