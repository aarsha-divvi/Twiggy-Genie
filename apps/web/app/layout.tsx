import type { Metadata } from 'next';
import { Plus_Jakarta_Sans } from 'next/font/google';
import './globals.css';

const plusJakarta = Plus_Jakarta_Sans({
  subsets: ['latin'],
  weight: ['400', '500', '600', '700', '800'],
  variable: '--font-sans',
});

export const metadata: Metadata = {
  title: 'Twiggy Genie — Order Food from Any AI Assistant, Over MCP',
  description:
    'Your personal AI food-ordering assistant powered by Model Context Protocol (MCP) with built-in dietary, allergen, budget, and prompt-injection guardrails.',
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" className={plusJakarta.variable}>
      <body className="font-sans antialiased bg-[#FFFCFA] text-[#1A1A1F] overflow-hidden">
        {children}
      </body>
    </html>
  );
}
