import type { Metadata } from 'next';
import Link from 'next/link';
import { PlainPage } from '@/components/page';
import { Button } from '@/components/ui/button';
import { signInWithGoogle } from './actions';

export const metadata: Metadata = { title: 'Sign in' };

export default async function LoginPage({ searchParams }: PageProps<'/login'>) {
  const { error } = await searchParams;
  return (
    <PlainPage title="OpsAgent">
      <p className="text-muted-foreground">Sign in to read customer messages and approve replies before they go out.</p>
      {error && (
        <p role="alert" className="rounded-lg bg-destructive/10 p-3 text-destructive">
          Google sign-in didn&apos;t finish. Try again.
        </p>
      )}
      <form action={signInWithGoogle}>
        <Button type="submit" size="lg" className="w-full">Continue with Google</Button>
      </form>
      <p className="border-t pt-4 text-muted-foreground">
        Only invited team members can sign in. Just looking? <Link href="/demo" className="font-medium text-primary underline underline-offset-4">Try the public demo</Link>.
      </p>
    </PlainPage>
  );
}
