import type { Metadata } from 'next';
import { Cormorant_Garamond, Plus_Jakarta_Sans } from 'next/font/google';
import './globals.css';

const cormorant = Cormorant_Garamond({
  subsets: ['latin'],
  weight: ['400', '500', '600', '700'],
  style: ['normal', 'italic'],
  variable: '--font-cormorant',
  display: 'swap'
});

const jakarta = Plus_Jakarta_Sans({
  subsets: ['latin'],
  weight: ['400', '500', '600', '700'],
  variable: '--font-jakarta',
  display: 'swap'
});

export const metadata: Metadata = {
  title: 'Webdrop — Global Connections, Photo Stories & Encrypted Chat',
  description:
    'Meet people worldwide (13+) with language, country, age, and gender filters, QR profile scanning, classic square photo stories, mutual friends, and AES-256-GCM encrypted chat.'
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className={`${cormorant.variable} ${jakarta.variable}`}>
      <body>
        <div className="silk-backdrop" aria-hidden="true" />
        <div className="silk-vignette" aria-hidden="true" />
        {children}
      </body>
    </html>
  );
}
