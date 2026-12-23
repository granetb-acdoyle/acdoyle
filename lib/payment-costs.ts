import { createPublicClient, http, parseAbi } from "viem";
import { base } from "viem/chains";

/**
 * Watson's payment-method comparison.
 *
 * The model says who is paying whom and which methods the vendor takes. Every
 * fee, total and recommendation below is computed here, never by the model.
 *
 * Non-custodial by construction: this module only reads public data and does
 * arithmetic. It has no wallet, signs nothing, and never returns an address to
 * pay. The caller gets that from the vendor and pays from its own account.
 */

export const PAYMENT_METHODS = [
  "x402",
  "usdc_base",
  "card",
  "sepa",
  "ach",
  "us_wire",
  "swift",
  "paypal",
] as const;
export type PaymentMethod = (typeof PAYMENT_METHODS)[number];

export const REGIONS = ["US", "EEA", "UK", "CH", "other", "unknown"] as const;
export type Region = (typeof REGIONS)[number];

export const ACCEPTANCE_BASES = ["stated", "verified", "assumed"] as const;
export type AcceptanceBasis = (typeof ACCEPTANCE_BASES)[number];

export const FEES_CHECKED_AT = "2026-12-23";

/** Differences smaller than this (in the plan's currency) count as a tie. */
const TIE = 0.01;

/** Upper-end gas for a USDC transfer (first payment to a new recipient). */
const USDC_TRANSFER_GAS = BigInt(65_000);
const USDC_TRANSFER_TX_BYTES = BigInt(180);

const METHOD_INFO: Record<
  PaymentMethod,
  { label: string; speed: string; reversible: boolean; source: string }
> = {
  x402: {
    label: "x402 (USDC, gas paid by the facilitator)",
    speed: "seconds",
    reversible: false,
    source: "https://docs.cdp.coinbase.com/x402/core-concepts/facilitator.md",
  },
  usdc_base: {
    label: "USDC transfer on Base",
    speed: "seconds",
    reversible: false,
    source: "live: Base gas price and Chainlink ETH/USD",
  },
  card: {
    label: "Card",
    speed: "instant authorization",
    reversible: true,
    source: "https://stripe.com/us/payments/pricing",
  },
  sepa: {
    label: "SEPA credit transfer",
    speed: "seconds to 1 business day",
    reversible: false,
    source: "https://eur-lex.europa.eu/eli/reg/2021/1230/2024-04-08/eng",
  },
  ach: {
    label: "ACH debit",
    speed: "days",
    reversible: true,
    source: "https://stripe.com/us/payments/pricing",
  },
  us_wire: {
    label: "US domestic wire",
    speed: "same business day",
    reversible: false,
    source: "https://wise.com/us/blog/chase-transfer-limits",
  },
  swift: {
    label: "International (SWIFT) wire",
    speed: "1 to 5 business days",
    reversible: false,
    source: "https://wise.com/us/blog/chase-transfer-limits",
  },
  paypal: {
    label: "PayPal",
    speed: "instant",
    reversible: true,
    source: "https://www.paypal.com/us/webapps/mpp/fees",
  },
};

export type PayerContext = {
  /** Currency the plan's amounts, and so every cost here, are in. */
  currency: string;
  /** Currency the payer's money is in. Not always the plan's: a CHF account can owe a EUR invoice. */
  accountCurrency: string;
  region: Region;
  /** Empty means the caller didn't say. */
  methods: PaymentMethod[];
};

export type PayeeContext = {
  target: string;
  amount: number;
  region: Region;
  /** Currency the vendor bills in. */
  currency: string;
  accepts: PaymentMethod[];
  acceptanceBasis: AcceptanceBasis;
};

export type LiveRates = {
  /** Null when the live network quote failed. */
  usdcTransferUsd: number | null;
  /** Units of USD per 1 unit of the plan's currency. */
  usdPerUnit: number;
  asOf: string;
};

export type MethodQuote = {
  method: PaymentMethod;
  label: string;
  /** What the caller pays on top of the amount. */
  payer_cost: number;
  /** What the vendor loses in fees. Not charged to the caller. */
  vendor_cost: number;
  total_to_pay: number;
  /** False when part of the cost isn't published, so the real cost is higher. */
  cost_complete: boolean;
  speed: string;
  reversible: boolean;
  basis: string;
  source: string;
};

export type PaymentComparison = {
  status: "compared" | "unavailable";
  currency: string;
  recommended_method: PaymentMethod | null;
  reason: string;
  instruction: string | null;
  verify_acceptance_first: boolean;
  saving_vs_next_best: number | null;
  options: MethodQuote[];
  excluded: { method: PaymentMethod; reason: string }[];
  /** Cheaper methods the vendor isn't known to take: worth asking about. */
  cheaper_if_accepted: { method: PaymentMethod; payer_cost: number }[];
  assumptions: string[];
};

const round = (value: number) => Math.round(value * 1e6) / 1e6;

const SEPA_REGIONS: Region[] = ["EEA", "UK", "CH"];

type RawQuote = {
  payerCost: number;
  vendorCost: number;
  complete: boolean;
  basis: string;
};

/** Returns a quote, or a string saying why the method can't be used. */
function quoteMethod(
  method: PaymentMethod,
  payer: PayerContext,
  payee: PayeeContext,
  rates: LiveRates
): RawQuote | string {
  const { amount } = payee;
  const usd = (value: number) => value / rates.usdPerUnit;
  const converts = payer.accountCurrency !== payee.currency;
  const bothKnown = payer.region !== "unknown" && payee.region !== "unknown";
  const crossBorder = bothKnown && payer.region !== payee.region;

  // Getting USDC from another currency costs something we can't see, unless
  // the caller told us it already pays in USDC.
  const hasUsdc = payer.accountCurrency === "USD" || payer.methods.includes(method);
  const usdcNote = hasUsdc
    ? ""
    : ` Excludes the cost of turning ${payer.accountCurrency} into USDC.`;

  switch (method) {
    case "x402":
      return {
        payerCost: 0,
        vendorCost: usd(0.001),
        complete: hasUsdc,
        basis:
          "Payer pays no gas. The vendor's facilitator charges about $0.001 per payment after its free tier (Coinbase CDP)." +
          usdcNote,
      };
    case "usdc_base":
      if (rates.usdcTransferUsd === null) {
        return "The live Base network fee could not be read, so no cost is quoted.";
      }
      return {
        payerCost: usd(rates.usdcTransferUsd),
        vendorCost: 0,
        complete: hasUsdc,
        basis:
          "Live Base network fee for one USDC transfer. The payer needs a little ETH on Base for gas." +
          usdcNote,
      };
    case "card": {
      const foreign = converts || crossBorder;
      const vendorRate = 0.029 + (crossBorder ? 0.015 : 0) + (converts ? 0.01 : 0);
      return {
        payerCost: foreign ? amount * 0.03 : 0,
        vendorCost: amount * vendorRate + usd(0.3),
        complete: true,
        basis: foreign
          ? "3% foreign transaction fee, the usual rate on cards that charge one. Some cards charge none."
          : "No payer fee, assuming the vendor adds no surcharge. Vendor fee at Stripe's US list price.",
      };
    }
    case "sepa":
      if (payee.currency !== "EUR") return "SEPA only moves euros.";
      if (
        !SEPA_REGIONS.includes(payer.region) ||
        !SEPA_REGIONS.includes(payee.region)
      ) {
        return "SEPA needs both parties to bank in the SEPA area.";
      }
      return {
        payerCost: 0,
        vendorCost: 0,
        complete: !converts,
        basis: converts
          ? "Excludes the bank's exchange-rate markup, which is not published."
          : "Assumes the payer's bank charges nothing for euro transfers. Inside the EEA a cross-border euro transfer must cost the same as a national one.",
      };
    case "ach":
    case "us_wire":
      if (payer.region !== "US" || payee.region !== "US") {
        return "Needs US bank accounts on both sides.";
      }
      if (payer.accountCurrency !== "USD" || payee.currency !== "USD") {
        return "Only moves US dollars.";
      }
      return method === "ach"
        ? {
            payerCost: 0,
            vendorCost: Math.min(amount * 0.008, 5),
            complete: true,
            basis: "No payer fee. Vendor fee at Stripe's list price: 0.8%, capped at $5.",
          }
        : {
            payerCost: 25,
            vendorCost: 15,
            complete: true,
            basis: "Chase's online outgoing fee ($25) and incoming fee ($15). Other banks differ.",
          };
    case "swift":
      if (bothKnown && !crossBorder && payer.region === "US") {
        return "Both parties are in the US, so a domestic method applies.";
      }
      return {
        payerCost: usd(40),
        vendorCost: usd(15),
        complete: !converts,
        basis:
          "Chase's online international fee ($40) and incoming fee ($15), used as a reference. Intermediary banks may deduct more." +
          (converts ? " Excludes the bank's exchange-rate markup, which is not published." : ""),
      };
    case "paypal":
      return {
        payerCost: converts ? amount * 0.04 : 0,
        vendorCost: amount * 0.0349 + usd(0.49),
        complete: true,
        basis: converts
          ? "PayPal US adds a 4% currency conversion spread."
          : "No payer fee without currency conversion. Vendor fee at PayPal's US rate.",
      };
  }
}

function money(value: number, currency: string): string {
  if (value > 0 && value < 0.01) return `under 0.01 ${currency}`;
  return `${value.toFixed(2)} ${currency}`;
}

export function unavailable(currency: string, reason: string): PaymentComparison {
  return {
    status: "unavailable",
    currency,
    recommended_method: null,
    reason,
    instruction: null,
    verify_acceptance_first: true,
    saving_vs_next_best: null,
    options: [],
    excluded: [],
    cheaper_if_accepted: [],
    assumptions: [],
  };
}

/** Pure: same inputs, same answer. */
export function comparePaymentMethods(
  payer: PayerContext,
  payee: PayeeContext,
  rates: LiveRates
): PaymentComparison {
  const currency = payer.currency;
  if (!Number.isFinite(payee.amount) || payee.amount <= 0) {
    return unavailable(currency, "There is no positive amount to pay.");
  }

  const assumptions: string[] = [];
  if (payer.methods.length === 0) {
    assumptions.push(
      "You didn't say how you can pay, so every method is treated as open to you" +
        (payer.accountCurrency === "USD" ? ", including USDC you already hold." : ".")
    );
  }
  if (payer.region === "unknown" || payee.region === "unknown") {
    assumptions.push(
      "A location is unknown, so no cross-border card fee is counted unless the currencies differ."
    );
  }

  // A guess that a vendor takes stablecoins is not good enough to act on.
  const assumed = payee.acceptanceBasis === "assumed";
  const accepts = payee.accepts.filter(
    (method) => !(assumed && (method === "x402" || method === "usdc_base"))
  );

  const options: MethodQuote[] = [];
  const excluded: PaymentComparison["excluded"] = [];
  const notAccepted: MethodQuote[] = [];

  for (const method of PAYMENT_METHODS) {
    const accepted = accepts.includes(method);
    if (payer.methods.length > 0 && !payer.methods.includes(method)) {
      if (accepted) excluded.push({ method, reason: "You said you can't pay this way." });
      continue;
    }
    const quote = quoteMethod(method, payer, payee, rates);
    if (typeof quote === "string") {
      if (accepted) excluded.push({ method, reason: quote });
      continue;
    }
    const info = METHOD_INFO[method];
    const row: MethodQuote = {
      method,
      label: info.label,
      payer_cost: round(quote.payerCost),
      vendor_cost: round(quote.vendorCost),
      total_to_pay: round(payee.amount + quote.payerCost),
      cost_complete: quote.complete,
      speed: info.speed,
      reversible: info.reversible,
      basis: quote.basis,
      source: info.source,
    };
    (accepted ? options : notAccepted).push(row);
  }

  // Fully-known costs first: a method with a hidden markup must not win on
  // the part of its price we happen to know.
  options.sort(
    (a, b) =>
      Number(b.cost_complete) - Number(a.cost_complete) ||
      a.payer_cost - b.payer_cost ||
      a.vendor_cost - b.vendor_cost
  );

  if (options.length === 0) {
    return {
      ...unavailable(
        currency,
        "No payment method is known to work for both you and this vendor."
      ),
      excluded,
      assumptions,
    };
  }

  // Among methods that cost the caller the same, prefer the one that costs the
  // vendor least: that is the only remaining room to ask for a discount.
  const cheapest = options[0];
  const tied = options.filter(
    (option) =>
      option.cost_complete === cheapest.cost_complete &&
      option.payer_cost - cheapest.payer_cost < TIE
  );
  const best = tied.reduce((a, b) =>
    a.vendor_cost - b.vendor_cost >= TIE ? b : a
  );
  const ranked = [best, ...options.filter((option) => option !== best)];
  const runnerUp = ranked[1];
  const comparable = best.cost_complete && runnerUp?.cost_complete;
  const saving = comparable
    ? round(Math.max(0, runnerUp.payer_cost - best.payer_cost))
    : null;

  let reason: string;
  if (!runnerUp) {
    reason = `${best.label} is the only method known to work here. It costs you ${money(best.payer_cost, currency)} in fees.`;
  } else if (tied.length > 1) {
    reason = `${best.label} costs you ${money(best.payer_cost, currency)} in fees, level with ${tied.length - 1} other option${tied.length > 2 ? "s" : ""}, and no other costs the vendor less.`;
  } else if (comparable) {
    reason = `${best.label} costs you ${money(best.payer_cost, currency)} in fees, against ${money(runnerUp.payer_cost, currency)} for the next best, ${runnerUp.label}.`;
  } else {
    reason = best.cost_complete
      ? `${best.label} costs you ${money(best.payer_cost, currency)} in fees. The alternatives also carry a conversion cost that isn't published.`
      : `${best.label} has the lowest published fee, ${money(best.payer_cost, currency)}, but check what converting your ${payer.accountCurrency} costs first.`;
  }
  // Tell the caller exactly when a method with a hidden cost would win.
  if (best.cost_complete) {
    for (const option of ranked) {
      const margin = best.payer_cost - option.payer_cost;
      if (option.cost_complete || margin < TIE) continue;
      reason += ` ${option.label} would be cheaper if converting your ${payer.accountCurrency} costs you less than ${((margin / payee.amount) * 100).toFixed(2)}%.`;
    }
  }
  if (!best.reversible && ranked.some((option) => option.reversible)) {
    reason += " It can't be reversed once sent, unlike a card or PayPal payment.";
  }

  return {
    status: "compared",
    currency,
    recommended_method: best.method,
    reason,
    instruction:
      (assumed ? `First confirm that ${payee.target} accepts this method. Then pay` : "Pay") +
      ` ${payee.target} ${money(payee.amount, currency)}${payee.currency !== currency ? ` (billed in ${payee.currency})` : ""} by ${best.label}, directly from your own account. Take the payment details from the vendor itself.`,
    verify_acceptance_first: assumed,
    saving_vs_next_best: saving,
    options: ranked,
    excluded,
    cheaper_if_accepted: notAccepted
      .filter(
        (option) =>
          option.cost_complete && best.payer_cost - option.payer_cost >= TIE
      )
      .sort((a, b) => a.payer_cost - b.payer_cost)
      .map(({ method, payer_cost }) => ({ method, payer_cost })),
    assumptions,
  };
}

// --- Live data ------------------------------------------------------------

const ETH_USD_FEED = "0x71041dddad3595F9CEd3DcCFBe3D1F4b0a16Bb70";
const GAS_PRICE_ORACLE = "0x420000000000000000000000000000000000000F";
const FEED_ABI = parseAbi([
  "function latestRoundData() view returns (uint80, int256 answer, uint256, uint256 updatedAt, uint80)",
]);
const ORACLE_ABI = parseAbi([
  "function getL1FeeUpperBound(uint256) view returns (uint256)",
]);

const LIVE_TIMEOUT_MS = 3_000;
const CACHE_MS = 60_000;
const MAX_FEED_AGE_S = 2 * 60 * 60;

const cache = new Map<string, { value: number; expires: number }>();

async function cached(key: string, load: () => Promise<number>): Promise<number> {
  const hit = cache.get(key);
  if (hit && hit.expires > Date.now()) return hit.value;
  const value = await load();
  cache.set(key, { value, expires: Date.now() + CACHE_MS });
  return value;
}

/**
 * Always Base mainnet, whatever PAYMENT_NETWORK is: this prices the caller's
 * payment to a vendor, not acdoyle's own takings. Read-only.
 */
async function loadUsdcTransferUsd(): Promise<number> {
  const client = createPublicClient({
    chain: base,
    transport: http(process.env.BASE_RPC_URL || "https://mainnet.base.org", {
      timeout: LIVE_TIMEOUT_MS,
      retryCount: 0,
    }),
  });
  const [gasPrice, l1Fee, round] = await Promise.all([
    client.getGasPrice(),
    client.readContract({
      address: GAS_PRICE_ORACLE,
      abi: ORACLE_ABI,
      functionName: "getL1FeeUpperBound",
      args: [USDC_TRANSFER_TX_BYTES],
    }),
    client.readContract({
      address: ETH_USD_FEED,
      abi: FEED_ABI,
      functionName: "latestRoundData",
    }),
  ]);
  const ethUsd = Number(round[1]) / 1e8;
  const age = Date.now() / 1000 - Number(round[3]);
  if (!(ethUsd > 0) || age > MAX_FEED_AGE_S) {
    throw new Error("ETH/USD feed is stale or invalid.");
  }
  return (Number(gasPrice * USDC_TRANSFER_GAS + l1Fee) / 1e18) * ethUsd;
}

async function loadUsdPerUnit(currency: string): Promise<number> {
  const response = await fetch(
    `https://api.frankfurter.dev/v1/latest?base=${encodeURIComponent(currency)}&symbols=USD`,
    { signal: AbortSignal.timeout(LIVE_TIMEOUT_MS) }
  );
  if (!response.ok) throw new Error(`Exchange rate request returned ${response.status}.`);
  const rate = (await response.json())?.rates?.USD;
  if (typeof rate !== "number" || !(rate > 0)) {
    throw new Error(`No USD rate for ${currency}.`);
  }
  return rate;
}

/** Null when the currency can't be priced. A failed gas quote is not fatal. */
export async function getLiveRates(currency: string): Promise<LiveRates | null> {
  const [transfer, fx] = await Promise.allSettled([
    cached("usdc-transfer", loadUsdcTransferUsd),
    currency === "USD"
      ? Promise.resolve(1)
      : cached(`fx-${currency}`, () => loadUsdPerUnit(currency)),
  ]);
  if (transfer.status === "rejected") {
    console.error("Live Base fee unavailable:", transfer.reason);
  }
  if (fx.status === "rejected") {
    console.error(`Exchange rate for ${currency} unavailable:`, fx.reason);
    return null;
  }
  return {
    usdcTransferUsd: transfer.status === "fulfilled" ? transfer.value : null,
    usdPerUnit: fx.value,
    asOf: new Date().toISOString(),
  };
}
