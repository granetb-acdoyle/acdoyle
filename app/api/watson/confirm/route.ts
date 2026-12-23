import { hashSecret, tokenMatches } from "@/lib/confirmations";
import { supabase } from "@/lib/supabase";

// Placeholder — % of realized savings vs. market baseline, needs real
// calibration once a pilot category exists.
const SAVINGS_COMMISSION_RATE = 0.3;

const UUID = /^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i;

export async function POST(request: Request) {
  let body: Record<string, unknown>;

  try {
    body = await request.json();
  } catch {
    return Response.json(
      { error: "Request body must be valid JSON." },
      { status: 400 }
    );
  }

  const decisionId = body?.decision_id;
  const actualAmountPaid = body?.actual_amount_paid;
  const marketBaselineAmount = body?.market_baseline_amount;
  const confirmToken = body?.confirm_token;

  if (typeof decisionId !== "string" || !UUID.test(decisionId)) {
    return Response.json(
      { error: "Field \"decision_id\" is required and must be the id from Watson's answer." },
      { status: 400 }
    );
  }
  if (
    typeof actualAmountPaid !== "number" ||
    !Number.isFinite(actualAmountPaid) ||
    actualAmountPaid < 0
  ) {
    return Response.json(
      {
        error:
          "Field \"actual_amount_paid\" is required and must be a non-negative number.",
      },
      { status: 400 }
    );
  }

  const providedKey = request.headers.get("x-api-key");
  const hasToken = typeof confirmToken === "string" && confirmToken.length > 0;
  if (!providedKey && !hasToken) {
    return Response.json(
      {
        error:
          "Send the \"x-api-key\" header, or \"confirm_token\" in the body if you paid over x402.",
      },
      { status: 401 }
    );
  }

  let apiKeyId: string | null = null;
  if (providedKey) {
    const { data: apiKeyRow, error: apiKeyLookupError } = await supabase
      .from("api_keys")
      .select("id")
      .eq("key_hash", hashSecret(providedKey))
      .maybeSingle();

    if (apiKeyLookupError) {
      return Response.json(
        { error: `Failed to validate API key: ${apiKeyLookupError.message}` },
        { status: 500 }
      );
    }
    if (!apiKeyRow) {
      return Response.json({ error: "Invalid API key." }, { status: 401 });
    }
    apiKeyId = apiKeyRow.id;
  }

  const { data: decisionRow, error: decisionLookupError } = await supabase
    .from("watson_decisions")
    .select("id, api_key_id, confirm_token_hash")
    .eq("id", decisionId)
    .maybeSingle();

  if (decisionLookupError) {
    return Response.json(
      { error: `Failed to look up decision: ${decisionLookupError.message}` },
      { status: 500 }
    );
  }
  const ownsByKey = apiKeyId !== null && decisionRow?.api_key_id === apiKeyId;
  const ownsByToken =
    hasToken && tokenMatches(confirmToken, decisionRow?.confirm_token_hash ?? null);
  if (!decisionRow || (!ownsByKey && !ownsByToken)) {
    return Response.json(
      { error: "Decision not found for these credentials." },
      { status: 404 }
    );
  }

  const baseline =
    typeof marketBaselineAmount === "number" &&
    Number.isFinite(marketBaselineAmount)
      ? marketBaselineAmount
      : null;
  const commissionOwed =
    baseline !== null
      ? Math.max(0, baseline - actualAmountPaid) * SAVINGS_COMMISSION_RATE
      : null;

  const update = supabase
    .from("watson_decisions")
    .update({
      status: "confirmed",
      actual_amount_paid: actualAmountPaid,
      market_baseline_amount: baseline,
      commission_owed: commissionOwed,
      confirmed_at: new Date().toISOString(),
    })
    .eq("id", decisionId);
  // A code works once. Checked in the same statement as the write, so two
  // simultaneous requests can't both succeed.
  const { data: updated, error: updateError } = await (
    ownsByKey ? update : update.eq("status", "recommended")
  ).select("id");

  if (updateError) {
    return Response.json(
      { error: `Failed to update decision: ${updateError.message}` },
      { status: 500 }
    );
  }

  if (!updated?.length) {
    return Response.json(
      { error: "This decision was already confirmed." },
      { status: 409 }
    );
  }

  return Response.json({
    decision_id: decisionId,
    status: "confirmed",
    actual_amount_paid: actualAmountPaid,
    market_baseline_amount: baseline,
    commission_owed: commissionOwed,
    commission_charged: false,
  });
}
