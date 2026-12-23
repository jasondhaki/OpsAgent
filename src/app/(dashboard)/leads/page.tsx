import type { Metadata } from 'next';
import Link from 'next/link';
import { cn } from 'cn';
import { LeadFacts } from '@/components/lead-facts';
import { EmptyState, PageHeader } from '@/components/page';
import { Classification } from '@/lib/contracts';
import { age } from '@/lib/format';
import { hasRole, requirePageMember } from '@/server/auth/requireMember';
import { userDb } from '@/server/db/user';
import { setLeadStatus } from './actions';

export const metadata: Metadata = { title: 'Leads' };

const STATUSES = ['new', 'contacted', 'won', 'lost'] as const;
const Lead = Classification.shape.lead.unwrap();

export default async function LeadsPage() {
  const m = await requirePageMember();
  const canEdit = hasRole(m.role, 'reviewer');
  const { data: leads, error } = await (await userDb())
    .from('tickets')
    .select('id, subject, lead, lead_status, status, created_at, customer:customers(email)')
    .eq('org_id', m.orgId)
    .eq('intent', 'custom_bulk_order')
    .order('created_at', { ascending: false })
    .limit(200);
  if (error) throw error;
  const groups = STATUSES.map((s) => ({ status: s, items: leads.filter((t) => (t.lead_status ?? 'new') === s) })).filter((g) => g.items.length);

  return (
    <div className="space-y-8">
      <PageHeader title="Leads">Custom and bulk inquiries. The AI never quotes a price or a date for these, so each one needs a personal reply.</PageHeader>
      {!leads.length && <EmptyState title="Nothing here yet">When a customer asks for a custom or bulk order, their quantity, deadline and customisation are listed here.</EmptyState>}
      {groups.map((g) => (
        <section key={g.status} className="space-y-3">
          <h2 className="text-xl font-semibold capitalize">{g.status} <span className="font-normal text-muted-foreground">({g.items.length})</span></h2>
          <ul className="divide-y rounded-lg border bg-card">
            {g.items.map((t) => {
              const lead = Lead.safeParse(t.lead).data;
              return (
                <li key={t.id} className="grid gap-4 p-4 md:grid-cols-[minmax(0,1fr)_minmax(0,1.2fr)_auto] md:gap-8">
                  <div className="min-w-0">
                    <Link href={`/tickets/${t.id}`} className="text-base font-semibold break-words underline-offset-4 hover:underline">{t.subject || '(no subject)'}</Link>
                    <p className="truncate text-sm text-muted-foreground">{t.customer?.email ?? 'Unknown sender'}</p>
                    <p className="text-sm text-muted-foreground">{age(t.created_at)} ago</p>
                  </div>
                  {lead ? <LeadFacts lead={lead} className="grid-cols-[7rem_1fr] content-start" /> : <p className="text-sm text-muted-foreground">No order details were found in the message.</p>}
                  {canEdit && (
                    <div className="flex self-start overflow-hidden rounded-lg border border-input" role="group" aria-label={`Status of ${t.subject || 'this lead'}`}>
                      {STATUSES.map((s) => (
                        <form key={s} action={setLeadStatus} className="flex-1 not-first:border-l not-first:border-input">
                          <input type="hidden" name="ticketId" value={t.id} />
                          <input type="hidden" name="status" value={s} />
                          <button
                            type="submit"
                            aria-pressed={s === g.status}
                            className={cn('h-11 w-full px-3 text-sm capitalize -outline-offset-2 hover:bg-muted focus-visible:outline-2 focus-visible:outline-ring md:h-8', s === g.status && 'bg-primary font-semibold text-primary-foreground hover:bg-primary')}
                          >
                            {s}
                          </button>
                        </form>
                      ))}
                    </div>
                  )}
                </li>
              );
            })}
          </ul>
        </section>
      ))}
    </div>
  );
}
