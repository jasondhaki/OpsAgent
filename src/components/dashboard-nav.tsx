'use client';

import { BookOpenTextIcon, ChartColumnIcon, FlaskConicalIcon, HandshakeIcon, InboxIcon, SettingsIcon } from 'lucide-react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import type { CSSProperties } from 'react';
import { cn } from 'cn';

const NAV = [
  { href: '/queue', label: 'Queue', short: 'Queue', icon: InboxIcon, also: '/tickets' },
  { href: '/leads', label: 'Leads', short: 'Leads', icon: HandshakeIcon },
  { href: '/insights', label: 'Insights', short: 'Insights', icon: ChartColumnIcon },
  { href: '/kb', label: 'Knowledge base', short: 'Facts', icon: BookOpenTextIcon },
  { href: '/simulator', label: 'Simulator', short: 'Test', icon: FlaskConicalIcon, reviewerOnly: true },
  { href: '/settings', label: 'Settings', short: 'Settings', icon: SettingsIcon },
];

/** One nav: a thumb-reach tab bar on phones, a sidebar list from lg up. */
export function DashboardNav({ canReview }: { canReview: boolean }) {
  const path = usePathname();
  const items = NAV.filter((n) => canReview || !n.reviewerOnly);
  const isActive = (n: (typeof NAV)[number]) => path.startsWith(n.href) || (!!n.also && path.startsWith(n.also));
  const at = items.findIndex(isActive);
  return (
    <nav
      aria-label="Main"
      style={{ '--n': items.length, '--at': at } as CSSProperties}
      className="fixed inset-x-0 bottom-0 z-20 flex h-(--tabbar) border-t bg-card pb-[env(safe-area-inset-bottom)] lg:relative lg:h-auto lg:flex-col lg:gap-1 lg:border-0 lg:bg-transparent lg:pb-0"
    >
      {/* One marker that slides to the current page: a bar over the phone tabs, a panel behind the sidebar item. */}
      {at >= 0 && (
        <span
          aria-hidden
          className="absolute top-0 left-0 h-0.5 w-[calc(100%/var(--n))] translate-x-[calc(var(--at)*100%)] bg-primary transition-transform duration-300 ease-out lg:h-11 lg:w-full lg:translate-x-0 lg:translate-y-[calc(var(--at)*3rem)] lg:rounded-lg lg:bg-white/15"
        />
      )}
      {items.map((n) => {
        const { href, label, short, icon: Icon } = n;
        const active = isActive(n);
        return (
          <Link
            key={href}
            href={href}
            aria-current={active ? 'page' : undefined}
            className={cn(
              'flex min-w-0 flex-1 flex-col items-center justify-center gap-0.5 text-xs text-muted-foreground transition-colors',
              'relative lg:h-11 lg:flex-none lg:flex-row lg:justify-start lg:gap-3 lg:rounded-lg lg:px-3 lg:text-base lg:text-dye-muted lg:hover:text-white',
              active && 'font-semibold text-primary lg:text-white',
            )}
          >
            <Icon aria-hidden className="size-5" />
            <span className="lg:hidden">{short}</span>
            <span className="hidden lg:inline">{label}</span>
          </Link>
        );
      })}
    </nav>
  );
}
