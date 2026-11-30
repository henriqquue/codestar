import type { Metadata } from 'next';
import './globals.css';
import '@/src/App.css';
import { ThemeToggle } from '@/src/components/ThemeToggle';

export const metadata: Metadata = {
  title: 'CodeStar — Programação Rítmica',
  description: 'Aprenda programação criando ritmos musicais com DSL e Web Audio API',
  icons: {
    icon: [{ url: '/favicon.svg', type: 'image/svg+xml' }],
    shortcut: '/favicon.svg',
  },
};

const themeInitScript = `
(function() {
  try {
    var t = localStorage.getItem('codestar_theme');
    if (t === 'light' || t === 'dark') {
      document.documentElement.setAttribute('data-theme', t);
    } else {
      document.documentElement.setAttribute('data-theme', 'dark');
    }
  } catch (e) {}
})();
`;

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="pt-BR" suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: themeInitScript }} />
      </head>
      <body>
        {children}
        <ThemeToggle />
      </body>
    </html>
  );
}
