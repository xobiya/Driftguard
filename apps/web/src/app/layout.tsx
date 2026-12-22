import type { Metadata } from 'next';
import { GeistSans } from 'geist/font/sans';
import { GeistMono } from 'geist/font/mono';
import { AppShell } from '@/components/AppShell';
import { DriftProvider } from '@/context/DriftContext';
import './globals.css';

export const metadata: Metadata = {
  title: 'DriftGuard — Container & Environment Drift Monitor',
  description:
    'Observability for runtime, container, dependency, config, and SHA-256 file integrity drift with automated CI/CD release gates.',
};

const THEME_INIT_SCRIPT = `
(function() {
  try {
    var saved = localStorage.getItem('driftguard-theme');
    var theme = saved === 'light' ? 'light' : 'dark';
    var root = document.documentElement;
    root.setAttribute('data-theme', theme);
    root.classList.remove('dark', 'light');
    root.classList.add(theme);
  } catch (e) {}
})();
`;

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html
      lang="en"
      data-theme="dark"
      className={`dark ${GeistSans.variable} ${GeistMono.variable}`}
      suppressHydrationWarning
    >
      <head>
        <script dangerouslySetInnerHTML={{ __html: THEME_INIT_SCRIPT }} />
      </head>
      <body className="min-h-screen font-sans antialiased">
        <DriftProvider>
          <AppShell>{children}</AppShell>
        </DriftProvider>
      </body>
    </html>
  );
}
