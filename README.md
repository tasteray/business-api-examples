# TasteRay Business - Recommendation API — Examples & Live Benchmark

Runnable starter recipes in **TypeScript**, **Python**, **cURL**, **Shopify Liquid**, **WooCommerce PHP**, and **React** for:

- **TasteRay Business - Recommendation API** ([api.tasteray.com](https://api.tasteray.com)) — sub-300ms `Ray Instant` reranking (`POST /v1/choose`), `500–1,000,000+` SKU **Catalog Grounding** (`/v1/catalogs/*`, with built-in `demo-games-catalog`, `demo-movies-catalog`, and `demo-electronics-catalog`), cold-start explainable recommendations (`POST /v1/recommend`), single-item fit verdicts (`POST /v1/explain`), and server-to-server outcome attribution (`POST /v1/outcomes`).
- **TasteRay ForMe Widget** ([forme.tasteray.com](https://forme.tasteray.com)) — `"Is this for me?"` conversational product-page verdict widget (`~16 KB` gzipped, `$0` Co-branded — with optional 50/50 affiliate CPS for 100k+ monthly visit publishers — or `1 credit / session` White-Label on Growth+).
- **Remote & Local MCP Server** — stateless Streamable-HTTP MCP at [`https://api.tasteray.com/mcp`](https://api.tasteray.com/mcp) and local stdio [`@tasteray/business-mcp@0.4.0`](https://github.com/tasteray/business-mcp).

> **Zero setup to try:** Every `/v1/choose`, `/v1/recommend`, and `/v1/explain` example automatically uses TasteRay's keyless demo endpoints (`/v1/demo/choose`, `/v1/demo/recommend`, `/v1/demo/explain`, `/v1/demo/discover` — IP-limited to 5 req/min, 25 req/day) when `TASTERAY_API_KEY` is unset, and switches to authenticated `/v1/*` automatically when you export `TASTERAY_API_KEY`. Generate a free key — **1,000 credits/month (500 synced SKUs)** — at [api.tasteray.com/generate-key](https://api.tasteray.com/generate-key).

---

## Models, Latency (p50–p90) & Credits

Only HTTP `200` responses consume credits (`4xx`/`5xx` = `0 cr`). Catalog ingestion (`/v1/catalogs/*`) and outcome telemetry (`POST /v1/outcomes`) consume `0` credits.

| Endpoint & pipeline | Model tier | Grounding | Expected response time (p50–p90) | Credits (Anon / Profile / Linked) |
|---|---|---|---:|---|
| `POST /v1/choose` (1–25 items) | **Ray Instant** | Off (`items` supplied) | **150–300 ms** | `0.5` / `1` / `0.5` cr |
| `POST /v1/choose` (26–50 items) | **Ray Instant** | Off (`items` supplied) | **250–450 ms** | `1` / `2` / `1` cr |
| `POST /v1/choose` + Catalog Grounding | **Ray Instant** | Catalog (`catalog_id`, 500–1M+ SKUs) | **220–420 ms** | `1.5` / `2` / `1.5` cr |
| `POST /v1/choose` + Catalog + Live Stock API | **Ray Instant** | Catalog + `live_check_url` (180 ms) | **300–550 ms** | `1.5` / `2` / `1.5` cr |
| 3-stage pipeline (`Catalog` → `/v1/choose` + `explain_top: 1..3`) | **Ray Instant + Ray Fast** | Catalog (`catalog_id`) | **1.4–2.8 s** *(or 220–420 ms + lazy hover)* | `2.5` / `4` / `2.5` cr |
| `POST /v1/explain` (PDP verdict) | **Ray Fast** (`fast: true`) | Off / Catalog | **1.2–2.5 s** *(+70–150 ms Catalog)* | `1` / `2` / `1` cr *(+1 cat)* |
| `POST /v1/recommend` (1–10 picks with prose) | **Ray Fast** (`fast: true`) | Off / Catalog | **1.8–3.5 s** *(1.9–3.7 s Catalog)* | `1` / `2` / `1` cr *(+1 cat)* |
| `POST /v1/explain` (deep verdict) | **Ray Deep** (`fast: false`) | Off / Catalog | **4–8 s** | `2` / `3` / `2` cr *(+1 cat)* |
| `POST /v1/recommend` (deep multi-constraint) | **Ray Deep** (`fast: false`) | Off / Catalog | **6–12 s** *(6.2–12.5 s Catalog)* | `4` / `6` / `4` cr *(+1 cat)* |
| `POST /v1/recommend` or `/v1/explain` + Standard Web | **Ray Deep** (`fast: false`) | Standard Semantic Web (`+3 cr`) | **9–16 s** | `7` / `9` / `7` cr *(`5/6/5` explain)* |
| `POST /v1/recommend` or `/v1/explain` + Deep Web | **Ray Deep** (`fast: false`) | Deep Web Verification (`+10 cr`) | **14–25 s** | `14` / `16` / `14` cr *(`12/13/12` explain)* |
| **ForMe Widget** (`forme.tasteray.com`) | Conversational PDP widget | Co-branded / White-Label | Interactive chat | `$0` Co-branded / `1 cr` White-Label (Growth+) |

---

## Repository Map

| Path | Description |
|---|---|
| `examples/typescript/client.ts` | Shared typed client for `/v1/choose`, `/v1/recommend`, `/v1/explain`, `/v1/catalogs/*`, and `/v1/outcomes` (`meta.billing`, `attribution_token`, `CatalogGrounding`, epoch-ms `X-RateLimit-Reset`) |
| `examples/typescript/choose-instant.ts` | Sub-300ms `Ray Instant` reranking (`POST /v1/demo/choose` / `/v1/choose`) with `custom_checks` & structured `issues` flags |
| `examples/typescript/catalog-grounding-pipeline.ts` | Built-in `demo-games-catalog` + 3-stage `options.explain_top: 2` + `/v1/catalogs` sync recipe (`500–1,000,000+` SKUs) |
| `examples/typescript/record-outcomes.ts` | Server-to-server `POST /v1/outcomes` (`purchased` + `refunded` clawback with `attribution_token` & `holdout_arm`) |
| `examples/typescript/more-like-this.ts` | Rank your streaming/media catalog for a seed title without user click history |
| `examples/typescript/mood-discovery-row.ts` | Generate a mood/runtime-constrained discovery row over a movie catalog |
| `examples/typescript/cross-format-bridge.ts` | Cross-format taste bridge: turn a TV series seed into ranked books & video games |
| `examples/typescript/explain-item.ts` | Single-item fit explanation (`summary`, `taste_alignment`, `potential_concerns`, `alternatives`) |
| `examples/python/choose_instant.py` | Zero-dependency Python (`urllib.request`) `Ray Instant` `/v1/demo/choose` reranking with `custom_checks` |
| `examples/python/catalog_grounding.py` | Zero-dependency Python `Catalog Grounding` (`demo-games-catalog` + `explain_top: 2` + `/v1/catalogs` sync) |
| `examples/python/record_outcomes.py` | Zero-dependency Python `POST /v1/outcomes` (`purchased` + `refunded` clawback) |
| `examples/python/recommend_catalog.py` | Zero-dependency Python cold-start catalog ranking |
| `examples/python/explain_item.py` | Zero-dependency Python single-item explanation |
| `examples/curl/*.sh` | Copy-pasteable `curl` recipes (`demo-choose.sh`, `demo-choose-catalog.sh`, `catalog-sync.sh`, `record-outcomes.sh`, `demo-recommend.sh`, `demo-explain.sh`, `authenticated-recommend.sh`) |
| `examples/forme/shopify-main-product.liquid` | Drop-in Shopify PDP embed for `https://forme.tasteray.com/widget.js` |
| `examples/forme/woocommerce-functions.php` | Drop-in WooCommerce `functions.php` hook for `https://forme.tasteray.com/widget.js` |
| `examples/forme/ProductVerdictWidget.tsx` | Reusable React component for `https://forme.tasteray.com/widget.js` |
| `benchmarks/cold-start-explainability.ts` | Live reproducible benchmark measuring `Ray Instant`, `Catalog Grounding`, `Ray Fast` fidelity, negative constraints, and latency |
| `benchmarks/results/2026-12-18-live-benchmark.md` | Latest recorded live run against `https://api.tasteray.com` (see [2026-12-01 archive](benchmarks/results/2026-12-01-live-benchmark.md)) |

---

## Quick Start

```bash
bun install

# 1. Run Ray Instant & Catalog Grounding recipes without an API key
bun run examples/typescript/choose-instant.ts
bun run examples/typescript/catalog-grounding-pipeline.ts
bun run examples/typescript/more-like-this.ts
bun run examples/typescript/explain-item.ts

# 2. Run zero-dependency Python examples
python3 examples/python/choose_instant.py
python3 examples/python/catalog_grounding.py
python3 examples/python/recommend_catalog.py
python3 examples/python/explain_item.py

# 3. Run cURL smoke tests (keyless)
./examples/curl/demo-choose.sh
./examples/curl/demo-choose-catalog.sh

# 4. Run authenticated Catalog Sync & Outcome Attribution recipes
export TASTERAY_API_KEY="reco_live_..."
bun run examples/typescript/catalog-grounding-pipeline.ts --sync
bun run examples/typescript/record-outcomes.ts

# 5. Reproduce the live benchmark against https://api.tasteray.com
bun run benchmark
```

---

## Using with Coding Agents & MCP (Claude Code, Cursor, Codex)

Connect the **stateless Remote Streamable-HTTP MCP server** directly (no local install required):

```json
{
  "mcpServers": {
    "tasteray-business": {
      "type": "http",
      "url": "https://api.tasteray.com/mcp",
      "headers": {
        "X-API-Key": "${TASTERAY_API_KEY}"
      }
    }
  }
}
```

Or run the local stdio server (`@tasteray/business-mcp@0.4.0`):

```bash
claude mcp add tasteray-business -- npx -y github:tasteray/business-mcp
```

Canonical machine-readable specs & agent skills:
- **Business API Agent Skill:** `https://api.tasteray.com/SKILL.md`
- **ForMe Widget Agent Skill:** `https://forme.tasteray.com/SKILL.md`
- **AI Catalog Manifest:** `https://api.tasteray.com/.well-known/ai-catalog.json`
- **Remote MCP Endpoint:** `https://api.tasteray.com/mcp`
- **Full API Docs (Markdown):** `https://api.tasteray.com/docs.md`
- **AI Assistant Guide:** `https://api.tasteray.com/ai-assistant-guide.md`

## License

MIT — Copyright (c) 2026 TasteRay, Inc.
