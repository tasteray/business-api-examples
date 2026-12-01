# TasteRay Business - Recommendation API — Examples & Cold-Start Benchmark

Runnable starter recipes in **TypeScript**, **Python**, **cURL**, **Shopify Liquid**, **WooCommerce PHP**, and **React** for:

- **TasteRay Business - Recommendation API** ([api.tasteray.com](https://api.tasteray.com)) — stateless, cold-start catalog ranking and written fit explanations across any vertical.
- **TasteRay ForMe Widget** ([forme.tasteray.com](https://forme.tasteray.com)) — `"Is this for me?"` conversational product-page verdict widget (`~16 KB` gzipped, free up to 1,000 checks/domain/month).
- **Official Business MCP Server** ([github.com/tasteray/business-mcp](https://github.com/tasteray/business-mcp) / `@tasteray/business-mcp`).

> **Zero setup to try:** Every TypeScript, Python, and cURL example automatically uses TasteRay's keyless demo endpoints (`/v1/demo/recommend`, `/v1/demo/explain`) when `TASTERAY_API_KEY` is unset, and switches to authenticated `/v1/*` automatically when you export `TASTERAY_API_KEY`. Generate a free key (1,000 requests/month) at [api.tasteray.com/generate-key](https://api.tasteray.com/generate-key).

---

## Repository Map

| Path | Description |
|---|---|
| `examples/typescript/more-like-this.ts` | Rank your streaming/media catalog for a seed title without user click history |
| `examples/typescript/mood-discovery-row.ts` | Generate a mood/runtime-constrained discovery row over a movie catalog |
| `examples/typescript/cross-format-bridge.ts` | Cross-format taste bridge: turn a TV series seed into ranked books & video games |
| `examples/typescript/explain-item.ts` | Single-item fit explanation (`summary`, `taste_alignment`, `potential_concerns`, `alternatives`) |
| `examples/python/recommend_catalog.py` | Zero-dependency Python (`urllib.request`) cold-start catalog ranking |
| `examples/python/explain_item.py` | Zero-dependency Python (`urllib.request`) single-item explanation |
| `examples/curl/*.sh` | Copy-pasteable `curl` scripts for keyless demo and authenticated endpoints |
| `examples/forme/shopify-main-product.liquid` | Drop-in Shopify PDP embed for `https://forme.tasteray.com/widget.js` |
| `examples/forme/woocommerce-functions.php` | Drop-in WooCommerce `functions.php` hook for `https://forme.tasteray.com/widget.js` |
| `examples/forme/ProductVerdictWidget.tsx` | Reusable React component for `https://forme.tasteray.com/widget.js` |
| `benchmarks/cold-start-explainability.ts` | Live reproducible benchmark measuring catalog-ID fidelity, negative constraints, explanation completeness, and latency |
| `benchmarks/results/2026-12-01-live-benchmark.md` | Latest recorded live run against `api.tasteray.com` |

---

## Quick Start

```bash
bun install

# 1. Run any TypeScript recipe without an API key
bun run examples/typescript/more-like-this.ts
bun run examples/typescript/cross-format-bridge.ts
bun run examples/typescript/explain-item.ts

# 2. Run zero-dependency Python examples
python3 examples/python/recommend_catalog.py
python3 examples/python/explain_item.py

# 3. Reproduce the live cold-start explainable-ranking benchmark
bun run benchmark
```

## Using with Coding Agents (Claude Code, Cursor, Codex)

Connect the official Business MCP server directly:

```bash
claude mcp add tasteray-business -- npx -y github:tasteray/business-mcp
```

Or point your agent at the live Markdown specs:
- `https://api.tasteray.com/ai-assistant-guide.md`
- `https://api.tasteray.com/docs.md`
- `https://forme.tasteray.com/install.md`

## License

MIT — Copyright (c) 2026 TasteRay, Inc.
