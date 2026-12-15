export function LandingSections() {
  const faqs = [
    {
      q: 'Is my data stored?',
      a: 'Your workload inputs stay in your browser localStorage unless you explicitly click "Get shareable URL" or save/email your report. Public share URLs strip your email and company name completely — only anonymized model names, volumes, and savings are shown.',
    },
    {
      q: 'How accurate is this?',
      a: 'Every token price comes directly from official OpenAI, Anthropic, Google Gemini, Mistral, DeepSeek, and Groq pricing pages checked in December 2026, and levers are applied sequentially so savings never double-count. Output token variance in production depends on prompt behavior, so we recommend validating on 100 sample calls before migrating.',
    },
    {
      q: 'Why do you only use AI for the plain-English intake?',
      a: 'Estimating token counts from a sentence is fuzzy language work — a great fit for Gemini Flash. Calculating API bills, cache write multipliers, and batch discounts is pure arithmetic, so we keep it 100% deterministic and auditable.',
    },
    {
      q: 'What happens if I am already on the cheapest model?',
      a: 'We tell you honestly. If your optimized savings are under $50/month, TokenTrim will not invent phantom savings — instead you can opt into price-drop alerts for your stack.',
    },
    {
      q: 'How does Meterline save an extra 20% on top?',
      a: 'Meterline aggregates committed API capacity across teams and routes routine prompts automatically, passing a flat 20% list-price discount onto high-volume workloads with zero contract lock-in surprises.',
    },
  ];

  return (
    <div className="space-y-16 pt-8">
      {/* Mocked Social Proof Strip (explicitly labeled) */}
      <section aria-label="Illustrative benchmarks" className="rounded-2xl border border-slate-200 bg-white p-6">
        <div className="flex items-center justify-between gap-2 pb-4 border-b border-slate-100">
          <p className="text-xs font-semibold uppercase tracking-wider text-slate-500">
            Example audits teams run with TokenTrim
          </p>
          <span className="rounded bg-slate-100 px-2 py-0.5 text-[11px] font-medium text-slate-500">
            Illustrative examples
          </span>
        </div>
        <div className="mt-4 grid gap-4 sm:grid-cols-3 text-sm">
          <div className="rounded-xl bg-slate-50 p-4">
            <p className="font-semibold text-slate-900">B2B Support SaaS</p>
            <p className="mt-1 text-slate-600">
              “Moved 200k nightly ticket tags off flagship models and turned on prefix caching — cut
              monthly burn by 68%.”
            </p>
          </div>
          <div className="rounded-xl bg-slate-50 p-4">
            <p className="font-semibold text-slate-900">DevTools Copilot</p>
            <p className="mt-1 text-slate-600">
              “Kept complex codegen on frontier weights while routing boilerplate diffs to a fast
              small model.”
            </p>
          </div>
          <div className="rounded-xl bg-slate-50 p-4">
            <p className="font-semibold text-slate-900">Legal RAG Platform</p>
            <p className="mt-1 text-slate-600">
              “Realized our 3k-token system prompt missed Gemini&apos;s 4,096-token cache floor and
              fixed our prompt layout.”
            </p>
          </div>
        </div>
      </section>

      {/* Methodology */}
      <section id="methodology" aria-labelledby="methodology-heading" className="space-y-4">
        <h2 id="methodology-heading" className="text-2xl font-bold text-slate-900">
          Transparent Pricing &amp; Non-Double-Counting Math
        </h2>
        <p className="text-sm text-slate-600 max-w-3xl">
          Most calculators multiply every discount independently and promise impossible 95% savings.
          TokenTrim applies four deterministic levers in strict order —{' '}
          <strong>Downgrade → Routing → Caching → Batch</strong> — and then calculates Meterline&apos;s
          20% committed capacity on the remaining spend.
        </p>
        <div className="grid gap-4 sm:grid-cols-3 text-sm">
          <div className="rounded-xl border border-slate-200 bg-white p-4">
            <p className="font-bold text-slate-900">6 Providers, 19 Models</p>
            <p className="mt-1 text-slate-600">
              Flagship, mid-tier, and smallest models across OpenAI, Anthropic, Google Gemini,
              Mistral, DeepSeek, and Groq (Llama).
            </p>
          </div>
          <div className="rounded-xl border border-slate-200 bg-white p-4">
            <p className="font-bold text-slate-900">Real Cache Rules</p>
            <p className="mt-1 text-slate-600">
              Models Anthropic&apos;s 1.25× write overhead, Gemini&apos;s 4,096-token minimum
              prefix, and Groq&apos;s lack of caching.
            </p>
          </div>
          <div className="rounded-xl border border-slate-200 bg-white p-4">
            <p className="font-bold text-slate-900">Benchmark-Backed Tiers</p>
            <p className="mt-1 text-slate-600">
              Task placements trace to Artificial Analysis, LMArena, SWE-bench / Vals.ai, and
              provider model cards.
            </p>
          </div>
        </div>
      </section>

      {/* FAQ */}
      <section id="faq" aria-labelledby="faq-heading" className="space-y-4">
        <h2 id="faq-heading" className="text-2xl font-bold text-slate-900">
          Frequently Asked Questions
        </h2>
        <div className="divide-y divide-slate-200 rounded-2xl border border-slate-200 bg-white">
          {faqs.map((item) => (
            <details key={item.q} className="group p-5">
              <summary className="flex cursor-pointer list-none items-center justify-between font-semibold text-slate-900">
                <span>{item.q}</span>
                <span className="ml-4 text-slate-400 group-open:rotate-45 transition-transform">
                  +
                </span>
              </summary>
              <p className="mt-2.5 text-sm text-slate-600 leading-relaxed">{item.a}</p>
            </details>
          ))}
        </div>
      </section>
    </div>
  );
}
