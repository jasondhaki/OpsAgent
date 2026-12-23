'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useActionState, useEffect, useState } from 'react';
import { toast } from 'sonner';
import { Button, buttonVariants } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { NativeSelect } from '@/components/ui/native-select';
import { Textarea } from '@/components/ui/textarea';
import { submitKeepingValues } from '@/lib/form';
import { findPlaceholders } from '@/lib/placeholders';
import { docLanguage } from './doc-language';
import { reembedAction, saveDocAction, type KbState } from './actions';

function useToast(state: KbState, onOk?: (s: Extract<KbState, { ok: true }>) => void) {
  useEffect(() => {
    if (!state) return;
    if (state.ok) {
      toast.success(state.message);
      onOk?.(state);
    } else toast.error(state.error);
    // eslint-disable-next-line react-hooks/exhaustive-deps -- fire once per result
  }, [state]);
}

type Doc = { id: string; title: string; kind: string; language: string; content: string; is_active: boolean } | null;

export function DocEditor({ doc }: { doc: Doc }) {
  const router = useRouter();
  const [state, save, pending] = useActionState(saveDocAction, null);
  const [content, setContent] = useState(doc?.content ?? '');
  useToast(state, (s) => !doc && s.id && router.replace(`/kb?doc=${s.id}`));
  const left = findPlaceholders(content);

  return (
    <form onSubmit={submitKeepingValues(save)} className="space-y-5 rounded-lg border bg-card p-5">
      <h2 className="text-xl font-semibold">{doc ? 'Edit document' : 'New document'}</h2>
      {doc && <input type="hidden" name="id" value={doc.id} />}
      <div className="grid gap-4 sm:grid-cols-3">
        <div className="space-y-2 sm:col-span-3">
          <Label htmlFor="title">Title</Label>
          <Input id="title" name="title" defaultValue={doc?.title} required maxLength={200} />
        </div>
        <Picker name="kind" label="Kind" value={doc?.kind ?? 'faq'} options={['faq', 'policy', 'product', 'care', 'approved_answer']} />
        <Picker name="language" label="Language" value={doc?.language ?? 'en'} options={['en', 'bn', 'mixed']} format={docLanguage} />
        <label className="flex min-h-11 items-center gap-3 self-end text-sm md:min-h-9">
          <input type="checkbox" name="active" defaultChecked={doc?.is_active ?? false} className="switch" />
          Active: use in replies
        </label>
      </div>
      <div className="space-y-2">
        <Label htmlFor="content">Content (markdown)</Label>
        <Textarea id="content" name="content" value={content} onChange={(e) => setContent(e.target.value)} className="min-h-80 md:text-base" required />
      </div>
      <p className={left.length ? 'rounded-lg bg-held-soft p-3 text-sm text-held' : 'text-sm text-muted-foreground'} aria-live="polite">
        {left.length ? `Fill in ${left.length} ${left.length === 1 ? 'blank' : 'blanks'} before you make this active: ${left.slice(0, 6).join(', ')}${left.length > 6 ? ', …' : ''}` : 'No blanks left to fill in.'}
      </p>
      <div className="flex gap-2">
        <Button type="submit" disabled={pending}>{pending ? 'Saving…' : 'Save'}</Button>
        <Link href="/kb" className={buttonVariants({ variant: 'ghost' })}>Close</Link>
      </div>
    </form>
  );
}

export function ReembedButton({ id }: { id: string }) {
  const [state, run, pending] = useActionState(reembedAction, null);
  useToast(state);
  return (
    <form action={run}>
      <input type="hidden" name="id" value={id} />
      <Button type="submit" variant="outline" size="xs" disabled={pending}>{pending ? 'Indexing…' : 'Index again'}</Button>
    </form>
  );
}

const plain = (o: string) => o === 'faq' ? 'FAQ' : o.charAt(0).toUpperCase() + o.slice(1).replaceAll('_', ' ');

function Picker({ name, label, value, options, format = plain }: { name: string; label: string; value: string; options: string[]; format?: (o: string) => string }) {
  return (
    <div className="space-y-2">
      <Label htmlFor={name}>{label}</Label>
      <NativeSelect id={name} name={name} defaultValue={value}>
        {options.map((o) => <option key={o} value={o}>{format(o)}</option>)}
      </NativeSelect>
    </div>
  );
}
