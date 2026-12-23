import assert from "node:assert/strict";
import { test } from "node:test";
import { hashSecret, recordDecisions, tokenMatches, type LedgerRow } from "./confirmations";
import type { WatsonDecisionRow } from "./watson";

const row = (target: string): WatsonDecisionRow => ({
  category: "c",
  target,
  amount_recommended: 1,
  currency: "USD",
  payment_method: "ach",
  payment_cost: 0,
  payment_cost_complete: true,
  payment_saving_vs_next_best: null,
});
const plan = { decisions: [{ target: "A" }, { target: "B" }] };
const rows = [row("A"), row("B")];

type Answer = {
  decisions: { decision_id?: string; target: string }[];
  confirmation?: { body: { confirm_token?: string } };
};
async function run(apiKeyId: string | null, error: unknown = null) {
  let saved: LedgerRow[] = [];
  const answer = (await recordDecisions(plan, rows, apiKeyId, async (r) => {
    saved = r;
    return { error };
  })) as Answer;
  return { answer, saved };
}

test("with an API key: ids match the saved rows and no code is issued", async () => {
  const { answer, saved } = await run("key-1");
  assert.deepEqual(answer.decisions.map((d) => d.decision_id), saved.map((r) => r.id));
  assert.deepEqual(saved.map((r) => r.target), ["A", "B"]);
  assert.ok(saved.every((r) => r.api_key_id === "key-1" && r.confirm_token_hash === null));
  assert.equal(answer.confirmation?.body.confirm_token, undefined);
});

test("over x402: a code is returned once and only its hash is saved", async () => {
  const { answer, saved } = await run(null);
  const token = answer.confirmation?.body.confirm_token as string;
  assert.ok(token.length >= 43);
  assert.ok(!JSON.stringify(saved).includes(token));
  assert.ok(saved.every((r) => r.api_key_id === null && tokenMatches(token, r.confirm_token_hash)));
  assert.notEqual(token, (await run(null)).answer.confirmation?.body.confirm_token);
});

test("wrong or missing codes never match", () => {
  assert.equal(tokenMatches("a", hashSecret("b")), false);
  assert.equal(tokenMatches("a", null), false);
  assert.equal(tokenMatches("", ""), false);
});

test("if saving fails, the paid answer still goes out, without ids", async () => {
  const { answer } = await run(null, new Error("db down"));
  assert.deepEqual(answer, plan);
});
