import { LogOutIcon } from 'lucide-react';
import Link from 'next/link';
import { DashboardNav } from '@/components/dashboard-nav';
import { PlainPage } from '@/components/page';
import { Button } from '@/components/ui/button';
import { currentMembership, hasRole } from '@/server/auth/requireMember';
import { signOut } from './actions';

export default async function DashboardLayout({ children }: LayoutProps<'/'>) {
  const m = await currentMembership();
  if (!m) {
    // Signed in but not on the org_members allowlist: show nothing from any org.
    return (
      <PlainPage title="No access">
        <p className="text-muted-foreground">This account isn&apos;t a member of any organisation. Ask the owner to add you, or sign in with a different account.</p>
        <form action={signOut}>
          <Button type="submit" variant="outline" className="w-full">Sign out</Button>
        </form>
      </PlainPage>
    );
  }
  return (
    <div className="flex flex-1 flex-col [--tabbar:calc(4rem+env(safe-area-inset-bottom))] lg:grid lg:grid-cols-[15rem_1fr] lg:[--tabbar:0px]">
      <a href="#content" className="sr-only z-30 rounded-lg bg-card p-3 focus:not-sr-only focus:fixed focus:top-2 focus:left-2">Skip to content</a>
      <div className="flex items-center gap-4 bg-dye px-4 py-2.5 text-dye-foreground lg:sticky lg:top-0 lg:h-dvh lg:flex-col lg:items-stretch lg:gap-8 lg:px-3 lg:py-6">
        <Link href="/queue" className="min-w-0 lg:px-3">
          <span className="block text-xl leading-tight font-bold font-stretch-80%">OpsAgent</span>
          <span className="block truncate text-sm text-dye-muted">{m.orgName}{m.isDemo && ' (demo)'}</span>
        </Link>
        <DashboardNav canReview={hasRole(m.role, 'reviewer')} />
        <form action={signOut} className="ml-auto lg:mt-auto lg:ml-0">
          {m.email && <p className="hidden truncate px-3 pb-1 text-sm text-dye-muted lg:block" title={m.email}>{m.email}</p>}
          <Button type="submit" variant="ghost" className="gap-3 px-3 text-dye-muted hover:bg-white/10 hover:text-white dark:hover:bg-white/10 lg:w-full lg:justify-start">
            <LogOutIcon aria-hidden /> Sign out
          </Button>
        </form>
      </div>
      <main id="content" className="mx-auto w-full max-w-6xl min-w-0 flex-1 px-4 pt-6 pb-[calc(var(--tabbar)+2rem)] lg:px-8 lg:pt-10">{children}</main>
    </div>
  );
}
