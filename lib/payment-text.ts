/**
 * Keeps payment advice out of the model's own words.
 *
 * Fees and method choice are computed on the server (payment-costs.ts). The
 * prompt tells the model to leave them alone, but it doesn't always, and a
 * guessed fee next to a computed one contradicts it. So any sentence about how
 * to pay is dropped here, whatever the model does.
 */
const PAYMENT_TALK = [
  // Methods. SWIFT, ACH and SEPA are case-sensitive: Swift is also a language.
  "\\b(?:SWIFT|ACH|SEPA|FX|IBAN)\\b",
  "\\b[xX]402\\b",
  "\\b[Pp]ay[Pp]al\\b",
  "\\b(?:[Oo]n|[Vv]ia|[Uu]sing) (?:the )?Base\\b",
  "\\bBase (?:network|transfer|mainnet)\\b",
  "\\b[Ss]tablecoins?\\b",
  // "200 USDC" is an amount; "pay in USDC" is a method.
  "(?<!\\d ?)\\bUSDC\\b",
  "\\b(?:[Cc]redit|[Dd]ebit) cards?\\b",
  "\\b[Cc]ard (?:payments?|networks?|fees?|processors?|options?|issuers?|surcharges?)\\b",
  "\\b(?:by|via|or|and|with) card\\b",
  "\\b(?:[Bb]ank|[Ww]ire|[Cc]redit) transfers?\\b",
  "\\b[Ww]ir(?:e|es|ing) (?:fees?|costs?|charges?|the (?:money|funds|amount))\\b",
  // Providers.
  "\\b(?:Wise|Revolut|Stripe|Venmo|Zelle|Western Union)\\b",
  // Costs of moving or converting money.
  "\\b(?:[Tt]ransfer|[Tt]ransaction|[Pp]rocessing|[Nn]etwork|[Gg]as|[Cc]onversion|[Cc]orrespondent|[Ii]ntermediary)(?:[- ]bank)? (?:fees?|costs?|charges?)\\b",
  "\\b[Nn]etwork gas\\b",
  "\\b[Ee]xchange[- ]rates?\\b",
  "\\b(?:[Cc]urrency|[Ff]oreign) (?:conversion|exchange|transaction)\\b",
  "\\b[Pp]ayment methods?\\b",
];
const PAYMENT_PATTERN = new RegExp(PAYMENT_TALK.join("|"));

const ABBREVIATION = /(?:\b(?:e\.g|i\.e|etc|vs|approx|incl|Inc|Ltd|Co|No)\.)$/;

function sentences(text: string): string[] {
  const out: string[] = [];
  for (const part of text.split(/([.!?](?:["')\]])?\s+|\n+)/)) {
    const previous = out[out.length - 1];
    const isSeparator = /^(?:[.!?]["')\]]?\s+|\n+)$/.test(part);
    if (previous !== undefined && (isSeparator || ABBREVIATION.test(previous.trimEnd()))) {
      out[out.length - 1] = previous + part;
    } else if (part) {
      out.push(part);
    }
  }
  return out;
}

/** Drops every sentence about how to pay. May return an empty string. */
export function withoutPaymentTalk(value: unknown): string {
  if (typeof value !== "string") return "";
  return sentences(value)
    .filter((sentence) => !PAYMENT_PATTERN.test(sentence))
    .join("")
    .trim();
}
