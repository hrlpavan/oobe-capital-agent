import { DEFAULT_MANDATE, evaluateMandate } from "../../src/core/policyEngine.mjs";

export async function onRequestGet(context) {
  const url = new URL(context.request.url);
  try {
    const result = evaluateMandate({
      action: url.searchParams.get("action") || "swap",
      protocol: url.searchParams.get("protocol") || "jupiter",
      tradeUsd: Number(url.searchParams.get("tradeUsd") || 15),
      spentTodayUsd: Number(url.searchParams.get("spentTodayUsd") || 0),
      poolLiquidityUsd: Number(url.searchParams.get("liquidityUsd") || 100000),
      estimatedSlippagePct: Number(url.searchParams.get("slippagePct") || 0.3),
      isCircularRoute: url.searchParams.get("circular") === "true",
      mandate: {
        ...DEFAULT_MANDATE,
        maxTradeUsd: Number(url.searchParams.get("maxTradeUsd") || DEFAULT_MANDATE.maxTradeUsd),
        dailySpendCapUsd: Number(url.searchParams.get("dailyCapUsd") || DEFAULT_MANDATE.dailySpendCapUsd),
      },
    });
    return new Response(JSON.stringify(result), {
      status: 200,
      headers: { "Content-Type": "application/json; charset=utf-8" },
    });
  } catch (err) {
    return new Response(JSON.stringify({ error: err.message }), {
      status: 400,
      headers: { "Content-Type": "application/json; charset=utf-8" },
    });
  }
}
