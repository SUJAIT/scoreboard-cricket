import type { Metadata, Viewport } from 'next';
import { Barlow_Condensed, Figtree } from 'next/font/google';
import { Providers } from '@/components/providers';
import './globals.css';

const display = Barlow_Condensed({ subsets: ['latin'], weight: ['500', '600', '700'], variable: '--font-display', display: 'swap' });
const body = Figtree({ subsets: ['latin'], variable: '--font-body', display: 'swap' });

export const metadata: Metadata = {
  title: { default: 'Score Board', template: '%s · Score Board' },
  description: 'Cricket scoring for local matches, by Fajr United.',
  applicationName: 'Score Board',
  // browser tab icon: replace public/logo.png with your Fajr United logo
  icons: { icon: '/logo.png', apple: '/logo.png' },
  manifest: '/manifest.webmanifest',
};

export const viewport: Viewport = {
  width: 'device-width',
  initialScale: 1,
  viewportFit: 'cover',
  themeColor: '#0a1230',
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" suppressHydrationWarning className={`${display.variable} ${body.variable}`}>
      <body>
        <Providers>{children}</Providers>
      </body>
    </html>
  );
}
