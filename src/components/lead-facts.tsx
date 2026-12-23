import type { Classification } from '@/lib/contracts';
import { humanize } from '@/lib/format';

const ASK: Record<string, string> = { Quantity: 'how many', 'Needed by': 'when they need it', Customisation: 'any logo or changes' };

type Lead = NonNullable<Classification['lead']>;

/** What a bulk or custom inquiry asked for, and what is still worth asking. */
export function LeadFacts({ lead, className = 'grid-cols-[auto_1fr]' }: { lead: Lead; className?: string }) {
  const rows: [string, string | null][] = [
    ['Quantity', lead.quantity?.toLocaleString('en-US') ?? null],
    ['Needed by', lead.deadline],
    ['Customisation', lead.customization],
    ['For', lead.organizationType === 'unknown' ? null : lead.organizationType === 'ngo' ? 'NGO' : humanize(lead.organizationType)],
    ['Budget', lead.budgetMentioned ? 'Mentioned in the message' : null],
  ];
  const given = rows.filter((r): r is [string, string] => r[1] !== null);
  const missing = rows.slice(0, 3).filter((r) => r[1] === null).map((r) => ASK[r[0]]);
  return (
    <dl className={`grid gap-x-4 gap-y-1.5 text-sm ${className}`}>
      {given.map(([label, value]) => (
        <div key={label} className="contents">
          <dt className="text-muted-foreground">{label}</dt>
          <dd className="break-words first-letter:uppercase">{value}</dd>
        </div>
      ))}
      {missing.length > 0 && (
        <div className="contents">
          <dt className="text-held">Still to ask</dt>
          <dd className="text-held first-letter:uppercase">{missing.join(', ')}</dd>
        </div>
      )}
    </dl>
  );
}
