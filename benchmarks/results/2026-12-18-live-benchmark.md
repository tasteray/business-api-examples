# Live Benchmark — Ray Instant (`/v1/choose`), Catalog Grounding & Ray Fast

- **Run timestamp (UTC):** 2026-12-17T23:24:50.254Z
- **API host:** `https://api.tasteray.com`
- **Auth mode:** Keyless demo (`/v1/demo/*`: Ray Instant on `/v1/demo/choose`, Ray Fast on `/v1/demo/recommend` & `/v1/demo/explain`)

## 1. Ray Instant Reranking & Catalog Grounding (`POST /v1/demo/choose` or `/v1/choose`)

| Scenario | End-to-End HTTP | Server Processing | Recall | Fidelity | Top Pick Constraint | Structured + Checks | Top Ranked Winner |
|---|---:|---:|---:|:---:|:---:|:---:|---|
| Ray Instant inline rerank (decaf coffee + custom_checks & issues) | 808 ms | 302 ms | inline | PASS | PASS | PASS | Swiss Water Decaf Ethiopia Guji (96% match, 89% conf, top_pick) |
| Ray Instant + Catalog Grounding (demo-games-catalog, Steam Deck < $20) | 842 ms | 490 ms | 1 ms (10/30) | PASS | PASS | PASS | Dead Cells (Steam Key - GLOBAL) (91% match, 83% conf, top_pick) |

### Ray Instant Signals & Distractor Flags

- **choose-inline-decaf-coffee:** sku-luxury-geisha: 2% [too_expensive, style_mismatch, constraint_conflict]; sku-high-caf-robusta: 1% [too_intense, style_mismatch, constraint_conflict]
- **choose-catalog-demo-games:** Dead Cells (Steam Key - GLOBAL) (91%), Hades (Steam Key - GLOBAL) (91%), Balatro (Steam Key - GLOBAL) (83%)

## 2. Cold-Start Explainable Ranking (`POST /v1/demo/recommend` or `/v1/recommend` — `Ray Fast`)

| Scenario | End-to-End HTTP | Server Processing | Catalog-ID Fidelity | Negative Constraint | Explanations Complete | Returned Items |
|---|---:|---:|:---:|:---:|:---:|---|
| E-commerce cold start (hard negative constraint: caffeine-free) | 1615 ms | 1363 ms | PASS | PASS | PASS | Swiss Water Decaf Ethiopia Guji, Sugarcane Decaf Colombia Huila |
| Streaming mood row (hard constraint: under 110 min, no loud action) | 1257 ms | 1044 ms | PASS | PASS | PASS | Before Sunrise, Past Lives |

### Sample Verbatim Explanations (`why_match`)

- **ecommerce-decaf-coffee:** "This Guji decaf is the perfect anchor for your post-3 PM pour-over, delivering the exact floral, jasmine-forward profile you love while keeping your caffeine intake at zero so your evening remains peaceful."
- **streaming-runtime-and-tone:** "This intimate conversation-driven walk through Vienna perfectly captures a quiet, late-night connection without a single loud or action-driven moment, making it ideal for a reflective Thursday evening."

## 3. Single-Item Fit Explanation (`POST /v1/demo/explain` or `/v1/explain` — `Ray Fast`)

- **End-to-end HTTP latency:** 975 ms
- **Server processing time:** 804 ms
- **Confidence:** 0.98
- **Potential concerns surfaced:** 2
- **Summary:** "The Sony WH-1000XM5 fails your most critical practical constraint: it does not fold flat, which will ruin your travel experience by forcing it to take up a massive, awkward amount of space in a small sling bag."

Reproduce this run locally:

```bash
bun run benchmark
```
