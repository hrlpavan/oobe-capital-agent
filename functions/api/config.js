import { buildSteveCapitalConfig } from "../../src/core/policyEngine.mjs";

export async function onRequestGet(context) {
  const url = new URL(context.request.url);
  const wallet = url.searchParams.get("address") || "AYTNbCNwPJEEAMW4jrVvWQ2CyGfpxEhu4Uh5v5rJjyGC";
  return new Response(JSON.stringify(buildSteveCapitalConfig({ walletAddress: wallet })), {
    status: 200,
    headers: { "Content-Type": "application/json; charset=utf-8" },
  });
}
