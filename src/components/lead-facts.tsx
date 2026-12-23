import type { Classification } from '@/lib/contracts';
import { humanize } from '@/lib/format';

type Lead = NonNullable<Classification['lead']>;

/** What a bulk or custom inquiry asked for. Blank answers say so, because those are what to ask next. */
export function LeadFacts({ lead, className = 'grid-cols-[auto_1fr]' }: { lead: Lead; className?: string }) {
  const rows: [string, string | null][] = [
    ['Quantity', lead.quantity?.toLocaleString('en-US') ?? null],
    ['Needed by', lead.deadline],
    ['Customisation', lead.customization],
    ['For', lead.organizationType === 'unknown' ? null : lead.organizationType === 'ngo' ? 'NGO' : humanize(lead.organizationType)],
    ['Budget', lead.budgetMentioned ? 'Mentioned in the message' : null],
  ];
  return (
    <dl className={`grid gap-x-4 gap-y-1.5 text-sm ${className}`}>
      {rows.map(([label, value]) => (
        <div key={label} className="contents">
          <dt className="text-muted-foreground">{label}</dt>
          <dd className={value ? 'break-words first-letter:uppercase' : 'text-muted-foreground'}>{value ?? 'Not given'}</dd>
        </div>
      ))}
    </dl>
  );
}
