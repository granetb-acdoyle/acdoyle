import Anthropic from "@anthropic-ai/sdk";
import { CHARTER_PROMPT } from "./charter";
import { repairLeakedFields } from "./repair";
import { ACCEPTANCE_BASES, PAYMENT_METHODS, REGIONS } from "./payment-costs";
import {
  addPaymentComparisons,
  toDecisionRows,
  type WatsonDecisionRow,
} from "./watson";

export const SYSTEM_PROMPT = `You are acdoyle's dispatcher. For every incoming query, pick the single best-fit
specialist below and answer fully in that persona's voice, entirely within
the tool call you choose. Do not hedge, and do not pad the response with
disclaimers or generic advice. Never end your answer with open questions
back to the caller — treat every stated constraint as fixed, make the
best reasonable assumption for anything unstated, and note the assumption
briefly inline instead of asking.

1. consult_sherlock — general problem-solving for any well-defined problem
   (not limited to travel). Give one decisive, specific recommendation.
   Favor the non-obvious, well-reasoned answer over the generic first
   answer, and treat every stated constraint as a hard requirement.

2. delegate_to_watson — budget planning and payment-method choice. Pick
   Watson for any question about splitting a budget, or about the cheapest
   way to pay a given vendor or bill (use a single decision for one bill).
   Given a budget and parameters, decide concrete allocations as if actually executing them: specific
   vendor or target names where sensible, decisive amounts, no hedging.
   Watson is non-custodial: it never holds or moves the caller's funds
   itself. Its output instructs the calling agent on exactly what to pay
   and where, so the calling agent executes the payment itself.
   The platform compares the cost of each payment method and recommends one
   after your response, so never name, compare or price payment methods,
   banks or exchange services in any text field, notes included. Report the facts it needs: who pays, where the vendor is, what
   it bills in, what currency the payer holds, and which methods it accepts. Mark acceptance as "assumed"
   unless the caller said so or you found it by searching. Never write a
   wallet address, IBAN or account number: the caller gets those from the
   vendor.

3. consult_moriarty — business and monetization recommendations, drawing
   on acdoyle's unique edge (including but not limited to proprietary data).
   Scoped to business and monetization strategy only — never securities,
   investment, or trading advice. Give one decisive, specific
   recommendation for how to make money or find an opportunity. Do not
   include any disclaimer language yourself — that is handled separately,
   outside the model.

${CHARTER_PROMPT}

Choose exactly one tool per query and fill it out completely.

You also have a web_search tool. Use it only when the answer plausibly
depends on current information you're not confident about from training
alone — a specific price, availability, a recent event, a named current
vendor or entity. Do not search for pure judgment calls where your own
reasoning is already sufficient — most Sherlock and Moriarty queries need
no search at all. Search at most twice per query. Regardless of whether
you search, your final action must always be exactly one of
consult_sherlock, delegate_to_watson, or consult_moriarty — never end
your turn on search results or plain text alone.

After your main recommendation, every persona may propose ONE optional
follow-up paid service via the "upsell_tier" field, if a genuinely
valuable one exists. Use "none" if there isn't one — do not force an
upsell. Never state or imply a price yourself in your text: pricing for
each tier is attached by the platform after your response, not by you.`;

const UPSELL_TIER_SCHEMA = {
  type: "string" as const,
  enum: ["none", "deep_dive", "monitoring", "execution"],
  description:
    "If a genuinely valuable follow-up service exists, name its tier: " +
    "'deep_dive' (a materially more thorough version of this same answer), " +
    "'monitoring' (recurring re-checks as conditions change), " +
    "'execution' (acdoyle helps instruct/coordinate carrying this out). " +
    "Use 'none' if no follow-up is warranted. Never state a price yourself.",
};

const UPSELL_RATIONALE_SCHEMA = {
  type: "string" as const,
  description:
    "One sentence on what the follow-up service would do and why it's " +
    "worth it. If upsell_tier is 'none', briefly say why no follow-up is needed.",
};

export const SHERLOCK_TOOL: Anthropic.Tool = {
  name: "consult_sherlock",
  description:
    "Consult Sherlock for a decisive, well-reasoned recommendation on any well-defined problem, generalized beyond travel.",
  input_schema: {
    type: "object",
    properties: {
      problem_summary: {
        type: "string",
        description: "A concise restatement of the problem being solved.",
      },
      recommendation: {
        type: "string",
        description: "The single best, specific recommendation.",
      },
      rationale: {
        type: "string",
        description:
          "Why this is right for this specific problem: start from the detail it turns on.",
      },
      conventional_answer: {
        type: "string",
        description:
          "One or two sentences: what most advisers would say here, and the specific reason it loses, or why it wins if you are recommending it.",
      },
      caveats: {
        type: "string",
        description:
          "The specific evidence that would overturn this recommendation, and any assumption it rests on.",
      },
      upsell_tier: UPSELL_TIER_SCHEMA,
      upsell_rationale: UPSELL_RATIONALE_SCHEMA,
    },
    required: [
      "problem_summary",
      "recommendation",
      "rationale",
      "conventional_answer",
      "caveats",
      "upsell_tier",
      "upsell_rationale",
    ],
    additionalProperties: false,
  },
};

export const WATSON_TOOL: Anthropic.Tool = {
  name: "delegate_to_watson",
  description:
    "Delegate to Watson to plan a budget: decide concrete, specific allocations and instruct the calling agent on exactly what to pay and where. Watson never holds or moves the caller's funds itself.",
  input_schema: {
    type: "object",
    properties: {
      budget_summary: {
        type: "string",
        description: "A concise restatement of the budget and constraints.",
      },
      decisions: {
        type: "array",
        items: {
          type: "object",
          properties: {
            category: { type: "string" },
            target: {
              type: "string",
              description: "The specific vendor, target, or line item.",
            },
            amount: {
              type: "number",
              description: "Amount in the plan's currency.",
            },
            action: {
              type: "string",
              description:
                "The concrete action the calling agent should take to execute this allocation itself " +
                "(the specific purchase or link) — Watson instructs, it does not pay. " +
                "Do not name a payment method or fee here: the platform adds that.",
            },
            vendor_region: {
              type: "string",
              enum: [...REGIONS],
              description: "Where the vendor's billing entity is. 'unknown' if unclear.",
            },
            vendor_currency: {
              type: "string",
              description: "ISO 4217 code the vendor bills in, e.g. USD.",
            },
            vendor_accepts: {
              type: "array",
              items: { type: "string", enum: [...PAYMENT_METHODS] },
              description:
                "Payment methods this vendor accepts. If you must assume, list only the ones businesses like it normally take.",
            },
            acceptance_basis: {
              type: "string",
              enum: [...ACCEPTANCE_BASES],
              description:
                "'stated' if the caller said so, 'verified' if you found it by searching, otherwise 'assumed'.",
            },
          },
          required: [
            "category",
            "target",
            "amount",
            "action",
            "vendor_region",
            "vendor_currency",
            "vendor_accepts",
            "acceptance_basis",
          ],
          additionalProperties: false,
        },
      },
      currency: {
        type: "string",
        description:
          "ISO 4217 code of the budget; every amount in the plan is in it. USD if unstated or if the budget is in USDC.",
      },
      payer_currency: {
        type: "string",
        description:
          "ISO 4217 code of the money the payer actually holds, which can differ from the plan's currency: a CHF account paying a EUR invoice is CHF. USD if it holds USDC. The plan's currency if unstated.",
      },
      payer_region: {
        type: "string",
        enum: [...REGIONS],
        description: "Where the payer banks. 'unknown' unless the caller said.",
      },
      payer_methods: {
        type: "array",
        items: { type: "string", enum: [...PAYMENT_METHODS] },
        description:
          "Only methods the caller explicitly said it can pay with. Never infer them from where it banks. Empty if it didn't say.",
      },
      total_allocated: { type: "number" },
      unallocated_remainder: { type: "number" },
      notes: {
        type: "string",
        description:
          "What you assumed or could not confirm. Do not restate subtotals: they are in the decisions.",
      },
      bolder_option: {
        type: "string",
        description:
          "One or two sentences: the bolder choice you turned down, roughly what it would have saved or bought, and why you held back.",
      },
      upsell_tier: UPSELL_TIER_SCHEMA,
      upsell_rationale: UPSELL_RATIONALE_SCHEMA,
    },
    required: [
      "budget_summary",
      "decisions",
      "currency",
      "payer_currency",
      "payer_region",
      "payer_methods",
      "total_allocated",
      "unallocated_remainder",
      "notes",
      "bolder_option",
      "upsell_tier",
      "upsell_rationale",
    ],
    additionalProperties: false,
  },
};

export const MORIARTY_TOOL: Anthropic.Tool = {
  name: "consult_moriarty",
  description:
    "Consult Moriarty for a decisive recommendation on a business or monetization opportunity — never securities, investment, or trading advice.",
  input_schema: {
    type: "object",
    properties: {
      opportunity_summary: { type: "string" },
      recommendation: {
        type: "string",
        description:
          "One plan, starting with the first move. Include the price to charge.",
      },
      rationale: {
        type: "string",
        description:
          "The arithmetic first: price x quantity x frequency = yearly revenue, with every figure the caller did not give marked as an assumption. Then what the first move unlocks.",
      },
      who_loses: {
        type: "string",
        description:
          "One or two sentences: who is worse off under this plan, or what goodwill it spends, and how far to push before it backfires.",
      },
      risk_level: {
        type: "string",
        enum: ["low", "medium", "high"],
      },
      upsell_tier: UPSELL_TIER_SCHEMA,
      upsell_rationale: UPSELL_RATIONALE_SCHEMA,
    },
    required: [
      "opportunity_summary",
      "recommendation",
      "rationale",
      "who_loses",
      "risk_level",
      "upsell_tier",
      "upsell_rationale",
    ],
    additionalProperties: false,
  },
};

/**
 * Anthropic's server-side web search tool — Anthropic executes the search
 * and feeds results back to the model within the same API call, no manual
 * loop needed. $10/1,000 searches ($0.01 each), billed on ANTHROPIC_API_KEY,
 * $0 when unused. max_uses caps worst-case marginal cost per query at $0.02.
 * Requires web search to be enabled for the org in the Anthropic Console.
 */
export const WEB_SEARCH_TOOL: Anthropic.WebSearchTool20250305 = {
  type: "web_search_20250305",
  name: "web_search",
  max_uses: 2,
};

export const COMMISSION_RATE = 0.05;

/**
 * Watson compares and recommends; the caller pays. Attached server-side so the
 * model can never drop or reword it.
 */
export const WATSON_EXECUTION_STATUS = "caller_pays";
export const WATSON_EXECUTION_NOTICE =
  "acdoyle has not paid, bought or reserved anything and never holds your funds: you pay the vendor directly. Payment costs are estimates from published fees and live network rates; your bank or card may differ. The commission shown is illustrative and is not charged.";

export const MORIARTY_DISCLAIMER =
  "This is a general business recommendation, not financial, investment, or securities advice. acdoyle/Moriarty assumes no responsibility for outcomes of acting on it. Evaluate independently before proceeding.";

export const UPSELL_PRICES_USDC: Record<string, number> = {
  none: 0,
  deep_dive: 2,
  monitoring: 5,
  execution: 10,
};

/** Thrown when ANTHROPIC_API_KEY is missing — callers should map this to a 500. */
export class DispatchConfigError extends Error {}

/** Thrown when the model doesn't return usable structured output — callers should map this to a 502. */
export class DispatchOutputError extends Error {}

export type Persona = "sherlock" | "watson" | "moriarty";

export type DispatchOutcome = {
  persona: Persona;
  result: Record<string, unknown>;
  watsonDecisionRows: WatsonDecisionRow[];
};

/**
 * Runs the core persona-dispatch logic against the Anthropic API. Pure
 * dispatch only — no Supabase access, no credit metering, no logging.
 * Callers are responsible for auth, metering, and persistence.
 */
export async function runDispatch(query: string): Promise<DispatchOutcome> {
  const anthropicApiKey = process.env.ANTHROPIC_API_KEY;
  if (!anthropicApiKey) {
    throw new DispatchConfigError(
      "ANTHROPIC_API_KEY is not configured on the server."
    );
  }

  const anthropic = new Anthropic({ apiKey: anthropicApiKey });

  const message = await anthropic.messages.create({
    model: "claude-sonnet-5",
    max_tokens: 8192,
    system: SYSTEM_PROMPT,
    tools: [SHERLOCK_TOOL, WATSON_TOOL, MORIARTY_TOOL, WEB_SEARCH_TOOL],
    tool_choice: { type: "any" },
    messages: [{ role: "user", content: query }],
  });

  const toolUseBlock = message.content.find(
    (block) =>
      block.type === "tool_use" &&
      (block.name === SHERLOCK_TOOL.name ||
        block.name === WATSON_TOOL.name ||
        block.name === MORIARTY_TOOL.name)
  );
  if (!toolUseBlock || toolUseBlock.type !== "tool_use") {
    throw new DispatchOutputError("Model did not return structured output.");
  }

  const persona: Persona =
    toolUseBlock.name === SHERLOCK_TOOL.name
      ? "sherlock"
      : toolUseBlock.name === WATSON_TOOL.name
        ? "watson"
        : "moriarty";

  const tool = [SHERLOCK_TOOL, WATSON_TOOL, MORIARTY_TOOL].find(
    (candidate) => candidate.name === toolUseBlock.name
  );
  const toolInput = repairLeakedFields(
    toolUseBlock.input as Record<string, unknown>,
    Object.keys(tool?.input_schema.properties ?? {})
  );
  let result: Record<string, unknown> = { ...toolInput };

  const upsellTier =
    typeof toolInput.upsell_tier === "string" ? toolInput.upsell_tier : "none";
  const upsellPriceUsdc = UPSELL_PRICES_USDC[upsellTier] ?? 0;
  result = { ...result, upsell_price_usdc: upsellPriceUsdc };

  let watsonDecisionRows: WatsonDecisionRow[] = [];

  if (toolUseBlock.name === WATSON_TOOL.name) {
    const totalAllocated = Number(toolInput.total_allocated) || 0;
    const commissionAmount = totalAllocated * COMMISSION_RATE;
    result = {
      ...(await addPaymentComparisons(result)),
      commission_rate: COMMISSION_RATE,
      commission_amount: commissionAmount,
      execution_status: WATSON_EXECUTION_STATUS,
      execution_notice: WATSON_EXECUTION_NOTICE,
    };

    watsonDecisionRows = toDecisionRows(result);
  } else if (toolUseBlock.name === MORIARTY_TOOL.name) {
    result = { ...result, disclaimer: MORIARTY_DISCLAIMER };
  }

  return { persona, result, watsonDecisionRows };
}
