'use client';

import { PencilIcon } from 'lucide-react';
import Link from 'next/link';
import { useActionState, useEffect, useState } from 'react';
import { toast } from 'sonner';
import { Button, buttonVariants } from '@/components/ui/button';
import { Label } from '@/components/ui/label';
import { Sheet, SheetContent, SheetDescription, SheetFooter, SheetHeader, SheetTitle, SheetTrigger } from '@/components/ui/sheet';
import { Textarea } from '@/components/ui/textarea';
import { approveAction, regenerateAction, rejectAction, saveAnswerAction, type ActionState } from './actions';

function useToastAction(action: (s: ActionState, f: FormData) => Promise<ActionState>, onOk?: () => void) {
  const [state, run, pending] = useActionState(action, null);
  useEffect(() => {
    if (!state) return;
    if (state.ok) {
      toast.success(state.message);
      onOk?.();
    } else toast.error(state.error);
    // eslint-disable-next-line react-hooks/exhaustive-deps -- fire once per result
  }, [state]);
  return [run, pending] as const;
}

export function ReviewPanel(p: { ticketId: string; draftId: string | null; draftBody: string; status: string; question: string; nextId: string | null; canReview: boolean; isOwner: boolean }) {
  const [open, setOpen] = useState(false);
  const [body, setBody] = useState(p.draftBody);
  const [approve, approving] = useToastAction(approveAction, () => setOpen(false));
  const [reject, rejecting] = useToastAction(rejectAction);
  const [regenerate, regenerating] = useToastAction(regenerateAction);
  const [saveAnswer, saving] = useToastAction(saveAnswerAction);

  const reviewable = p.canReview && (p.status === 'needs_review' || p.status === 'error');
  const finished = ['approved', 'sent', 'rejected', 'closed'].includes(p.status);
  const canSave = p.isOwner && (p.status === 'approved' || p.status === 'sent');
  if (!reviewable && !finished) return null;

  return (
    <div className="space-y-5">
      {reviewable && p.status === 'needs_review' && p.draftId && (
        // On phones and tablets this sits above the tab bar, so approving never needs a scroll.
        <div className="fixed inset-x-0 bottom-(--tabbar) z-10 mb-0! flex gap-2 border-t bg-card p-3 lg:static lg:mb-5! lg:border-0 lg:p-0">
          <form action={approve} className="flex-1 lg:flex-none">
            <input type="hidden" name="ticketId" value={p.ticketId} />
            <input type="hidden" name="draftId" value={p.draftId} />
            <Button type="submit" size="lg" className="w-full" disabled={approving || regenerating}>{approving ? 'Approving…' : 'Approve as is'}</Button>
          </form>
          <Sheet
            open={open}
            onOpenChange={(o) => {
              if (o) setBody(p.draftBody); // start from the latest draft each time the drawer opens
              setOpen(o);
            }}
          >
            <SheetTrigger render={<Button variant="outline" size="lg" className="flex-1 lg:flex-none" disabled={regenerating}><PencilIcon aria-hidden /> Edit & approve</Button>} />
            <SheetContent side="right" className="data-[side=right]:w-full data-[side=right]:sm:max-w-xl">
              <form action={approve} className="flex h-full min-h-0 flex-col">
                <SheetHeader>
                  <SheetTitle>Edit reply</SheetTitle>
                  <SheetDescription>Your version is sent instead of the AI draft.</SheetDescription>
                </SheetHeader>
                <div className="flex min-h-0 flex-1 flex-col gap-3 overflow-y-auto px-4">
                  {p.question && (
                    <blockquote className="max-h-32 shrink-0 overflow-y-auto rounded-lg bg-muted p-3 whitespace-pre-wrap text-muted-foreground">{p.question}</blockquote>
                  )}
                  <input type="hidden" name="ticketId" value={p.ticketId} />
                  <input type="hidden" name="draftId" value={p.draftId} />
                  <Label htmlFor="body" className="sr-only">Reply</Label>
                  <Textarea id="body" name="body" value={body} onChange={(e) => setBody(e.target.value)} className="min-h-56 flex-1 resize-none md:text-base" maxLength={4000} />
                </div>
                <SheetFooter>
                  <Button type="submit" size="lg" disabled={approving || !body.trim()}>{approving ? 'Approving…' : 'Approve edited reply'}</Button>
                </SheetFooter>
              </form>
            </SheetContent>
          </Sheet>
        </div>
      )}

      {reviewable && (
        <div className="grid gap-6 border-t pt-5 sm:grid-cols-2">
          <form action={regenerate} className="flex flex-col items-start gap-2">
            <input type="hidden" name="ticketId" value={p.ticketId} />
            <Label htmlFor="instruction">Ask for a new draft</Label>
            <Textarea id="instruction" name="instruction" maxLength={500} placeholder="Optional instruction, e.g. ask which colour they want" />
            <Button type="submit" variant="outline" size="sm" disabled={regenerating || approving}>{regenerating ? 'Writing a new draft…' : 'Regenerate'}</Button>
          </form>
          <form action={reject} className="flex flex-col items-start gap-2">
            <input type="hidden" name="ticketId" value={p.ticketId} />
            <Label htmlFor="reason">Reject without replying</Label>
            <Textarea id="reason" name="reason" required maxLength={500} placeholder="Reason, e.g. handled by phone" />
            <Button type="submit" variant="destructive" size="sm" disabled={rejecting}>{rejecting ? 'Rejecting…' : 'Reject'}</Button>
          </form>
        </div>
      )}

      {finished && (
        <div className="flex flex-wrap gap-2 border-t pt-5">
          <Link href={p.nextId ? `/tickets/${p.nextId}` : '/queue'} className={buttonVariants()}>{p.nextId ? 'Review the next ticket' : 'Back to the queue'}</Link>
          {canSave && (
            <form action={saveAnswer}>
              <input type="hidden" name="ticketId" value={p.ticketId} />
              <Button type="submit" variant="outline" disabled={saving}>{saving ? 'Saving…' : 'Add this answer to the knowledge base'}</Button>
            </form>
          )}
        </div>
      )}
    </div>
  );
}
