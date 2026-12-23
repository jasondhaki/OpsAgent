import type { Metadata } from 'next';
import type { CSSProperties, ReactNode } from 'react';
import { EmptyState, PageHeader } from '@/components/page';
import { daysAgoIso } from '@/lib/format';
import { computeInsights } from '@/lib/insights';
import { intentLabel } from '@/lib/labels';
import { requirePageMember } from '@/server/auth/requireMember';
import { userDb } from '@/server/db/user';

export const metadata: Metadata = { title: 'Insights' };

const DAYS = 30;
const pct = (x: number | null) => (x === null ? 'No data' : `${Math.round(x * 100)}%`);
const mins = (x: number | null) => (x === null ? 'No data' : x < 90 ? `${Math.round(x)} min` : `${(x / 60).toFixed(1)} h`);

const dayFmt = new Intl.DateTimeFormat('en-GB', { day: 'numeric', month: 'short', timeZone: 'UTC' });
const day = (d: string) => dayFmt.format(new Date(d)); // already a Dhaka calendar day

export default async function InsightsPage() {
  const m = await requirePageMember();
  const sb = await userDb();
  const since = daysAgoIso(DAYS);
  // ponytail: pulls raw rows (capped) and aggregates in TS; move to SQL views when volume passes a few thousand/month.
  const [{ data: tickets, error }, { data: events }, { data: runs }] = await Promise.all([
    sb.from('tickets').select('id, created_at, intent, status, gate').eq('org_id', m.orgId).neq('channel', 'simulator').gte('created_at', since).limit(5000),
    sb.from('ticket_events').select('ticket_id, type, data, created_at').eq('org_id', m.orgId).in('type', ['ingested', 'drafted', 'approved', 'sent']).gte('created_at', since).limit(20000),
    sb.from('ai_runs').select('provider, ok, step').eq('org_id', m.orgId).gte('created_at', since).limit(20000),
  ]);
  if (error) throw error;
  const r = computeInsights({ tickets, events: events ?? [], runs: runs ?? [], days: DAYS });
  const maxDay = Math.max(1, ...r.perDay.map((d) => d.count));
  const maxIntent = Math.max(1, ...r.intentMix.map((d) => d.count));

  const approved = r.approvals.reduce((n, a) => n + a.approved, 0);
  const unedited = r.approvals.reduce((n, a) => n + a.unedited, 0);

  return (
    <div className="space-y-8">
      <PageHeader title="Insights">The last {DAYS} days of real messages. Simulator runs aren&apos;t counted.</PageHeader>

      <section aria-label="Headline metrics">
        <dl className="grid grid-cols-2 gap-px overflow-hidden rounded-lg border bg-border lg:grid-cols-4">
          <Stat label="Messages" value={String(r.total)} hint={`${r.gatedCount} went through the gate`} />
          <Stat label="Approved without edits" value={pct(approved ? unedited / approved : null)} hint={`${unedited} of ${approved} approvals`} />
          <Stat label="Safe to send without review" value={pct(r.wouldAutosendRate)} hint="Passed every gate check" />
          <Stat label="Typical time to reply" value={mins(r.medianMinutesToSend)} hint={`Median, including review. Drafting: ${mins(r.medianMinutesToDraft)}`} />
        </dl>
        <p className="mt-3 text-sm text-muted-foreground">
          {r.fallbackRate !== null && `Backup AI model used for ${pct(r.fallbackRate)} of calls. `}{r.errors ? <span className="font-medium text-destructive">{r.errors} {r.errors === 1 ? 'error' : 'errors'}</span> : 'No errors'} (failed messages and AI calls).
        </p>
      </section>

      <Panel title="Messages per day">
        {!r.total ? <EmptyState title="No messages in this period" /> : (
          <>
            <div className="grid grid-cols-[auto_1fr] gap-x-3 text-sm text-muted-foreground tabular-nums">
              <div aria-hidden className="flex h-44 flex-col justify-between text-right leading-none"><span>{maxDay}</span><span>0</span></div>
              <div role="img" aria-label={`Messages per day over ${DAYS} days. Busiest day: ${maxDay}.`} className="flex h-44 items-stretch border-t border-b border-t-border border-b-input">
                {r.perDay.map((d, i) => (
                  // The full-height column is the hover target; the bar inside is the mark.
                  <div key={d.day} className="group relative flex flex-1 items-end px-px hover:bg-muted">
                    {d.count > 0 && <div className="grow-y mx-auto w-full max-w-5 rounded-t-sm bg-primary" style={{ '--i': i, height: `${(d.count / maxDay) * 100}%` } as CSSProperties} />}
                    <span className={`pointer-events-none absolute bottom-full z-10 mb-1 hidden rounded-md bg-foreground px-2 py-1 whitespace-nowrap text-background group-hover:block ${i < DAYS / 2 ? 'left-0' : 'right-0'}`}>
                      <strong className="font-semibold">{d.count}</strong> on {day(d.day)}
                    </span>
                  </div>
                ))}
              </div>
              <span />
              <div aria-hidden className="mt-2 flex justify-between">
                {[0, 10, 20, DAYS - 1].map((i) => <span key={i}>{r.perDay[i] && day(r.perDay[i].day)}</span>)}
              </div>
            </div>
            <details className="text-sm">
              <summary className="w-fit text-muted-foreground">Show as a table</summary>
              <table className="mt-3 text-left tabular-nums">
                <thead><tr><th className="pr-8 font-semibold">Day</th><th className="font-semibold">Messages</th></tr></thead>
                <tbody>{r.perDay.filter((d) => d.count).map((d) => <tr key={d.day}><td className="pr-8">{day(d.day)}</td><td>{d.count}</td></tr>)}</tbody>
              </table>
            </details>
          </>
        )}
      </Panel>

      <div className="grid gap-8 lg:grid-cols-2">
        <Panel title="What customers write about">
          {!r.intentMix.length ? <p className="text-muted-foreground">No messages have been classified yet.</p> : (
            <table className="w-full">
              <thead className="sr-only"><tr><th>Kind of message</th><th>Share</th><th>Messages</th></tr></thead>
              <tbody>
                {r.intentMix.map((x, i) => (
                  <tr key={x.intent}>
                    <th scope="row" className="py-1.5 pr-4 text-left font-normal">{intentLabel(x.intent)}</th>
                    <td className="w-2/5 py-1.5"><div className="grow-x h-2.5 rounded-r-sm bg-primary" style={{ '--i': i, width: `${(x.count / maxIntent) * 100}%` } as CSSProperties} aria-hidden /></td>
                    <td className="w-12 py-1.5 text-right tabular-nums">{x.count}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </Panel>

        <Panel title="Approved without edits">
          <p className="text-muted-foreground">When a kind of message is approved unchanged again and again, it may be ready for auto-send.</p>
          {!r.approvals.length ? <p>No replies have been approved yet.</p> : (
            <table className="w-full text-left">
              <thead className="text-muted-foreground"><tr className="border-b"><th className="py-2 font-normal">Kind of message</th><th className="py-2 text-right font-normal">Approved</th><th className="py-2 text-right font-normal">Unchanged</th></tr></thead>
              <tbody className="divide-y">
                {r.approvals.map((a) => (
                  <tr key={a.intent}>
                    <th scope="row" className="py-2 font-normal">{intentLabel(a.intent)}</th>
                    <td className="py-2 text-right tabular-nums">{a.approved}</td>
                    <td className="py-2 text-right tabular-nums">{a.unedited} ({pct(a.unedited / a.approved)})</td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </Panel>
      </div>
    </div>
  );
}

function Panel({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="space-y-4 rounded-lg border bg-card p-5">
      <h2 className="text-xl font-semibold">{title}</h2>
      {children}
    </section>
  );
}

function Stat({ label, value, hint }: { label: string; value: string; hint: string }) {
  return (
    <div className="flex flex-col bg-card p-4">
      <dt className="text-muted-foreground">{label}</dt>
      <dd className="mt-1 text-3xl leading-tight font-semibold font-stretch-90%">{value}</dd>
      <dd className="mt-auto pt-1 text-sm text-muted-foreground">{hint}</dd>
    </div>
  );
}
