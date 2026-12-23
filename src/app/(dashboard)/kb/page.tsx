import type { Metadata } from 'next';
import Link from 'next/link';
import { z } from 'zod';
import { EmptyState, PageHeader } from '@/components/page';
import { Badge } from '@/components/ui/badge';
import { Button, buttonVariants } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { findPlaceholders } from '@/lib/placeholders';
import { geminiEmbedder } from '@/server/ai/embed';
import { hasRole, requirePageMember } from '@/server/auth/requireMember';
import { db } from '@/server/db/admin';
import { userDb } from '@/server/db/user';
import { searchKb, type RetrievedChunk } from '@/server/pipeline/retrieve';
import { docLanguage } from './doc-language';
import { DocEditor, ReembedButton } from './kb-forms';

export const metadata: Metadata = { title: 'Knowledge base' };

export default async function KbPage({ searchParams }: PageProps<'/kb'>) {
  const m = await requirePageMember();
  const isOwner = hasRole(m.role, 'owner');
  const sp = await searchParams;
  const q = typeof sp.q === 'string' ? sp.q.trim().slice(0, 500) : '';
  const docParam = typeof sp.doc === 'string' ? sp.doc : null;
  const sb = await userDb();

  const { data: docs, error } = await sb
    .from('kb_documents')
    .select('id, title, kind, language, content, is_active, version, updated_at, chunks:kb_chunks(count)')
    .eq('org_id', m.orgId)
    .order('title');
  if (error) throw error;
  const editing = docParam && z.uuid().safeParse(docParam).success ? (docs.find((d) => d.id === docParam) ?? null) : null;

  // "Test retrieval": the same search the pipeline runs (embeds the query; uses quota).
  let hits: RetrievedChunk[] = [];
  let searchError: string | null = null;
  if (q) {
    try {
      hits = await searchKb(db, geminiEmbedder(db), m.orgId, q, 5);
    } catch (e) {
      searchError = e instanceof Error ? e.message : 'search failed';
    }
  }

  const showEditor = isOwner && (docParam === 'new' || !!editing);

  return (
    <div className="space-y-8">
      <PageHeader title="Knowledge base" action={isOwner && !showEditor && <Link href="/kb?doc=new" className={buttonVariants()}>New document</Link>}>
        The only facts the AI may use in a reply. If something isn&apos;t written here, it says the owner will confirm.
      </PageHeader>

      {showEditor && <DocEditor key={editing?.id ?? 'new'} doc={editing} />}

      {!docs.length ? (
        <EmptyState title="No documents yet">{isOwner ? 'Start with delivery charges and payment: customers ask about those most.' : 'The owner can add documents here.'}</EmptyState>
      ) : (
        <ul className="divide-y rounded-lg border bg-card">
          {docs.map((d) => {
            const left = findPlaceholders(d.content).length;
            const chunks = d.chunks[0]?.count ?? 0;
            return (
              <li key={d.id} className="flex flex-wrap items-center gap-x-4 gap-y-2 p-4">
                <div className="min-w-0 flex-1 basis-60">
                  {isOwner
                    ? <Link href={`/kb?doc=${d.id}`} className="text-base font-semibold break-words underline-offset-4 hover:underline">{d.title}</Link>
                    : <span className="text-base font-semibold break-words">{d.title}</span>}
                  <p className="text-sm text-muted-foreground"><span className={d.kind === 'faq' ? 'uppercase' : 'inline-block first-letter:uppercase'}>{d.kind.replaceAll('_', ' ')}</span>, {docLanguage(d.language)}, version {d.version}</p>
                </div>
                {left > 0 && <Badge variant="held">{left} {left === 1 ? 'blank' : 'blanks'} to fill in</Badge>}
                {!d.is_active ? <Badge variant="outline">Not used</Badge> : chunks > 0 ? <Badge variant="pass">In use</Badge> : <Badge variant="held">Waiting to be indexed</Badge>}
                {isOwner && d.is_active && <ReembedButton id={d.id} />}
              </li>
            );
          })}
        </ul>
      )}

      <section className="space-y-4 rounded-lg border bg-card p-5">
        <div>
          <h2 className="text-xl font-semibold">Test a question</h2>
          <p className="text-muted-foreground">See which facts the AI would find for a customer&apos;s question.</p>
        </div>
        <form className="flex gap-2">
          <Input name="q" defaultValue={q} placeholder="ঢাকার বাইরে ডেলিভারি চার্জ কত?" aria-label="Test question" />
          <Button type="submit" variant="outline">Search</Button>
        </form>
        {searchError && <p role="alert" className="rounded-lg bg-destructive/10 p-3 text-destructive">The search didn&apos;t run: {searchError}</p>}
        {q && !searchError && !hits.length && <p className="text-muted-foreground">Nothing found. Check that at least one document is in use.</p>}
        {hits.length > 0 && (
          <ol className="divide-y">
            {hits.map((h) => (
              <li key={h.chunkId} className="grid grid-cols-[3.5rem_1fr] gap-3 py-3">
                <span className="text-xl font-semibold tabular-nums">{Math.round(h.similarity * 100)}%</span>
                <div className="min-w-0">
                  <p className="font-semibold">{h.title}</p>
                  <p className="line-clamp-3 max-w-[70ch] text-sm leading-relaxed break-words whitespace-pre-wrap text-muted-foreground">{h.content}</p>
                </div>
              </li>
            ))}
          </ol>
        )}
      </section>
    </div>
  );
}
