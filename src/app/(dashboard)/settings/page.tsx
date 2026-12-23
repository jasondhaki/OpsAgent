import type { Metadata } from 'next';
import { z } from 'zod';
import { PageHeader } from '@/components/page';
import { cn } from 'cn';
import { AUTOSEND_INTENTS, OrgSettings } from '@/lib/contracts';
import { age, formatDhaka, minutesSince } from '@/lib/format';
import { hasRole, requirePageMember } from '@/server/auth/requireMember';
import { userDb } from '@/server/db/user';
import { SettingsForm, type IntentStats } from './settings-form';

const ApprovedData = z.object({ edited: z.boolean().optional() });

export const metadata: Metadata = { title: 'Settings' };

export default async function SettingsPage() {
  const m = await requirePageMember();
  const sb = await userDb();
  const [{ data: org, error }, { data: approvals }, { data: hb }] = await Promise.all([
    sb.from('orgs').select('settings').eq('id', m.orgId).single(),
    // ponytail: scans every approval; move to a SQL view when approvals reach the thousands.
    sb.from('ticket_events').select('data, ticket:tickets(intent)').eq('org_id', m.orgId).eq('type', 'approved'),
    sb.from('bridge_heartbeats').select('last_seen_at, source').eq('org_id', m.orgId).maybeSingle(),
  ]);
  // The bridge ticks every 5 min and the backup cron every 15: 20 min of silence means something is wrong.
  const stale = !hb || minutesSince(hb.last_seen_at) > 20;
  if (error) throw error;

  const stats: IntentStats[] = AUTOSEND_INTENTS.map((intent) => {
    const rows = (approvals ?? []).filter((a) => a.ticket?.intent === intent);
    return { intent, approved: rows.length, unedited: rows.filter((a) => !ApprovedData.safeParse(a.data).data?.edited).length };
  });

  return (
    <div className="space-y-8">
      <PageHeader title="Settings" />
      <div role="status" className={cn('rounded-lg p-4', stale ? 'bg-destructive/10 text-destructive' : 'bg-pass-soft text-pass')}>
        <p className="text-base font-semibold">{!hb ? 'Gmail is not connected yet' : stale ? 'Gmail has stopped checking in' : 'Gmail is connected'}</p>
        <p>
          {hb
            ? `Last seen ${age(hb.last_seen_at)} ago (${formatDhaka(hb.last_seen_at)}, ${hb.source === 'cron' ? 'by the backup timer' : 'by the Gmail script'}).`
            : 'No email is read or sent until the Gmail script is set up. The steps are in bridge/apps-script/SETUP.md.'}
          {hb && stale && ' No email is being read or sent. Check the time trigger in Apps Script.'}
        </p>
      </div>
      <SettingsForm settings={OrgSettings.parse(org.settings)} stats={stats} canEdit={hasRole(m.role, 'owner')} />
    </div>
  );
}
