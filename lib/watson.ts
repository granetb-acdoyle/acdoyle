import {
  ACCEPTANCE_BASES,
  FEES_CHECKED_AT,
  PAYMENT_METHODS,
  REGIONS,
  comparePaymentMethods,
  getLiveRates,
  unavailable,
  type LiveRates,
  type PayerContext,
  type PaymentComparison,
  type PaymentMethod,
} from "./payment-costs";
import { withoutPaymentTalk } from "./payment-text";

type Json = Record<string, unknown>;

/** One row of the watson_decisions ledger, minus the API key. */
export type WatsonDecisionRow = {
  category: string;
  target: string;
  amount_recommended: number;
  currency: string;
  payment_method: PaymentMethod | null;
  payment_cost: number | null;
  payment_cost_complete: boolean | null;
  payment_saving_vs_next_best: number | null;
};

function oneOf<T extends string>(values: readonly T[], value: unknown, fallback: T): T {
  return values.includes(value as T) ? (value as T) : fallback;
}

function methods(value: unknown): PaymentMethod[] {
  return Array.isArray(value)
    ? PAYMENT_METHODS.filter((method) => value.includes(method))
    : [];
}

function currencyCode(value: unknown, fallback: string): string {
  const code = typeof value === "string" ? value.trim().toUpperCase() : "";
  if (code === "USDC") return "USD";
  return /^[A-Z]{3}$/.test(code) ? code : fallback;
}

/**
 * Adds a payment comparison to each of Watson's decisions and a total for the
 * plan. Model output is treated as untrusted: anything unrecognized falls back
 * to "unknown" or "assumed", never to a more confident answer.
 */
export async function addPaymentComparisons(
  plan: Json,
  loadRates: (currency: string) => Promise<LiveRates | null> = getLiveRates
): Promise<Json> {
  const currency = currencyCode(plan.currency, "USD");
  const payer: PayerContext = {
    currency,
    accountCurrency: currencyCode(plan.payer_currency, currency),
    region: oneOf(REGIONS, plan.payer_region, "unknown"),
    methods: methods(plan.payer_methods),
  };
  const rates = await loadRates(currency);
  const decisions = Array.isArray(plan.decisions) ? (plan.decisions as Json[]) : [];

  let totalCost = 0;
  let complete = true;

  const compared = decisions.map((decision) => {
    const payment = rates
      ? comparePaymentMethods(
          payer,
          {
            target: String(decision.target ?? "the vendor"),
            amount: Number(decision.amount),
            region: oneOf(REGIONS, decision.vendor_region, "unknown"),
            currency: currencyCode(decision.vendor_currency, currency),
            accepts: methods(decision.vendor_accepts),
            acceptanceBasis: oneOf(ACCEPTANCE_BASES, decision.acceptance_basis, "assumed"),
          },
          rates
        )
      : unavailable(currency, `No live exchange rate for ${currency}, so costs can't be compared.`);
    const best = payment.options[0];
    if (best) totalCost += best.payer_cost;
    if (Number(decision.amount) > 0 && !best?.cost_complete) complete = false;
    return {
      ...decision,
      action:
        withoutPaymentTalk(decision.action) ||
        `Settle this directly with ${String(decision.target ?? "the vendor")}.`,
      payment,
    };
  });

  const total = Math.round(totalCost * 1e6) / 1e6;
  return {
    ...plan,
    currency,
    notes: withoutPaymentTalk(plan.notes),
    upsell_rationale: withoutPaymentTalk(plan.upsell_rationale),
    decisions: compared,
    payment_summary: {
      currency,
      total_payer_cost: total,
      cost_complete: complete,
      // Null when some costs are unknown: a "yes" would be a guess.
      fits_unallocated_remainder: complete
        ? total <= (Number(plan.unallocated_remainder) || 0) + 0.01
        : null,
      fees_checked_at: FEES_CHECKED_AT,
      live_rates_at: rates?.asOf ?? null,
    },
  };
}

/** Ledger rows for a plan that addPaymentComparisons has already processed. */
export function toDecisionRows(plan: Json): WatsonDecisionRow[] {
  const decisions = Array.isArray(plan.decisions) ? (plan.decisions as Json[]) : [];
  return decisions.map((decision) => {
    const payment = decision.payment as PaymentComparison;
    const best = payment.options[0];
    return {
      category: String(decision.category ?? ""),
      target: String(decision.target ?? ""),
      amount_recommended: Number(decision.amount) || 0,
      currency: payment.currency,
      payment_method: payment.recommended_method,
      payment_cost: best?.payer_cost ?? null,
      payment_cost_complete: best?.cost_complete ?? null,
      payment_saving_vs_next_best: payment.saving_vs_next_best,
    };
  });
}
