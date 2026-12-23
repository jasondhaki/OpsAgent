'use client';

import { SearchIcon } from 'lucide-react';
import Form from 'next/form';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { NativeSelect } from '@/components/ui/native-select';
import { Constants } from '@/lib/database.types';
import { intentLabel } from '@/lib/labels';

const E = Constants.public.Enums;

/** A GET form, so filters live in the URL. Picking an option applies it; search applies on Enter. */
export function QueueFilters({ status, intent, urgency, q }: { status: string; intent: string; urgency: string; q: string }) {
  const apply = (e: React.ChangeEvent<HTMLSelectElement>) => e.currentTarget.form?.requestSubmit();
  return (
    <Form action="/queue" className="grid grid-cols-2 gap-2 md:flex">
      <input type="hidden" name="status" value={status} />
      <div className="col-span-2 flex gap-2 md:w-80">
        <Input type="search" name="q" defaultValue={q} aria-label="Search by subject or email" placeholder="Search subject or email" />
        <Button type="submit" variant="outline" aria-label="Search"><SearchIcon aria-hidden /></Button>
      </div>
      <NativeSelect name="intent" aria-label="Kind of message" defaultValue={intent} onChange={apply} className="md:w-52">
        <option value="">Any kind</option>
        {E.ticket_intent.map((o) => <option key={o} value={o}>{intentLabel(o)}</option>)}
      </NativeSelect>
      <NativeSelect name="urgency" aria-label="Urgency" defaultValue={urgency} onChange={apply} className="md:w-40">
        <option value="">Any urgency</option>
        {E.urgency_level.map((o) => <option key={o} value={o}>{`${o[0].toUpperCase()}${o.slice(1)} urgency`}</option>)}
      </NativeSelect>
    </Form>
  );
}
