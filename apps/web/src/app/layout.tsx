import type { Metadata } from 'next';
import { Inter, JetBrains_Mono } from 'next/font/google';
import { AppShell } from '@/components/AppShell';
import { DriftProvider } from '@/context/DriftContext';
import './globals.css';

const inter = Inter({
  subsets: ['latin'],
  variable: '--font-sans',
  display: 'swap',
});

const jetbrainsMono = JetBrains_Mono({
  subsets: ['latin'],
  variable: '--font-mono',
  display: 'swap',
});

export const metadata: Metadata = {
  title: 'DriftGuard — Environment & Integrity Drift Platform',
  description:
    'Observability for runtime, container, dependency, config, and SHA-256 file integrity drift with automated CI/CD release gates.',
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className={`dark ${inter.variable} ${jetbrainsMono.variable}`}>
      <body className="min-h-screen font-sans antialiased">
        <DriftProvider>
          <AppShell>{children}</AppShell>
        </DriftProvider>
      </body>
    </html>
  );
}
