import type { Metadata } from 'next';
import { TicketView } from '@/components/ticket-view';
import { db } from '@/server/db/admin';
import { demoOrgId } from '@/server/demo';

export const metadata: Metadata = { title: 'Demo ticket' };

// Read-only, no review actions. Scoped to the demo org: TicketView filters every query by orgId.
export default async function DemoTicketPage({ params }: PageProps<'/demo/tickets/[id]'>) {
  const { id } = await params;
  return (
    <main className="mx-auto w-full max-w-6xl flex-1 px-4 py-6 sm:px-8 sm:py-10">
      <TicketView sb={db} orgId={await demoOrgId(db)} id={id} back={{ href: '/demo', label: 'Demo' }} />
    </main>
  );
}
