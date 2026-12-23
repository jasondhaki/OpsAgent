'use client';

// Replaces the root layout when it crashes, so it can't rely on globals.css.
export default function GlobalError({ error, retry }: { error: Error & { digest?: string }; retry: () => void }) {
  return (
    <html lang="en" style={{ colorScheme: 'light dark' }}>
      <body style={{ fontFamily: 'system-ui, sans-serif', maxWidth: 480, margin: '15vh auto', padding: '0 16px', lineHeight: 1.5 }}>
        <title>Error | OpsAgent</title>
        <h1 style={{ fontSize: 20 }}>OpsAgent didn&apos;t load</h1>
        <p style={{ opacity: 0.75 }}>
          The error was logged{error.digest ? ` (${error.digest})` : ''}. Nothing was sent to any customer. Try loading it again.
        </p>
        <button onClick={retry} style={{ padding: '12px 18px', font: 'inherit', borderRadius: 8, border: '1px solid #888', background: 'transparent', cursor: 'pointer' }}>
          Try again
        </button>
      </body>
    </html>
  );
}
