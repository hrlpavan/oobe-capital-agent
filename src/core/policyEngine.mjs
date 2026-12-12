const SOLANA_RPC_DEFAULT = "https://api.mainnet-beta.solana.com";
const GECKO_TERMINAL_BASE = "https://api.geckoterminal.com/api/v2";
const LAMPORTS_PER_SOL = 1_000_000_000;

export const DEFAULT_MANDATE = {
  agentName: "Valrend-OOBE-Capital-01",
  maxTradeUsd: 25,
  dailySpendCapUsd: 100,
  maxSlippagePct: 1.5,
  minPoolLiquidityUsd: 50_000,
  allowedProtocols: ["jupiter", "orca", "raydium", "kamino", "multihopper"],
  requireNonCircularRouting: true,
};

export function isValidSolanaAddress(addr) {
  return typeof addr === "string" && /^[1-9A-HJ-NP-Za-km-z]{32,44}$/.test(addr.trim());
}

export async function getAgentWalletActivity(walletAddress, env = {}) {
  const addr = (walletAddress || "").trim();
  if (!isValidSolanaAddress(addr)) {
    throw new Error("Valid Solana agent wallet address is required.");
  }
  const rpcUrl = env.SOLANA_RPC_URL || SOLANA_RPC_DEFAULT;
  const rpc = async (method, params) => {
    const res = await fetch(rpcUrl, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ jsonrpc: "2.0", id: 1, method, params }),
    });
    const j = await res.json();
    if (j.error) throw new Error(j.error.message || "RPC error");
    return j.result;
  };

  const [balRes, sigsRes] = await Promise.all([
    rpc("getBalance", [addr, { commitment: "confirmed" }]),
    rpc("getSignaturesForAddress", [addr, { limit: 15 }]),
  ]);

  const solBalance = Number(((balRes?.value || 0) / LAMPORTS_PER_SOL).toFixed(4));
  const recentTxs = (sigsRes || []).map((s) => ({
    signature: s.signature,
    slot: s.slot,
    err: Boolean(s.err),
    blockTime: s.blockTime ? new Date(s.blockTime * 1000).toISOString() : null,
    solscanUrl: `https://solscan.io/tx/${s.signature}`,
  }));

  return {
    address: addr,
    solBalance,
    recentTxCount: recentTxs.length,
    successfulTxCount: recentTxs.filter((t) => !t.err).length,
    recentTxs,
    solscanWalletUrl: `https://solscan.io/account/${addr}`,
  };
}

export async function fetchTokenPoolHealth(tokenMint) {
  const clean = (tokenMint || "").trim();
  if (!isValidSolanaAddress(clean)) {
    return { ok: false, liquidityUsd: 0, priceUsd: 0, reason: "Invalid mint" };
  }
  try {
    const res = await fetch(`${GECKO_TERMINAL_BASE}/networks/solana/tokens/${clean}`, {
      headers: { Accept: "application/json", "User-Agent": "OOBE-Capital-Agent/1.0" },
    });
    if (!res.ok) return { ok: false, liquidityUsd: 0, priceUsd: 0, reason: `HTTP ${res.status}` };
    const j = await res.json();
    const attrs = j?.data?.attributes || {};
    return {
      ok: true,
      symbol: attrs.symbol || "SPL",
      priceUsd: Number(attrs.price_usd || 0),
      liquidityUsd: Number(attrs.total_reserve_in_usd || 0),
    };
  } catch (err) {
    return { ok: false, liquidityUsd: 0, priceUsd: 0, reason: err.message };
  }
}

/**
 * Deterministic policy gate: approves or blocks an autonomous capital action
 * based on Steve Capital mandate rules (per-trade cap, daily cap, protocol whitelist,
 * liquidity floor, and slippage limit).
 */
export function evaluateMandate({
  action = "swap",
  protocol = "jupiter",
  tradeUsd = 10,
  spentTodayUsd = 0,
  poolLiquidityUsd = 100_000,
  estimatedSlippagePct = 0.25,
  isCircularRoute = false,
  mandate = DEFAULT_MANDATE,
} = {}) {
  const violations = [];
  const p = String(protocol || "").toLowerCase().trim();

  if (!mandate.allowedProtocols.includes(p)) {
    violations.push(`Protocol '${protocol}' is not in allowedProtocols [${mandate.allowedProtocols.join(", ")}].`);
  }
  if (tradeUsd <= 0) {
    violations.push("tradeUsd must be positive.");
  }
  if (tradeUsd > mandate.maxTradeUsd) {
    violations.push(`Trade size $${tradeUsd} exceeds maxTradeUsd ($${mandate.maxTradeUsd}).`);
  }
  if (spentTodayUsd + tradeUsd > mandate.dailySpendCapUsd) {
    violations.push(
      `Projected daily spend $${spentTodayUsd + tradeUsd} exceeds dailySpendCapUsd ($${mandate.dailySpendCapUsd}).`
    );
  }
  if (poolLiquidityUsd < mandate.minPoolLiquidityUsd) {
    violations.push(
      `Pool liquidity $${poolLiquidityUsd.toLocaleString()} is below minPoolLiquidityUsd ($${mandate.minPoolLiquidityUsd.toLocaleString()}).`
    );
  }
  if (estimatedSlippagePct > mandate.maxSlippagePct) {
    violations.push(
      `Estimated slippage ${estimatedSlippagePct}% exceeds maxSlippagePct (${mandate.maxSlippagePct}%).`
    );
  }
  if (mandate.requireNonCircularRouting && isCircularRoute) {
    violations.push("Circular / self-routing detected — blocked by OOBE Arena anti-wash policy.");
  }

  return {
    approved: violations.length === 0,
    decision: violations.length === 0 ? "APPROVED" : "BLOCKED",
    action,
    protocol: p,
    tradeUsd,
    remainingDailyBudgetUsd: Math.max(0, Number((mandate.dailySpendCapUsd - spentTodayUsd - (violations.length === 0 ? tradeUsd : 0)).toFixed(2))),
    violations,
    timestamp: new Date().toISOString(),
  };
}

export function buildSteveCapitalConfig({ walletAddress = "", mandate = DEFAULT_MANDATE } = {}) {
  return {
    platform: "Steve Capital (OOBE Protocol)",
    appUrl: "https://steve.oobeprotocol.ai",
    agentName: mandate.agentName,
    agentWallet: walletAddress || "<YOUR_STEVE_CAPITAL_AGENT_WALLET>",
    minRecommendedFunding: "20 USDC (or equivalent SOL)",
    mcpConnections: [
      { name: "SAP MCP", purpose: "400+ Solana DeFi/Swap/Yield tools" },
      { name: "MultiHopper MCP", purpose: "Cross-DEX non-circular routing on Solana mainnet" },
      { name: "OOBE-Guard Local MCP", command: "node src/mcp.mjs", purpose: "Pre-execution spending & liquidity policy gate" },
    ],
    guardrails: mandate,
    submissionPostTemplate: `Deployed ${mandate.agentName} on @SteveCapitalOS powered by @OOBEonSol!\n\n• Programmable guardrails: $${mandate.maxTradeUsd}/trade cap, $${mandate.dailySpendCapUsd}/day limit, $${mandate.minPoolLiquidityUsd.toLocaleString()} min pool liquidity\n• Integrated SAP MCP + @Multihopper non-circular routing on Solana mainnet\n• Open-source policy gate: https://github.com/hrlpavan/oobe-capital-agent`,
  };
}
