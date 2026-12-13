import type { Metadata } from 'next';
import { Bricolage_Grotesque, Instrument_Sans, JetBrains_Mono } from 'next/font/google';
import { AppProviders } from '../components/layout/AppProviders';
import { CinemaNavbar } from '../components/layout/CinemaNavbar';
import { ScrollProgressBar } from '../components/layout/ScrollProgressBar';
import './globals.css';

const bricolageGrotesque = Bricolage_Grotesque({
  subsets: ['latin'],
  weight: ['500', '600', '700', '800'],
  variable: '--font-display'
});

const instrumentSans = Instrument_Sans({
  subsets: ['latin'],
  weight: ['400', '500', '600', '700'],
  variable: '--font-sans'
});

const jetbrainsMono = JetBrains_Mono({
  subsets: ['latin'],
  variable: '--font-mono'
});

export const metadata: Metadata = {
  title: 'StagePass | Live Event Tickets',
  description: 'Book live concerts, conferences, sports, and theatre passes on StagePass.'
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html
      lang="en"
      data-theme="light"
      className={`${bricolageGrotesque.variable} ${instrumentSans.variable} ${jetbrainsMono.variable}`}
    >
      <body className="min-h-screen bg-[var(--bg-stage)] font-sans text-[var(--text-primary)] antialiased">
        <AppProviders>
          <ScrollProgressBar />
          <CinemaNavbar />
          {children}
        </AppProviders>
      </body>
    </html>
  );
}
