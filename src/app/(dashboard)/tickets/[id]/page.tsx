import type { Metadata } from 'next';
import { TicketView } from '@/components/ticket-view';
import { hasRole, requirePageMember } from '@/server/auth/requireMember';
import { userDb } from '@/server/db/user';
import { ReviewPanel } from './review-panel';

export const metadata: Metadata = { title: 'Ticket' };

export default async function TicketPage({ params }: PageProps<'/tickets/[id]'>) {
  const m = await requirePageMember();
  const { id } = await params;
  const sb = await userDb();
  // Same order as the queue, so "next" is the top of what's left.
  const { data: next } = await sb.from('tickets').select('id').eq('org_id', m.orgId).eq('status', 'needs_review').neq('id', id).order('last_message_at', { ascending: false }).limit(1).maybeSingle();
  return (
    <TicketView
      sb={sb}
      orgId={m.orgId}
      id={id}
      back={{ href: '/queue', label: 'Queue' }}
      review={(p) => <ReviewPanel {...p} nextId={next?.id ?? null} canReview={hasRole(m.role, 'reviewer')} isOwner={hasRole(m.role, 'owner')} />}
    />
  );
}
