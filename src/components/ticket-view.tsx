import { ArrowLeftIcon } from 'lucide-react';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { ViewTransition, type ReactNode } from 'react';
import { z } from 'zod';
import { GateChecklist } from '@/components/gate-checklist';
import { LeadFacts } from '@/components/lead-facts';
import { StatusBadge } from '@/components/status-badge';
import { Badge } from '@/components/ui/badge';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Classification, GateDecision, GroundednessReport, ValidatorReport } from '@/lib/contracts';
import { formatDhaka, humanize, isBangla } from '@/lib/format';
import { actorLabel, eventLabel, holdReason, intentLabel, languageLabel, riskLabel, violationLabel } from '@/lib/labels';
import type { Db } from '@/server/db/admin';

const Citations = z.array(z.object({ chunkId: z.string(), title: z.string().nullable(), similarity: z.number().nullable() }));

export type ReviewSlot = (p: { ticketId: string; draftId: string | null; draftBody: string; status: string; question: string }) => ReactNode;

/**
 * Ticket detail (thread, draft, gate checklist, classification, checks, timeline), shared by the
 * dashboard (user client, RLS) and the public demo (service client, demo org only).
 * Every query is scoped to `orgId` — with the service client, that scoping is the only guard.
 */
export async function TicketView({ sb, orgId, id, back, review }: { sb: Db; orgId: string; id: string; back: { href: string; label: string }; review?: ReviewSlot }) {
  if (!z.uuid().safeParse(id).success) notFound();
  const { data: t } = await sb.from('tickets').select('*, customer:customers(email)').eq('id', id).eq('org_id', orgId).maybeSingle();
  if (!t) notFound();
  const [{ data: messages }, { data: drafts }, { data: events }] = await Promise.all([
    sb.from('messages').select('id, direction, from_address, body_text, created_at').eq('ticket_id', id).eq('org_id', orgId).order('created_at'),
    sb.from('drafts').select('id, version, body, author, citations, validator, groundedness, meta, created_at').eq('ticket_id', id).eq('org_id', orgId).order('version', { ascending: false }),
    sb.from('ticket_events').select('id, actor, type, data, created_at').eq('ticket_id', id).eq('org_id', orgId).order('created_at'),
  ]);
  const latest = drafts?.[0] ?? null;
  const latestAi = drafts?.find((d) => d.author === 'ai') ?? null;
  const cls = Classification.safeParse(t.classification).data;
  const gate = GateDecision.safeParse(t.gate).data;
  const validator = ValidatorReport.safeParse(latestAi?.validator).data;
  const grounded = GroundednessReport.safeParse(latestAi?.groundedness).data;
  const citations = Citations.safeParse(latestAi?.citations).data ?? [];
  const { data: chunks } = citations.length
    ? await sb.from('kb_chunks').select('id, content').eq('org_id', orgId).in('id', citations.map((c) => c.chunkId))
    : { data: [] };

  const lang = t.language === 'bn' ? 'bn' : undefined;
  const reason = t.status === 'needs_review' && gate ? holdReason(gate.checks) : null;
  // About the AI draft, so only while that draft is the one up for approval.
  const problems = t.status !== 'needs_review' || latest?.author !== 'ai' ? [] : [
    ...(validator?.violations.map((v) => `${violationLabel(v.code)}: ${v.detail}`) ?? []),
    ...(grounded?.unsupportedClaims.map((c) => `Not backed by a source: ${c}`) ?? []),
  ];

  return (
    // Room for the phone approve bar, which floats over the end of the page.
    <div className={review ? 'space-y-6 pb-20 lg:pb-0' : 'space-y-6'}>
      <header className="space-y-3">
        <Link href={back.href} className="-ml-1 inline-flex min-h-11 items-center gap-1.5 rounded-md px-1 text-muted-foreground hover:text-foreground md:min-h-0">
          <ArrowLeftIcon aria-hidden className="size-4" /> {back.label}
        </Link>
        <ViewTransition name={`subject-${t.id}`} share="subject" default="none">
          <h1 className="w-fit max-w-full text-3xl leading-tight font-semibold break-words">{t.subject || '(no subject)'}</h1>
        </ViewTransition>
        <div className="flex flex-wrap items-center gap-1.5">
          <StatusBadge status={t.status} />
          {t.intent && <Badge variant="secondary">{intentLabel(t.intent)}</Badge>}
          {t.channel === 'simulator' && <Badge variant="outline">Simulator, never sent</Badge>}
          {t.risk_flags.map((f) => <Badge key={f} variant="destructive">{riskLabel(f)}</Badge>)}
        </div>
        {reason && <p className="text-base">Waiting for you because: <strong className="font-semibold">{reason}</strong></p>}
      </header>

      <div className="grid items-start gap-6 lg:grid-cols-[minmax(0,1fr)_20rem]">
        <div className="min-w-0 space-y-6">
          <section aria-label="Conversation" className="space-y-3">
            {messages?.map((msg) => {
              const ours = msg.direction === 'outbound';
              return (
                <article key={msg.id} className={ours ? 'ml-8 rounded-xl rounded-br-sm bg-secondary p-4' : 'mr-8 rounded-xl rounded-bl-sm border bg-card p-4'}>
                  <p className="mb-1.5 flex flex-wrap justify-between gap-x-3 text-sm text-muted-foreground">
                    <span className="font-medium break-all text-foreground">{ours ? 'Your reply' : (msg.from_address ?? t.customer?.email ?? 'Unknown sender')}</span>
                    <time dateTime={msg.created_at}>{formatDhaka(msg.created_at)}</time>
                  </p>
                  <p lang={lang} className="max-w-[70ch] text-base leading-relaxed break-words whitespace-pre-wrap">{msg.body_text}</p>
                </article>
              );
            })}
          </section>

          <Card className="overflow-visible">
            <CardHeader>
              <CardTitle role="heading" aria-level={2}>{latest?.author === 'human' ? 'Edited reply' : 'Drafted reply'}</CardTitle>
              {latest && <p className="text-muted-foreground">Version {latest.version}, written by {latest.author === 'ai' ? 'the AI' : 'a teammate'}</p>}
            </CardHeader>
            <CardContent className="space-y-5">
              {latest ? (
                <p lang={isBangla(latest.body) ? 'bn' : undefined} className="max-w-[70ch] text-base leading-relaxed break-words whitespace-pre-wrap">{latest.body}</p>
              ) : (
                <p className="text-muted-foreground">
                  {t.intent === 'spam' ? 'No reply was drafted because this looks like spam.' : 'There is no draft yet. The AI may be unavailable or still working. You can answer from Gmail.'}
                </p>
              )}
              {problems.length > 0 && (
                <div className="rounded-lg bg-held-soft p-3 text-held">
                  <p className="font-semibold">Check before you approve</p>
                  <ul className="mt-1 list-disc space-y-0.5 pl-5">
                    {problems.map((p, i) => <li key={i} className="break-words">{p}</li>)}
                  </ul>
                </div>
              )}
              {review?.({ ticketId: t.id, draftId: latest?.id ?? null, draftBody: latest?.body ?? '', status: t.status, question: messages?.findLast((m) => m.direction === 'inbound')?.body_text ?? '' })}
            </CardContent>
          </Card>

          {citations.length > 0 && (
            <section className="space-y-2">
              <h2 className="text-lg font-semibold">Sources used</h2>
              <div className="divide-y rounded-lg border bg-card">
                {citations.map((c) => (
                  <details key={c.chunkId} className="px-4 py-3 text-sm">
                    <summary className="font-medium">
                      {c.title ?? 'Untitled'} {c.similarity !== null && <span className="font-normal text-muted-foreground">({Math.round(c.similarity * 100)}% match)</span>}
                    </summary>
                    <p className="mt-2 max-w-[70ch] leading-relaxed whitespace-pre-wrap text-muted-foreground">{chunks?.find((x) => x.id === c.chunkId)?.content ?? 'This source was updated after the reply was drafted.'}</p>
                  </details>
                ))}
              </div>
            </section>
          )}
        </div>

        <aside className="min-w-0 space-y-6">
          <Card>
            <CardHeader><CardTitle role="heading" aria-level={2}>The gate</CardTitle></CardHeader>
            <CardContent>
              {gate ? <GateChecklist gate={gate} /> : <p className="text-muted-foreground">{t.intent === 'spam' ? 'Skipped. Spam never gets a reply.' : 'Not checked yet.'}</p>}
            </CardContent>
          </Card>

          {cls && (
            <section className="space-y-3 text-sm">
              <h2 className="text-lg font-semibold">How the AI read it</h2>
              <p className="text-muted-foreground">{cls.reasoning}</p>
              <dl className="grid grid-cols-[auto_1fr] gap-x-4 gap-y-1.5">
                <Fact label="Mood">{humanize(cls.sentiment)}</Fact>
                <Fact label="Urgency">{cls.urgency}</Fact>
                <Fact label="Language">{languageLabel(cls.language)}</Fact>
                {cls.orderRef && <Fact label="Order">{cls.orderRef}</Fact>}
              </dl>
              {cls.lead && <LeadFacts lead={cls.lead} />}
            </section>
          )}

          <section className="space-y-3 text-sm">
            <h2 className="text-lg font-semibold">Timeline</h2>
            <ol className="relative space-y-3 border-l border-input pl-4">
              {events?.map((e) => (
                <li key={e.id} className="relative before:absolute before:top-1.5 before:-left-[1.3rem] before:size-2 before:rounded-full before:bg-muted-foreground">
                  <p><span className="font-medium">{eventLabel(e.type)}</span> <span className="text-muted-foreground" title={e.actor}>by {actorLabel(e.actor)}</span></p>
                  <time dateTime={e.created_at} className="text-muted-foreground">{formatDhaka(e.created_at)}</time>
                </li>
              ))}
            </ol>
          </section>
        </aside>
      </div>
    </div>
  );
}

function Fact({ label, children }: { label: string; children: ReactNode }) {
  return (<><dt className="text-muted-foreground">{label}</dt><dd className="first-letter:uppercase">{children}</dd></>);
}
