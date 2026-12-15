import type { Metadata } from 'next';
import { Geist, Geist_Mono } from 'next/font/google';
import './globals.css';

const geistSans = Geist({
  variable: '--font-geist-sans',
  subsets: ['latin'],
});

const geistMono = Geist_Mono({
  variable: '--font-geist-mono',
  subsets: ['latin'],
});

export const metadata: Metadata = {
  metadataBase: new URL(process.env.NEXT_PUBLIC_SITE_URL || 'https://tokentrim.vercel.app'),
  title: 'TokenTrim by Meterline — Free LLM Cost Optimizer',
  description:
    'Find out what your LLM stack should actually cost. Compare 6 providers, prompt caching, batch pricing, and complexity routing in 60 seconds — no signup required.',
  openGraph: {
    title: 'TokenTrim by Meterline — Free LLM Cost Optimizer',
    description:
      'Audit your OpenAI, Anthropic, Gemini, Mistral, DeepSeek, and Llama spend across model downgrades, caching, batching, and routing.',
    type: 'website',
  },
  twitter: {
    card: 'summary_large_image',
    title: 'TokenTrim by Meterline — Free LLM Cost Optimizer',
    description:
      'Stop paying frontier prices for routine LLM calls. Instant, verifiable cost breakdown.',
  },
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html
      lang="en"
      className={`${geistSans.variable} ${geistMono.variable} h-full antialiased scroll-smooth`}
    >
      <body className="min-h-full flex flex-col bg-slate-50 text-slate-900">{children}</body>
    </html>
  );
}
