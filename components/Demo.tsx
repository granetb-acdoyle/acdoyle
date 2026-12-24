"use client";

import { useState, type FormEvent } from "react";
import Image from "next/image";
import PageShell from "@/components/PageShell";
import { AGENTS } from "@/lib/agents";
import type { AgentId } from "@/lib/charter";

type SherlockResult = {
  problem_summary: string;
  recommendation: string;
  rationale: string;
  conventional_answer?: string;
  caveats: string;
};

type PaymentOption = {
  method: string;
  label: string;
  payer_cost: number;
  cost_complete: boolean;
};

type WatsonDecision = {
  category: string;
  target: string;
  amount: number;
  action: string;
  payment: {
    currency: string;
    reason: string;
    instruction: string | null;
    options: PaymentOption[];
    assumptions: string[];
  };
};

type WatsonResult = {
  budget_summary: string;
  currency: string;
  payment_summary: { total_payer_cost: number; cost_complete: boolean };
  decisions: WatsonDecision[];
  total_allocated: number;
  unallocated_remainder: number;
  notes: string;
  bolder_option?: string;
  commission_rate: number;
  commission_amount: number;
  execution_notice: string;
};

type MoriartyResult = {
  opportunity_summary: string;
  recommendation: string;
  rationale: string;
  who_loses?: string;
  risk_level?: "low" | "medium" | "high";
  disclaimer: string;
};

type CurationResult = SherlockResult | WatsonResult | MoriartyResult;

function formatFee(option: { payer_cost: number; cost_complete: boolean }, currency: string) {
  const { payer_cost: cost } = option;
  const amount = cost > 0 && cost < 0.01 ? "under 0.01" : cost.toFixed(2);
  return `${amount} ${currency}${option.cost_complete ? "" : " plus an unpublished conversion cost"}`;
}

function isWatsonResult(result: CurationResult): result is WatsonResult {
  return "decisions" in result;
}

function isMoriartyResult(result: CurationResult): result is MoriartyResult {
  return "opportunity_summary" in result;
}

function isSherlockResult(result: CurationResult): result is SherlockResult {
  return "problem_summary" in result;
}

function agentFor(result: CurationResult): AgentId {
  if (isWatsonResult(result)) return "watson";
  return isMoriartyResult(result) ? "moriarty" : "sherlock";
}

const EXAMPLES: { id: AgentId; query: string }[] = [
  {
    id: "sherlock",
    query:
      "Our 12-person startup keeps missing release dates. We already do two-week sprints and daily standups. What one change should we make?",
  },
  {
    id: "watson",
    query:
      "I have 3000 USD a month to run customer support for a 2,000-user SaaS. Split it across tools and people.",
  },
  {
    id: "moriarty",
    query:
      "I run a free newsletter with 9,000 readers who are independent pharmacists in France. How should I make money from it?",
  },
];

function AnsweredBy({ id }: { id: AgentId }) {
  const agent = AGENTS[id];
  return (
    <div className="mt-14 flex items-center gap-4 border-t border-brass/40 pt-8">
      <Image src={agent.image} alt="" sizes="80px" className="h-20 w-20 object-contain" />
      <p className="font-serif text-3xl text-parchment">{agent.name} answers</p>
    </div>
  );
}

export default function Demo({ agent }: { agent?: string }) {
  const [query, setQuery] = useState(
    EXAMPLES.find((example) => example.id === agent)?.query ?? ""
  );
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<CurationResult | null>(null);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!query.trim() || isLoading) return;

    setIsLoading(true);
    setError(null);
    setResult(null);

    try {
      const res = await fetch("/api/demo-curate", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ query }),
      });

      const data = await res.json();

      if (!res.ok) {
        throw new Error(data?.error ?? "Something went wrong.");
      }

      setResult(data as CurationResult);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Something went wrong.");
    } finally {
      setIsLoading(false);
    }
  }

  return (
    <PageShell>
      <main className="sheet">
        <h1 className="font-serif text-4xl leading-tight text-parchment sm:text-5xl">
          Put a question to them
        </h1>
        <p className="mt-4 max-w-prose text-lg leading-relaxed text-parchment/90">
          This is the live service, free to try here. Ask anything: the right
          consultant takes it, and an answer takes about 15 to 20 seconds.
        </p>

        <form onSubmit={handleSubmit} className="mt-10 flex flex-col gap-4">
          <label htmlFor="query" className="sr-only">
            Your question
          </label>
          <textarea
            id="query"
            rows={3}
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder="Find the best CI provider for a 200-repo org under $500 a month"
            disabled={isLoading}
            className="border border-sage/40 bg-ink-deep px-4 py-3 text-lg text-parchment outline-none placeholder:text-sage focus:border-brass disabled:opacity-60"
          />
          <button
            type="submit"
            disabled={isLoading || !query.trim()}
            className="button-primary self-start"
          >
            <span className={isLoading ? "animate-pulse" : undefined}>
              {isLoading ? "Working on it…" : "Ask"}
            </span>
          </button>
        </form>

        {!result && !isLoading && (
          <div className="mt-12">
            <h2 className="font-serif text-2xl text-parchment">
              Or start from one of these
            </h2>
            <ul className="mt-4 divide-y divide-sage/20 border-y border-sage/20">
              {EXAMPLES.map((example) => (
                <li key={example.id}>
                  <button
                    type="button"
                    onClick={() => setQuery(example.query)}
                    className="flex w-full cursor-pointer items-center gap-5 py-4 text-left leading-relaxed text-parchment/90 hover:text-brass"
                  >
                    <Image
                      src={AGENTS[example.id].image}
                      alt=""
                      sizes="64px"
                      className="h-16 w-16 object-contain shrink-0"
                    />
                    {example.query}
                  </button>
                </li>
              ))}
            </ul>
          </div>
        )}

        {error && (
          <p role="alert" className="mt-8 text-parchment">
            {error}
          </p>
        )}

        {result && !isLoading && <AnsweredBy id={agentFor(result)} />}

        {result && !isLoading && isSherlockResult(result) && (
          <div className="animate-fade-in mt-8 max-w-prose">
            <p className="text-sm leading-relaxed text-sage">
              {result.problem_summary}
            </p>

            <div className="mt-8">
              <h2 className="font-serif text-2xl leading-snug text-parchment sm:text-3xl">
                {result.recommendation}
              </h2>
              <p className="mt-6 text-lg leading-relaxed text-parchment/90">
                {result.rationale}
              </p>
            </div>

            {result.conventional_answer && (
              <p className="mt-6 text-base leading-relaxed text-parchment/90">
                <span className="text-sage">The conventional answer: </span>
                {result.conventional_answer}
              </p>
            )}

            {result.caveats && (
              <>
                <div className="mt-12 h-px bg-sage/20" />
                <p className="mt-8 text-sm leading-relaxed text-sage">
                  {result.caveats}
                </p>
              </>
            )}
          </div>
        )}

        {result && !isLoading && isWatsonResult(result) && (
          <div className="animate-fade-in mt-8 max-w-prose flex flex-col gap-1">
            <p className="text-sm leading-relaxed text-sage">
              {result.budget_summary}
            </p>

            <div className="mt-6 flex flex-col gap-4">
              {result.decisions.map((decision, index) => (
                <div
                  key={`${decision.category}-${decision.target}-${index}`}
                  className="flex flex-col gap-0.5 text-base leading-relaxed text-parchment/90"
                >
                  <p>
                    <span className="text-sage">Category: </span>
                    {decision.category}
                  </p>
                  <p>
                    <span className="text-sage">Target: </span>
                    {decision.target}
                  </p>
                  <p>
                    <span className="text-sage">Amount: </span>
                    {decision.amount} {result.currency}
                  </p>
                  <p>
                    <span className="text-sage">Action: </span>
                    {decision.action}
                  </p>
                  <p>
                    <span className="text-sage">How to pay: </span>
                    {decision.payment.reason}{" "}
                    {decision.payment.instruction}
                  </p>
                  {decision.payment.options.length > 0 && (
                    <ul className="mt-1 border-l border-sage/20 pl-4">
                      {decision.payment.options.map((option, rank) => (
                        <li
                          key={option.method}
                          className={rank === 0 ? "text-brass" : undefined}
                        >
                          {option.label}:{" "}
                          {formatFee(option, decision.payment.currency)} in fees
                          {rank === 0 && " (recommended)"}
                        </li>
                      ))}
                    </ul>
                  )}
                  {decision.payment.assumptions.map((assumption) => (
                    <p key={assumption} className="text-sage">
                      {assumption}
                    </p>
                  ))}
                </div>
              ))}
            </div>

            <div className="mt-8 flex flex-col gap-0.5 text-base leading-relaxed text-parchment/90">
              <p>
                <span className="text-sage">Total allocated: </span>
                {result.total_allocated} {result.currency}
              </p>
              <p>
                <span className="text-sage">Payment fees on top: </span>
                {formatFee(
                  {
                    payer_cost: result.payment_summary.total_payer_cost,
                    cost_complete: result.payment_summary.cost_complete,
                  },
                  result.currency
                )}
              </p>
              <p>
                <span className="text-sage">Unallocated remainder: </span>
                {result.unallocated_remainder} {result.currency}
              </p>
              <p>
                <span className="text-sage">
                  Illustrative commission, not charged ({(result.commission_rate * 100).toFixed(0)}%):{" "}
                </span>
                {result.commission_amount.toFixed(2)} {result.currency}
              </p>
              <p>
                <span className="text-sage">Good to know: </span>
                {result.execution_notice}
              </p>
              {result.bolder_option && (
                <p>
                  <span className="text-sage">The bolder option: </span>
                  {result.bolder_option}
                </p>
              )}
              {result.notes && (
                <p>
                  <span className="text-sage">Notes: </span>
                  {result.notes}
                </p>
              )}
            </div>
          </div>
        )}

        {result && !isLoading && isMoriartyResult(result) && (
          <div className="animate-fade-in mt-8 max-w-prose flex flex-col gap-1">
            <p className="text-sm leading-relaxed text-sage">
              {result.opportunity_summary}
            </p>

            <h2 className="mt-6 font-serif text-2xl leading-snug text-parchment sm:text-3xl">
              {result.recommendation}
            </h2>
            <p className="mt-6 text-lg leading-relaxed text-parchment/90">
              {result.rationale}
            </p>
            {result.who_loses && (
              <p className="mt-6 leading-relaxed text-parchment/90">
                <span className="text-sage">Who loses: </span>
                {result.who_loses}
              </p>
            )}
            {result.risk_level && (
              <p className="mt-2 leading-relaxed text-parchment/90">
                <span className="text-sage">Risk level: </span>
                {result.risk_level}
              </p>
            )}

            <p className="mt-8 text-xs leading-relaxed text-sage">
              {result.disclaimer}
            </p>
          </div>
        )}
      </main>
    </PageShell>
  );
}
