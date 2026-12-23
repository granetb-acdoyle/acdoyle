import { createHash, randomBytes, randomUUID, timingSafeEqual } from "node:crypto";
import type { WatsonDecisionRow } from "./watson";

type Json = Record<string, unknown>;

export type LedgerRow = WatsonDecisionRow & {
  id: string;
  api_key_id: string | null;
  confirm_token_hash: string | null;
};

export function hashSecret(secret: string): string {
  return createHash("sha256").update(secret).digest("hex");
}

/** True only when the code matches the stored hash. */
export function tokenMatches(token: string, storedHash: string | null): boolean {
  if (!storedHash) return false;
  const given = Buffer.from(hashSecret(token), "hex");
  const stored = Buffer.from(storedHash, "hex");
  return given.length === stored.length && timingSafeEqual(given, stored);
}

/**
 * Saves Watson's decisions and returns the answer with a decision_id on each
 * one, plus how to report what was really paid. A caller with an API key
 * confirms with that key. An x402 caller has none, so it gets a code; only the
 * code's hash is stored.
 *
 * If saving fails, the answer goes out unchanged: the caller paid for it, and
 * an id that isn't in the ledger would be worse than none.
 */
export async function recordDecisions(
  result: Json,
  rows: WatsonDecisionRow[],
  apiKeyId: string | null,
  insert: (rows: LedgerRow[]) => PromiseLike<{ error: unknown }>
): Promise<Json> {
  if (rows.length === 0) return result;

  const token = apiKeyId ? null : randomBytes(32).toString("base64url");
  const ledgerRows = rows.map((row) => ({
    ...row,
    id: randomUUID(),
    api_key_id: apiKeyId,
    confirm_token_hash: token && hashSecret(token),
  }));

  try {
    const { error } = await insert(ledgerRows);
    if (error) throw error;
  } catch (error) {
    console.error("Failed to insert watson_decisions:", error);
    return result;
  }

  return {
    ...result,
    decisions: (result.decisions as Json[]).map((decision, index) => ({
      decision_id: ledgerRows[index].id,
      ...decision,
    })),
    confirmation: {
      purpose:
        "Optional. Report what you really paid for a decision, so savings are measured rather than estimated.",
      endpoint: "POST https://acdoyle.dev/api/watson/confirm",
      body: {
        decision_id: "from the decision",
        actual_amount_paid: "total you paid, fees included, in the plan's currency",
        ...(token ? { confirm_token: token } : {}),
      },
      auth: token
        ? "Send confirm_token in the body. It works once per decision and is shown only here."
        : "Send the x-api-key header you used for this call.",
    },
  };
}
