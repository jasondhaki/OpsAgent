import type { Metadata } from 'next';
import Link from 'next/link';
import { ViewTransition } from 'react';
import { cn } from 'cn';
import { EmptyState, PageHeader } from '@/components/page';
import { Seam } from '@/components/seam';
import { StatusBadge } from '@/components/status-badge';
import { Badge } from '@/components/ui/badge';
import { GateDecision } from '@/lib/contracts';
import { Constants } from '@/lib/database.types';
import { age } from '@/lib/format';
import { holdReason, intentLabel, languageLabel, riskLabel } from '@/lib/labels';
import { requirePageMember } from '@/server/auth/requireMember';
import { userDb } from '@/server/db/user';
import { QueueFilters } from './filters';

export const metadata: Metadata = { title: 'Queue' };

const E = Constants.public.Enums;
type Status = (typeof E.ticket_status)[number];
type Tab = Status | 'open' | 'all';
const IN_PROGRESS: Status[] = ['received', 'processing']; // the 'open' tab: where a stuck ticket shows up
const TABS: { value: Tab; label: string }[] = [
  { value: 'needs_review', label: 'Needs review' },
  { value: 'open', label: 'In progress' },
  { value: 'error', label: 'Failed' },
  { value: 'approved', label: 'Approved' },
  { value: 'sent', label: 'Sent' },
  { value: 'rejected', label: 'Rejected' },
  { value: 'closed', label: 'Closed' },
  { value: 'all', label: 'All' },
];

const pick = <T extends string>(v: string | string[] | undefined, allowed: readonly T[]): T | undefined =>
  typeof v === 'string' && (allowed as readonly string[]).includes(v) ? (v as T) : undefined;

export default async function QueuePage({ searchParams }: PageProps<'/queue'>) {
  const m = await requirePageMember();
  const sp = await searchParams;
  const status: Tab = sp.status === 'all' || sp.status === 'open' ? sp.status : (pick(sp.status, E.ticket_status) ?? 'needs_review');
  const intent = pick(sp.intent, E.ticket_intent);
  const urgency = pick(sp.urgency, E.urgency_level);
  // Characters with meaning in a PostgREST filter are dropped, so a search can't change the query.
  const search = typeof sp.q === 'string' ? sp.q.replace(/[,()"\\%*]/g, ' ').trim().slice(0, 100) : '';

  const sb = await userDb();
  let q = sb
    .from('tickets')
    .select('id, subject, status, intent, urgency, language, risk_flags, channel, gate, last_message_at, customer:customers(email), messages(body_text)')
    .eq('org_id', m.orgId)
    .eq('messages.direction', 'inbound')
    .order('created_at', { referencedTable: 'messages', ascending: false })
    .limit(1, { referencedTable: 'messages' })
    .order('last_message_at', { ascending: false })
    .limit(100);
  if (status === 'open') q = q.in('status', IN_PROGRESS);
  else if (status !== 'all') q = q.eq('status', status);
  if (intent) q = q.eq('intent', intent);
  if (urgency) q = q.eq('urgency', urgency);
  if (search) {
    const { data: people } = await sb.from('customers').select('id').eq('org_id', m.orgId).ilike('email', `%${search}%`).limit(100);
    q = q.or([`subject.ilike."%${search}%"`, ...(people?.length ? [`customer_id.in.(${people.map((p) => p.id).join(',')})`] : [])].join(','));
  }
  const count = (s: Status[]) => sb.from('tickets').select('id', { count: 'exact', head: true }).eq('org_id', m.orgId).in('status', s);
  const [{ data: tickets, error }, waiting, open, failed] = await Promise.all([q, count(['needs_review']), count(IN_PROGRESS), count(['error'])]);
  if (error) throw error;
  const counts: Partial<Record<Tab, number | null>> = { needs_review: waiting.count, open: open.count, error: failed.count };
  const filtered = !!(intent || urgency || search);
  const tabHref = (s: string) => `/queue?${new URLSearchParams({ status: s, ...(intent && { intent }), ...(urgency && { urgency }), ...(search && { q: search }) })}`;

  return (
    <div className="space-y-6">
      <PageHeader title="Queue">
        {waiting.count ? `${waiting.count} ${waiting.count === 1 ? 'reply is' : 'replies are'} waiting for a person. Nothing goes out until someone approves it.` : 'No replies are waiting.'}
      </PageHeader>

      <div className="space-y-4">
        <nav aria-label="Ticket status" className="-mx-4 flex overflow-x-auto border-b px-4 lg:mx-0 lg:px-0">
          {TABS.map((t) => (
            <Link
              key={t.value}
              href={tabHref(t.value)}
              aria-current={t.value === status ? 'page' : undefined}
              className={cn('-mb-px flex min-h-11 shrink-0 items-center gap-1.5 border-b-3 border-transparent px-3 text-muted-foreground hover:text-foreground', t.value === status && 'border-primary font-semibold text-foreground')}
            >
              {t.label}
              {!!counts[t.value] && <span className={cn('rounded-sm px-1.5 text-sm tabular-nums', t.value === 'error' ? 'bg-destructive/10 text-destructive' : 'bg-held-soft text-held')}>{counts[t.value]}</span>}
            </Link>
          ))}
        </nav>
        <QueueFilters key={`${status}|${intent}|${urgency}|${search}`} status={status} intent={intent ?? ''} urgency={urgency ?? ''} q={search} />
      </div>

      {!tickets.length ? (
        filtered ? (
          <EmptyState title="Nothing matches">
            <Link href={`/queue?status=${status}`} className="font-medium text-primary underline underline-offset-4">Clear the filters</Link> to see every ticket here.
          </EmptyState>
        ) : status === 'needs_review' ? (
          <EmptyState title="You're all caught up">New messages show up here as soon as a reply is drafted.</EmptyState>
        ) : (
          <EmptyState title="Nothing here yet" />
        )
      ) : (
        <ul className="divide-y overflow-hidden rounded-lg border bg-card">
          {tickets.map((t) => {
            const gate = GateDecision.safeParse(t.gate).data;
            const reason = gate && holdReason(gate.checks);
            const snippet = t.messages[0]?.body_text;
            return (
              <li key={t.id}>
                <Link href={`/tickets/${t.id}`} className="grid gap-x-6 gap-y-2 p-4 -outline-offset-2 transition-colors hover:bg-muted/60 md:grid-cols-[minmax(0,1fr)_15rem]">
                  <div className="min-w-0 space-y-1">
                    <div className="flex items-baseline justify-between gap-3">
                      <ViewTransition name={`subject-${t.id}`} share="subject" default="none">
                        <p className="line-clamp-1 text-base font-semibold break-all">{t.subject || '(no subject)'}</p>
                      </ViewTransition>
                      <span className="shrink-0 text-sm text-muted-foreground tabular-nums md:hidden">{age(t.last_message_at)}</span>
                    </div>
                    <p className="truncate text-sm text-muted-foreground">{t.customer?.email ?? 'Unknown sender'}</p>
                    {snippet && <p lang={t.language === 'bn' ? 'bn' : undefined} className="line-clamp-2 max-w-[75ch] leading-relaxed break-words">{snippet}</p>}
                    <div className="flex flex-wrap gap-1.5 pt-1">
                      {status !== 'needs_review' && <StatusBadge status={t.status} />}
                      {t.intent && <Badge variant="secondary">{intentLabel(t.intent)}</Badge>}
                      {t.urgency === 'high' && <Badge variant="destructive">Urgent</Badge>}
                      {t.risk_flags.map((f) => <Badge key={f} variant="destructive">{riskLabel(f)}</Badge>)}
                      {t.language && t.language !== 'en' && <Badge variant="outline">{languageLabel(t.language)}</Badge>}
                      {t.channel === 'simulator' && <Badge variant="outline">Simulator</Badge>}
                    </div>
                  </div>
                  <div className="flex items-center gap-3 text-sm md:flex-col md:items-end md:gap-1.5 md:text-right">
                    <span className="hidden text-muted-foreground tabular-nums md:block" title="Time since the last message">{age(t.last_message_at)} ago</span>
                    {gate && <Seam checks={gate.checks} className="w-24 shrink-0 md:w-36" />}
                    {gate && <span className="min-w-0 text-muted-foreground">{reason ?? 'All checks passed'}</span>}
                  </div>
                </Link>
              </li>
            );
          })}
        </ul>
      )}
      {tickets.length === 100 && <p className="text-center text-muted-foreground">Showing the latest 100. Search or filter to find older tickets.</p>}
    </div>
  );
}
