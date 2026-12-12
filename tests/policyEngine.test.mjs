import assert from "node:assert/strict";
import { evaluateMandate, DEFAULT_MANDATE } from "../src/core/policyEngine.mjs";

const ok = evaluateMandate({
  protocol: "jupiter",
  tradeUsd: 15,
  spentTodayUsd: 20,
  poolLiquidityUsd: 120_000,
  estimatedSlippagePct: 0.4,
  mandate: DEFAULT_MANDATE,
});
assert.equal(ok.approved, true);
assert.equal(ok.decision, "APPROVED");
assert.equal(ok.remainingDailyBudgetUsd, 65);

const blocked = evaluateMandate({
  protocol: "unknown-dex",
  tradeUsd: 50,
  spentTodayUsd: 80,
  poolLiquidityUsd: 10_000,
  estimatedSlippagePct: 3.0,
  isCircularRoute: true,
  mandate: DEFAULT_MANDATE,
});
assert.equal(blocked.approved, false);
assert.equal(blocked.decision, "BLOCKED");
assert.equal(blocked.violations.length, 6);

console.log("All OOBE Capital Agent policy tests passed.");
