import type { Metadata } from 'next';
import { Bebas_Neue, Inter, JetBrains_Mono } from 'next/font/google';
import { AppProviders } from '../components/layout/AppProviders';
import { CinemaNavbar } from '../components/layout/CinemaNavbar';
import './globals.css';

const bebasNeue = Bebas_Neue({
  weight: '400',
  subsets: ['latin'],
  variable: '--font-display'
});

const inter = Inter({
  subsets: ['latin'],
  variable: '--font-sans'
});

const jetbrainsMono = JetBrains_Mono({
  subsets: ['latin'],
  variable: '--font-mono'
});

export const metadata: Metadata = {
  title: 'STAGEPASS | Cinematic Event Ticket Booking',
  description: 'Book live concerts, conferences, sports, and theatre passes on StagePass.'
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html
      lang="en"
      className={`${bebasNeue.variable} ${inter.variable} ${jetbrainsMono.variable}`}
    >
      <body className="min-h-screen bg-[#141414] font-sans text-white antialiased">
        <AppProviders>
          <CinemaNavbar />
          {children}
        </AppProviders>
      </body>
    </html>
  );
}
