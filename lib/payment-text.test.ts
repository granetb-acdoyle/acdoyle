import assert from "node:assert/strict";
import { test } from "node:test";
import { withoutPaymentTalk } from "./payment-text";
import { addPaymentComparisons } from "./watson";

// Text the live model wrote on 2026-12-23 despite being told not to.
const LEAKED_NOTES =
  "Payer already holds USDC natively, so paying on Base involves no FX conversion at all — just network gas (typically a few cents). SWIFT would incur a flat wire fee (often $15-50 from the sending bank) plus a likely correspondent/intermediary bank fee on the EEA receiving side, and if the freelancer's account is EUR-denominated, an FX spread on conversion. Card payment would likely route through a processor charging the freelancer 2-4% in fees. Given the payer holds USDC already, Base is structurally the lowest-cost path with no currency conversion required.";
const LEAKED_ACTION =
  "Pay the Hetzner invoice via SEPA credit transfer in EUR using the IBAN shown on the invoice. If your Swiss bank account is CHF-only, first convert CHF to EUR via a low-margin FX provider (e.g. Wise or Revolut business account) rather than letting your home bank do the conversion, then send the EUR as a SEPA transfer.";

test("fee guesses that leaked live are removed whole, with no fragments", () => {
  assert.equal(withoutPaymentTalk(LEAKED_NOTES), "");
  assert.equal(withoutPaymentTalk(LEAKED_ACTION), "");
});

test("only the payment sentence goes; the rest of the note stays", () => {
  assert.equal(
    withoutPaymentTalk(
      "Assumes 10 seats at $19.99 each. A SWIFT wire costs $15-50. Book before 31 January, e.g. via the vendor's site."
    ),
    "Assumes 10 seats at $19.99 each. Book before 31 January, e.g. via the vendor's site."
  );
});

test("ordinary budget language is left alone", () => {
  for (const text of [
    "Hire a Swift developer for the iOS app.",
    "Improve the landing page conversion rate by 2%.",
    "Buy 200 USDC of API credits.",
    "Pay the $250 registration fee before Friday.",
    "Print 500 business cards and a gift card.",
    "Base salary is excluded. The base plan covers 5 users.",
    "Buy a wireless router and network cables.",
  ]) {
    assert.equal(withoutPaymentTalk(text), text);
  }
});

test("Watson's text fields are cleaned, and an emptied action gets a plain one", async () => {
  const out = await addPaymentComparisons(
    {
      notes: LEAKED_NOTES,
      upsell_rationale: "Monitoring would track SWIFT fees.",
      decisions: [{ target: "Hetzner", amount: 5, action: LEAKED_ACTION }],
    },
    async () => ({ usdcTransferUsd: 0.001, usdPerUnit: 1, asOf: "now" })
  );
  assert.equal(out.notes, "");
  assert.equal(out.upsell_rationale, "");
  assert.equal(
    (out.decisions as { action: string }[])[0].action,
    "Settle this directly with Hetzner."
  );
});
