import assert from "node:assert/strict";
import { test } from "node:test";
import { repairLeakedFields } from "./repair";

const FIELDS = ["recommendation", "rationale", "risk_level", "upsell_tier"];

test("restores fields the model wrote inside another field", () => {
  const fixed = repairLeakedFields(
    {
      recommendation: "Do it.",
      rationale:
        "Because.</rationale>\n<risk_level>low</risk_level>\n<upsell_tier>deep_dive</upsell_tier>\n</consult_moriarty>\n",
    },
    FIELDS
  );
  assert.deepEqual(fixed, {
    recommendation: "Do it.",
    rationale: "Because.",
    risk_level: "low",
    upsell_tier: "deep_dive",
  });
});

test("handles the parameter spelling, and never overwrites a real field", () => {
  const fixed = repairLeakedFields(
    {
      risk_level: "high",
      rationale:
        'Because.</parameter>\n<parameter name="risk_level">low</parameter>\n<parameter name="upsell_tier">none',
    },
    FIELDS
  );
  assert.deepEqual(fixed, {
    risk_level: "high",
    rationale: "Because.",
    upsell_tier: "none",
  });
});

test("leaves clean answers alone, including ones about markup", () => {
  const clean = { rationale: "Close the <div> with </div>.", risk_level: "low" };
  assert.deepEqual(repairLeakedFields(clean, FIELDS), clean);
});
