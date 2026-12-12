import http from "node:http";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import {
  DEFAULT_MANDATE,
  evaluateMandate,
  getAgentWalletActivity,
  buildSteveCapitalConfig,
} from "./core/policyEngine.mjs";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const PUBLIC_DIR = path.resolve(__dirname, "../public");
const PORT = Number(process.env.PORT || 4177);

const MIME = {
  ".html": "text/html; charset=utf-8",
  ".js": "application/javascript; charset=utf-8",
  ".json": "application/json; charset=utf-8",
};

function sendJson(res, status, data) {
  res.writeHead(status, { "Content-Type": "application/json; charset=utf-8" });
  res.end(JSON.stringify(data));
}

const server = http.createServer(async (req, res) => {
  const url = new URL(req.url, `http://${req.headers.host}`);
  try {
    if (url.pathname === "/api/evaluate") {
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
      return sendJson(res, 200, result);
    }

    if (url.pathname === "/api/wallet") {
      const wallet = url.searchParams.get("address") || "";
      const data = await getAgentWalletActivity(wallet, process.env);
      return sendJson(res, 200, data);
    }

    if (url.pathname === "/api/config") {
      const wallet = url.searchParams.get("address") || "";
      return sendJson(res, 200, buildSteveCapitalConfig({ walletAddress: wallet }));
    }

    const relPath = url.pathname === "/" ? "index.html" : url.pathname.replace(/^\/+/, "");
    const filePath = path.join(PUBLIC_DIR, relPath);
    if (!filePath.startsWith(PUBLIC_DIR) || !fs.existsSync(filePath)) {
      res.writeHead(404, { "Content-Type": "text/plain" });
      return res.end("Not Found");
    }
    res.writeHead(200, { "Content-Type": MIME[path.extname(filePath)] || "application/octet-stream" });
    fs.createReadStream(filePath).pipe(res);
  } catch (err) {
    return sendJson(res, 400, { error: err.message });
  }
});

server.listen(PORT, "127.0.0.1", () => {
  console.log(`OOBE Capital Agent Control Center running at http://127.0.0.1:${PORT}`);
});
