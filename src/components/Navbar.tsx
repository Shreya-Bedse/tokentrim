import Link from 'next/link';
import { Scissors } from 'lucide-react';

export function Navbar() {
  return (
    <header className="sticky top-0 z-30 border-b border-slate-200 bg-white/90 backdrop-blur">
      <div className="mx-auto flex max-w-6xl items-center justify-between px-4 py-3.5 sm:px-6">
        <Link href="/" className="flex items-center gap-2.5 text-slate-900 focus:outline-none focus-visible:ring-2 focus-visible:ring-emerald-600 rounded-md">
          <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-slate-900 text-emerald-400">
            <Scissors className="h-4 w-4" aria-hidden="true" />
          </span>
          <span className="flex items-baseline gap-2">
            <span className="text-lg font-bold tracking-tight">TokenTrim</span>
            <span className="rounded-full bg-slate-100 px-2 py-0.5 text-xs font-medium text-slate-600">
              by Meterline
            </span>
          </span>
        </Link>

        <nav aria-label="Primary navigation" className="flex items-center gap-5 text-sm font-medium text-slate-600">
          <Link href="/#calculator" className="hover:text-slate-900 transition-colors">
            Calculator
          </Link>
          <Link href="/#methodology" className="hidden sm:inline hover:text-slate-900 transition-colors">
            Methodology
          </Link>
          <Link href="/#faq" className="hover:text-slate-900 transition-colors">
            FAQ
          </Link>
        </nav>
      </div>
    </header>
  );
}
