import assert from "node:assert/strict";
import { test } from "node:test";
import {
  comparePaymentMethods,
  type LiveRates,
  type PayeeContext,
  type PayerContext,
} from "./payment-costs";
import { addPaymentComparisons, toDecisionRows } from "./watson";

const rates: LiveRates = { usdcTransferUsd: 0.002, usdPerUnit: 1, asOf: "now" };
const us: PayerContext = { currency: "USD", accountCurrency: "USD", region: "US", methods: [] };
const vendor = (over: Partial<PayeeContext> = {}): PayeeContext => ({
  target: "Acme",
  amount: 1000,
  region: "US",
  currency: "USD",
  accepts: ["card", "ach", "us_wire"],
  acceptanceBasis: "stated",
  ...over,
});
const cost = (c: ReturnType<typeof comparePaymentMethods>, m: string) =>
  c.options.find((o) => o.method === m)?.payer_cost;

test("free domestic methods tie, and the cheaper one for the vendor wins", () => {
  const c = comparePaymentMethods(us, vendor(), rates);
  assert.equal(c.recommended_method, "ach");
  assert.equal(cost(c, "us_wire"), 25);
  assert.equal(c.options.find((o) => o.method === "card")?.vendor_cost, 29.3);
  assert.equal(c.options.find((o) => o.method === "ach")?.vendor_cost, 5);
  assert.equal(c.saving_vs_next_best, 0);
});

test("cross-border: USDC beats a card's 3% and says it can't be reversed", () => {
  const c = comparePaymentMethods(
    us,
    vendor({ region: "EEA", accepts: ["card", "usdc_base", "swift"] }),
    rates
  );
  assert.equal(c.recommended_method, "usdc_base");
  assert.equal(cost(c, "card"), 30);
  assert.equal(cost(c, "swift"), 40);
  assert.equal(c.saving_vs_next_best, 29.998);
  assert.match(c.reason, /can't be reversed/);
});

test("assumed stablecoin acceptance is suggested, never recommended", () => {
  const c = comparePaymentMethods(
    us,
    vendor({ region: "EEA", accepts: ["card", "usdc_base"], acceptanceBasis: "assumed" }),
    rates
  );
  assert.equal(c.recommended_method, "card");
  assert.equal(c.verify_acceptance_first, true);
  assert.ok(c.cheaper_if_accepted.some((o) => o.method === "usdc_base"));
});

test("a method with a hidden exchange markup can't win on its known part", () => {
  const c = comparePaymentMethods(
    { currency: "CHF", accountCurrency: "CHF", region: "CH", methods: [] },
    vendor({ region: "EEA", currency: "EUR", accepts: ["sepa", "card"] }),
    { ...rates, usdPerUnit: 1.15 }
  );
  assert.equal(c.recommended_method, "card");
  assert.equal(c.options.find((o) => o.method === "sepa")?.cost_complete, false);
  assert.equal(c.saving_vs_next_best, null);
  assert.match(c.reason, /SEPA credit transfer would be cheaper if converting your CHF costs you less than 3\.00%/);
});

test("fixed dollar fees are converted into the plan's currency", () => {
  const c = comparePaymentMethods(
    { currency: "EUR", accountCurrency: "EUR", region: "EEA", methods: [] },
    vendor({ region: "US", currency: "EUR", accepts: ["swift"] }),
    { ...rates, usdPerUnit: 1.25 }
  );
  assert.equal(cost(c, "swift"), 32);
});

test("a failed network quote drops USDC instead of inventing a fee", () => {
  const c = comparePaymentMethods(us, vendor({ accepts: ["usdc_base", "us_wire"] }), {
    ...rates,
    usdcTransferUsd: null,
  });
  assert.equal(c.recommended_method, "us_wire");
  assert.equal(c.excluded[0].method, "usdc_base");
});

test("only methods the payer can use are recommended", () => {
  const c = comparePaymentMethods({ ...us, methods: ["us_wire"] }, vendor(), rates);
  assert.equal(c.recommended_method, "us_wire");
  assert.deepEqual(c.excluded.map((e) => e.method), ["card", "ach"]);
});

test("no shared method, or no amount, gives no recommendation", () => {
  assert.equal(comparePaymentMethods(us, vendor({ accepts: [] }), rates).status, "unavailable");
  assert.equal(comparePaymentMethods(us, vendor({ amount: 0 }), rates).status, "unavailable");
});

test("the plan totals costs, and never contains an address to pay", async () => {
  const plan = {
    currency: "USD",
    payer_region: "US",
    payer_methods: ["us_wire", "card"],
    unallocated_remainder: 10,
    decisions: [
      { target: "A", amount: 500, vendor_region: "US", vendor_currency: "USD", vendor_accepts: ["us_wire"], acceptance_basis: "stated" },
      { target: "B", amount: 100, vendor_region: "EEA", vendor_currency: "USD", vendor_accepts: ["card"], acceptance_basis: "stated" },
    ],
  };
  const out = await addPaymentComparisons(plan, async () => rates);
  const summary = out.payment_summary as Record<string, unknown>;
  assert.equal(summary.total_payer_cost, 28);
  assert.equal(summary.fits_unallocated_remainder, false);
  assert.doesNotMatch(JSON.stringify(out), /0x[0-9a-fA-F]{40}/);
});

test("malformed model output and missing rates don't throw", async () => {
  const bad = await addPaymentComparisons(
    { currency: 7, decisions: [{ vendor_accepts: "card", amount: "x" }] },
    async () => rates
  );
  assert.equal(bad.currency, "USD");
  const noRates = await addPaymentComparisons(
    { currency: "XYZ", decisions: [{ amount: 5 }] },
    async () => null
  );
  const summary = noRates.payment_summary as Record<string, unknown>;
  assert.equal(summary.cost_complete, false);
  assert.equal(summary.fits_unallocated_remainder, null);
});

test("USDC cost is only complete for a non-dollar payer who says it holds USDC", () => {
  const payee = vendor({ accepts: ["x402", "usdc_base", "card"] });
  const chf: PayerContext = { currency: "CHF", accountCurrency: "CHF", region: "CH", methods: [] };
  const chfRates = { ...rates, usdPerUnit: 1.15 };
  assert.equal(comparePaymentMethods(chf, payee, chfRates).recommended_method, "card");
  const holds = comparePaymentMethods({ ...chf, methods: ["x402", "usdc_base", "card"] }, payee, chfRates);
  assert.equal(holds.recommended_method, "x402");
});

test("a CHF account paying a EUR invoice is charged for conversion", async () => {
  const out = await addPaymentComparisons(
    {
      currency: "EUR",
      payer_currency: "CHF",
      payer_region: "CH",
      payer_methods: [],
      decisions: [
        { target: "Hetzner", amount: 3000, vendor_region: "EEA", vendor_currency: "EUR", vendor_accepts: ["sepa", "card", "paypal"], acceptance_basis: "assumed" },
      ],
    },
    async () => ({ ...rates, usdPerUnit: 1.15 })
  );
  const { payment } = (out.decisions as { payment: ReturnType<typeof comparePaymentMethods> }[])[0];
  assert.equal(cost(payment, "paypal"), 120);
  assert.equal(cost(payment, "card"), 90);
  assert.equal(payment.options.find((o) => o.method === "sepa")?.cost_complete, false);
  assert.match(payment.reason, /SEPA credit transfer would be cheaper if converting your CHF costs you less than 3\.00%/);
});

test("ledger rows carry the recommendation, and nulls when there is none", async () => {
  const decision = { category: "Design", target: "Freelancer", amount: 800, vendor_region: "EEA", vendor_currency: "USD", vendor_accepts: ["usdc_base", "card"], acceptance_basis: "stated" };
  const plan = { currency: "USD", payer_region: "US", payer_methods: [], decisions: [decision] };
  assert.deepEqual(toDecisionRows(await addPaymentComparisons(plan, async () => rates)), [
    { category: "Design", target: "Freelancer", amount_recommended: 800, currency: "USD", payment_method: "usdc_base", payment_cost: 0.002, payment_cost_complete: true, payment_saving_vs_next_best: 23.998 },
  ]);
  const [row] = toDecisionRows(await addPaymentComparisons(plan, async () => null));
  assert.equal(row.amount_recommended, 800);
  assert.equal(row.payment_method, null);
  assert.equal(row.payment_cost, null);
  assert.deepEqual(toDecisionRows({ decisions: "x" }), []);
});
