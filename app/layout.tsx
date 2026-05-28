import type { Metadata } from 'next';
import './globals.css';

export const metadata: Metadata = {
  title: 'SlipMind AI Records Demo',
  description:
    'Turn messy receipts, invoices and forwarded emails into structured, reviewable, accountant-ready records with AI.',
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
