import type { Metadata, Viewport } from 'next';
import { Anek_Bangla } from 'next/font/google';
import { Toaster } from '@/components/ui/sonner';
import './globals.css';

// One family for both scripts: Latin and Bengali are drawn to match, and customers mix them freely.
const anek = Anek_Bangla({ variable: '--font-anek', subsets: ['latin', 'bengali'], axes: ['wdth'] });

export const metadata: Metadata = {
  title: { default: 'OpsAgent', template: '%s | OpsAgent' },
  description: 'An AI support agent where plain code, not the model, decides what needs a person.',
};

export const viewport: Viewport = {
  viewportFit: 'cover',
  themeColor: [
    { media: '(prefers-color-scheme: light)', color: '#1e2f66' },
    { media: '(prefers-color-scheme: dark)', color: '#18244d' },
  ],
};

export default function RootLayout({ children }: LayoutProps<'/'>) {
  return (
    <html lang="en" className={`${anek.variable} h-full antialiased`}>
      <body className="flex min-h-full flex-col">
        {children}
        <Toaster position="top-center" />
      </body>
    </html>
  );
}
