import { getAgentWalletActivity } from "../../src/core/policyEngine.mjs";

export async function onRequestGet(context) {
  const url = new URL(context.request.url);
  try {
    const data = await getAgentWalletActivity(url.searchParams.get("address") || "", context.env || {});
    return new Response(JSON.stringify(data), {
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
