#!/usr/bin/env node
import readline from "node:readline";
import {
  DEFAULT_MANDATE,
  evaluateMandate,
  getAgentWalletActivity,
  buildSteveCapitalConfig,
} from "./core/policyEngine.mjs";

const TOOLS = [
  {
    name: "evaluate_capital_mandate",
    description: "Evaluate a proposed Solana swap/route/yield action against Steve Capital spending limits and risk guardrails.",
    inputSchema: {
      type: "object",
      properties: {
        action: { type: "string" },
        protocol: { type: "string" },
        tradeUsd: { type: "number" },
        spentTodayUsd: { type: "number" },
        poolLiquidityUsd: { type: "number" },
        estimatedSlippagePct: { type: "number" },
        isCircularRoute: { type: "boolean" },
      },
      required: ["protocol", "tradeUsd"],
    },
  },
  {
    name: "check_wallet_guardrails",
    description: "Inspect an OOBE / Steve Capital Solana agent wallet balance and recent mainnet transaction signatures.",
    inputSchema: {
      type: "object",
      properties: { walletAddress: { type: "string" } },
      required: ["walletAddress"],
    },
  },
  {
    name: "generate_steve_capital_config",
    description: "Generate a Steve Capital mandate JSON blueprint and submission post template.",
    inputSchema: {
      type: "object",
      properties: { walletAddress: { type: "string" } },
    },
  },
];

function respond(id, result) {
  process.stdout.write(JSON.stringify({ jsonrpc: "2.0", id, result }) + "\n");
}

function respondError(id, code, message) {
  process.stdout.write(JSON.stringify({ jsonrpc: "2.0", id, error: { code, message } }) + "\n");
}

const rl = readline.createInterface({ input: process.stdin, crlfDelay: Infinity });
rl.on("line", async (line) => {
  if (!line.trim()) return;
  let req;
  try {
    req = JSON.parse(line);
  } catch {
    return;
  }

  const { id, method, params } = req;
  try {
    if (method === "initialize") {
      return respond(id, {
        protocolVersion: "2024-11-05",
        capabilities: { tools: {} },
        serverInfo: { name: "oobe-capital-agent", version: "1.0.0" },
      });
    }
    if (method === "notifications/initialized") return;
    if (method === "tools/list") return respond(id, { tools: TOOLS });
    if (method === "tools/call") {
      const name = params?.name;
      const args = params?.arguments || {};
      let out;
      if (name === "evaluate_capital_mandate") {
        out = evaluateMandate({ ...args, mandate: DEFAULT_MANDATE });
      } else if (name === "check_wallet_guardrails") {
        out = await getAgentWalletActivity(args.walletAddress, process.env);
      } else if (name === "generate_steve_capital_config") {
        out = buildSteveCapitalConfig({ walletAddress: args.walletAddress });
      } else {
        return respondError(id, -32601, `Unknown tool: ${name}`);
      }
      return respond(id, { content: [{ type: "text", text: JSON.stringify(out, null, 2) }] });
    }
    return respondError(id, -32601, `Method not found: ${method}`);
  } catch (err) {
    return respondError(id, -32000, err.message);
  }
});
