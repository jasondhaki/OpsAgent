import type { ReactNode } from 'react';

export function PageHeader({ title, children, action }: { title: string; children?: ReactNode; action?: ReactNode }) {
  return (
    <header className="flex flex-wrap items-start justify-between gap-x-6 gap-y-3">
      <div className="space-y-1">
        <h1 className="text-3xl leading-tight font-semibold">{title}</h1>
        {children && <p className="max-w-[65ch] text-muted-foreground">{children}</p>}
      </div>
      {action}
    </header>
  );
}

export function EmptyState({ title, children }: { title: string; children?: ReactNode }) {
  return (
    <div className="rounded-lg border border-dashed border-input px-6 py-12 text-center">
      <p className="text-lg font-semibold">{title}</p>
      {children && <div className="mx-auto mt-1 max-w-[50ch] text-muted-foreground">{children}</div>}
    </div>
  );
}

/** Standalone message page (login, no access, not found): one narrow column on the dye. */
export function PlainPage({ title, children }: { title: string; children: ReactNode }) {
  return (
    <main className="flex flex-1 items-center justify-center bg-dye p-5">
      <div className="w-full max-w-sm space-y-5 rounded-xl bg-card p-7">
        <h1 className="text-3xl leading-tight font-semibold">{title}</h1>
        {children}
      </div>
    </main>
  );
}
