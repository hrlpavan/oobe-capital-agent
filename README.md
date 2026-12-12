# OOBE-Guard — Autonomous Solana Capital Agent & Steve Capital Policy Gate

**OOBE-Guard** is a policy-gated autonomous Solana capital agent and MCP server designed for **Steve Capital (OOBE Protocol)**, **SAP MCP**, and **MultiHopper MCP**.

## Features
- **Deterministic Risk Guardrails (`src/core/policyEngine.mjs`)**: Enforces per-trade USD caps, daily spending budgets, protocol whitelists (`jupiter`, `orca`, `raydium`, `kamino`, `multihopper`), minimum pool liquidity floors, slippage limits, and anti-wash non-circular routing checks.
- **MCP Server (`src/mcp.mjs`)**: Exposes `evaluate_capital_mandate`, `check_wallet_guardrails`, and `generate_steve_capital_config` for integration in Steve Capital's MCP Workspace.
- **Agent Control Center (`http://127.0.0.1:4177`)**: Interactive mandate simulator, live Solana Mainnet RPC wallet & tx inspector, and Steve Capital deployment blueprint + X post generator.

## Quick Start
```bash
cp .env.example .env
npm test
npm start
```
