import type { Metadata } from 'next';
import { PageHeader } from '@/components/page';
import { requirePageMember } from '@/server/auth/requireMember';
import { Simulator } from './simulator';

export const metadata: Metadata = { title: 'Simulator' };

export default async function SimulatorPage() {
  await requirePageMember('reviewer');
  return (
    <div className="space-y-8">
      <PageHeader title="Simulator">Write a pretend customer message and see exactly how it would be handled. Nothing is ever sent from here.</PageHeader>
      <Simulator />
    </div>
  );
}
