'use client';

import { BookOpenTextIcon, ChartColumnIcon, FlaskConicalIcon, HandshakeIcon, InboxIcon, SettingsIcon } from 'lucide-react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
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
  return (
    <nav
      aria-label="Main"
      className="fixed inset-x-0 bottom-0 z-20 flex h-(--tabbar) border-t bg-card pb-[env(safe-area-inset-bottom)] lg:static lg:h-auto lg:flex-col lg:gap-1 lg:border-0 lg:bg-transparent lg:pb-0"
    >
      {NAV.filter((n) => canReview || !n.reviewerOnly).map(({ href, label, short, icon: Icon, also }) => {
        const active = path.startsWith(href) || (!!also && path.startsWith(also));
        return (
          <Link
            key={href}
            href={href}
            aria-label={label}
            aria-current={active ? 'page' : undefined}
            className={cn(
              'flex min-w-0 flex-1 flex-col items-center justify-center gap-0.5 text-xs text-muted-foreground',
              'lg:flex-none lg:flex-row lg:justify-start lg:gap-3 lg:rounded-lg lg:px-3 lg:py-2 lg:text-base lg:text-dye-muted lg:hover:bg-white/10 lg:hover:text-white',
              active && 'font-semibold text-primary lg:bg-white/15 lg:text-white',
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
