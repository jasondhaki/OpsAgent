'use client';

import { Button } from '@/components/ui/button';

export default function DashboardError({ error, retry }: { error: Error & { digest?: string }; retry: () => void }) {
  return (
    <div role="alert" className="flex flex-col items-start gap-4 py-10">
      <h1 className="text-3xl font-semibold">This page didn&apos;t load</h1>
      <p className="max-w-[60ch] text-muted-foreground">
        {error.message === 'forbidden' ? "Your account doesn't have permission to do that. Ask the owner to change your role." : 'The error was logged and nothing was sent to a customer. Try loading the page again.'}
      </p>
      {error.digest && <p className="text-sm text-muted-foreground">Error reference: {error.digest}</p>}
      <Button onClick={retry}>Try again</Button>
    </div>
  );
}
