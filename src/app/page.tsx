import { LandingSections } from '@/components/LandingSections';
import { Navbar } from '@/components/Navbar';
import { WorkloadCalculator } from '@/components/WorkloadCalculator';

export default function Home() {
  return (
    <div className="min-h-screen flex flex-col bg-slate-50">
      <Navbar />

      <main className="mx-auto w-full max-w-6xl flex-1 px-4 py-10 sm:px-6 sm:py-14">
        {/* Hero */}
        <section className="mx-auto max-w-3xl text-center space-y-4 pb-10">
          <div className="inline-flex items-center gap-2 rounded-full border border-slate-200 bg-white px-3.5 py-1 text-xs font-semibold text-slate-700 shadow-xs">
            <span className="h-2 w-2 rounded-full bg-emerald-500" aria-hidden="true" />
            Free LLM Cost Audit · No Login Required
          </div>
          <h1 className="text-4xl font-extrabold tracking-tight text-slate-900 sm:text-5xl">
            Stop paying frontier prices for routine LLM calls
          </h1>
          <p className="text-base text-slate-600 sm:text-lg">
            See what your AI stack should cost in 60 seconds across 6 providers, prompt caching,
            batch pricing, and complexity routing.
          </p>
        </section>

        <WorkloadCalculator />
        <LandingSections />
      </main>

      <footer className="border-t border-slate-200 bg-white py-6 text-center text-xs text-slate-500">
        <div className="mx-auto max-w-6xl px-4">
          TokenTrim by Meterline · Deterministic pricing engine verified against official provider
          rate cards (December 2026).
        </div>
      </footer>
    </div>
  );
}
