import Link from 'next/link';
import { PlainPage } from '@/components/page';
import { buttonVariants } from '@/components/ui/button';

export default function NotFound() {
  return (
    <PlainPage title="Not found">
      <p className="text-muted-foreground">This page doesn&apos;t exist, or your account can&apos;t open it.</p>
      <div className="flex flex-wrap gap-2">
        <Link href="/queue" className={buttonVariants()}>Go to the queue</Link>
        <Link href="/demo" className={buttonVariants({ variant: 'outline' })}>See the demo</Link>
      </div>
    </PlainPage>
  );
}
