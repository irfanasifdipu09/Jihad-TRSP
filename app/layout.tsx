import type { Metadata } from 'next';
import { DM_Sans, Hind_Siliguri, JetBrains_Mono, Plus_Jakarta_Sans } from 'next/font/google';
import './globals.css';

const dmSans = DM_Sans({
  subsets: ['latin'],
  weight: ['400', '500', '600', '700'],
  variable: '--font-dm-sans',
});

const plusJakarta = Plus_Jakarta_Sans({
  subsets: ['latin'],
  weight: ['500', '600', '700', '800'],
  variable: '--font-plus-jakarta',
});

const hindSiliguri = Hind_Siliguri({
  subsets: ['bengali', 'latin'],
  weight: ['400', '500', '600', '700'],
  variable: '--font-hind-siliguri',
});

const jetbrainsMono = JetBrains_Mono({
  subsets: ['latin'],
  weight: ['400', '500', '600'],
  variable: '--font-jetbrains-mono',
});

export const metadata: Metadata = {
  title: 'TRSP Issue Tracker',
  description:
    'Packaging & Book Issue Tracker with Bengali & English support, KPI analytics, and Excel import/export.',
  openGraph: {
    title: 'TRSP Issue Tracker',
    description:
      'Packaging & Book Issue Tracker with Bengali & English support, KPI analytics, and Excel import/export.',
    type: 'website',
  },
  twitter: {
    card: 'summary_large_image',
    title: 'TRSP Issue Tracker',
    description:
      'Packaging & Book Issue Tracker with Bengali & English support, KPI analytics, and Excel import/export.',
  },
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html
      lang="bn"
      className={`${dmSans.variable} ${plusJakarta.variable} ${hindSiliguri.variable} ${jetbrainsMono.variable}`}
    >
      <body suppressHydrationWarning>{children}</body>
    </html>
  );
}
