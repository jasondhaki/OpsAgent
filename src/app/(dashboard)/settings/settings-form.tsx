'use client';

import { useActionState, useEffect, useState, type ReactNode } from 'react';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { NativeSelect } from '@/components/ui/native-select';
import { Textarea } from '@/components/ui/textarea';
import type { OrgSettings } from '@/lib/contracts';
import { submitKeepingValues } from '@/lib/form';
import { intentLabel } from '@/lib/labels';
import { saveSettingsAction } from './actions';

export type IntentStats = { intent: string; approved: number; unedited: number };

export function SettingsForm({ settings, stats, canEdit }: { settings: OrgSettings; stats: IntentStats[]; canEdit: boolean }) {
  const [state, save, pending] = useActionState(saveSettingsAction, null);
  const [autosend, setAutosend] = useState(settings.autosendEnabled);
  useEffect(() => {
    if (!state) return;
    if (state.ok) toast.success(state.message);
    else toast.error(state.error);
  }, [state]);

  return (
    <form onSubmit={submitKeepingValues(save)}>
      <fieldset disabled={!canEdit || pending} className="min-w-0 divide-y border-t">
        <Section title="Auto-send" about="Off by default. While it's off, the gate still records what it would have sent, so you can judge it first.">
          <label className="flex min-h-11 items-center gap-3 text-base font-medium">
            <input type="checkbox" name="autosendEnabled" checked={autosend} onChange={(e) => setAutosend(e.target.checked)} className="switch" />
            <span>Master switch: send replies that pass every check, without review</span>
          </label>
          {autosend && !settings.autosendEnabled && (
            <label className="flex items-start gap-3 rounded-lg bg-destructive/10 p-4">
              <input type="checkbox" name="confirmAutosend" className="mt-0.5 size-5 shrink-0 accent-destructive" />
              <span>I have looked at the approval rates below. Replies that pass every gate check will go to customers without anyone reading them first.</span>
            </label>
          )}
          <div>
            <p className="text-muted-foreground">Allow it only for these kinds of message:</p>
            <ul className="mt-2 divide-y rounded-lg border bg-card">
              {stats.map((s) => (
                <li key={s.intent}>
                  <label className="flex min-h-14 cursor-pointer items-center gap-3 px-4 py-2">
                    <input type="checkbox" name={`intent_${s.intent}`} defaultChecked={settings.autosendIntents.includes(s.intent as never)} className="switch" />
                    <span className="flex-1">{intentLabel(s.intent)}</span>
                    <span className="text-right text-sm text-muted-foreground tabular-nums">
                      {s.approved ? `${Math.round((100 * s.unedited) / s.approved)}% approved without edits (${s.unedited} of ${s.approved})` : 'No approvals yet'}
                    </span>
                  </label>
                </li>
              ))}
            </ul>
            <p className="mt-2 text-sm text-muted-foreground">Complaints, payment problems and custom orders always go to a person.</p>
          </div>
        </Section>

        <Section title="Replies" about="How drafts are written and signed.">
          <div className="space-y-2">
            <Label htmlFor="replyLanguage">Reply language</Label>
            <NativeSelect id="replyLanguage" name="replyLanguage" defaultValue={settings.replyLanguage}>
              <option value="mirror">Same as the customer</option>
              <option value="bn">Always Bangla</option>
              <option value="en">Always English</option>
            </NativeSelect>
          </div>
          <div className="space-y-2">
            <Label htmlFor="signature">Signature</Label>
            <Textarea id="signature" name="signature" defaultValue={settings.signature} maxLength={300} />
          </div>
        </Section>

        <Section title="Gate limits" about="How strict the gate is before a reply counts as safe.">
          <Field label="Minimum knowledge base match (0 to 1)" name="minSimilarity" type="number" step="0.01" min="0" max="1" defaultValue={settings.minSimilarity} hint="Higher is stricter. This was set from test results, so change it with care." />
          <Field label="Automatic replies per conversation per day" name="maxAutoRepliesPerThreadPerDay" type="number" min="0" defaultValue={settings.maxAutoRepliesPerThreadPerDay} />
        </Section>

        <Section title="Links" about="A draft may only contain links from this list.">
          <Field label="Shop website" name="storefrontUrl" type="url" placeholder="https://" defaultValue={settings.storefrontUrl ?? ''} />
          <Field label="Booking page (optional)" name="bookingUrl" type="url" placeholder="https://" defaultValue={settings.bookingUrl ?? ''} />
          <div className="space-y-2">
            <Label htmlFor="allowedUrls">Other allowed links, one per line</Label>
            <Textarea id="allowedUrls" name="allowedUrls" defaultValue={settings.allowedUrls.join('\n')} />
          </div>
        </Section>

        <Section title="Notifications" about="Approve or reject from Telegram when a reply is waiting.">
          <div className="space-y-2">
            <Label htmlFor="telegramChatIds">Telegram chat IDs, one per line</Label>
            <Textarea id="telegramChatIds" name="telegramChatIds" defaultValue={settings.telegramChatIds.join('\n')} />
            <p className="text-sm text-muted-foreground">Send /start to the bot and it replies with your chat ID.</p>
          </div>
          <Field label="Remind reviewers after (minutes)" name="reminderAfterMinutes" type="number" min="1" defaultValue={settings.reminderAfterMinutes} />
        </Section>
      </fieldset>
      <div className="sticky bottom-(--tabbar) z-10 -mx-4 border-t bg-background px-4 py-3 lg:mx-0 lg:px-0">
        {canEdit ? <Button type="submit" size="lg" className="w-full sm:w-auto" disabled={pending}>{pending ? 'Saving…' : 'Save settings'}</Button> : <p className="text-muted-foreground">Only the owner can change settings.</p>}
      </div>
    </form>
  );
}

function Section({ title, about, children }: { title: string; about: string; children: ReactNode }) {
  return (
    <section className="grid gap-x-10 gap-y-5 py-8 lg:grid-cols-[16rem_minmax(0,36rem)]">
      <div>
        <h2 className="text-xl font-semibold">{title}</h2>
        <p className="mt-1 text-muted-foreground">{about}</p>
      </div>
      <div className="space-y-5">{children}</div>
    </section>
  );
}

function Field({ label, hint, ...props }: { label: string; hint?: string } & React.ComponentProps<typeof Input> & { name: string }) {
  return (
    <div className="space-y-2">
      <Label htmlFor={props.name}>{label}</Label>
      <Input id={props.name} {...props} aria-describedby={hint && `${props.name}-hint`} />
      {hint && <p id={`${props.name}-hint`} className="text-sm text-muted-foreground">{hint}</p>}
    </div>
  );
}
