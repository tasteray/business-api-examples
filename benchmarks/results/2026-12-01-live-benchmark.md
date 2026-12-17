> **Historical archive:** This run predates **`Ray Instant`** (`POST /v1/choose`, `150–300 ms`), **Catalog Grounding** (`/v1/catalogs/*`), and the upgraded **`Ray Fast`** tier (`1.2–3.5 s`). See the current live measurements in [2026-12-18-live-benchmark.md](./2026-12-18-live-benchmark.md).

# Cold-Start Explainable-Ranking Benchmark — Live Run (Historical: 2026-12-01)

- **Run timestamp (UTC):** 2026-12-01T17:07:32.496Z
- **API host:** `https://api.tasteray.com`
- **Auth mode:** Keyless demo (`/v1/demo/*`, fast=true, grounding=false)

## Summary Table

| Scenario | Latency | Catalog-ID Fidelity | Negative Constraint | Explanations Complete | Returned Items |
|---|---:|:---:|:---:|:---:|---|
| E-commerce cold start (hard negative constraint: caffeine-free) | 12302 ms | PASS | PASS | PASS | Swiss Water Decaf Ethiopia Guji, Sugarcane Decaf Colombia Huila |
| Streaming mood row (hard constraint: under 110 min, no loud action) | 10484 ms | PASS | PASS | PASS | Past Lives, Before Sunrise |
| Cross-format catalog bridge (TV seed -> books & video games) | 11258 ms | PASS | PASS | PASS | Control, Piranesi |

## Sample Verbatim Explanations (`why_match`)

- **ecommerce-decaf-coffee:** "You are looking for a ritual that soothes rather than spikes your energy, honoring both your strict caffeine boundary and your love for floral complexity. This bean is the direct answer to that need."
- **streaming-runtime-and-tone:** "You are seeking a quiet, intimate connection that respects your intelligence and avoids the chaos of big-budget action. This film is a masterclass in emotional subtlety, fitting perfectly into your weeknight routine without demanding high-energy engagement."
- **cross-media-bridge-books-games:** "Severance gave you a glimpse of institutional dread, but Control puts you directly inside the bureaucratic nightmare. It is an interactive meditation on power, isolation, and the hidden architecture of government secrets."

## Single-Item Explanation Check (`POST /v1/demo/explain` or `/v1/explain`)

- **Latency:** 10182 ms
- **Potential concerns surfaced:** 1
- **Summary:** "The XMs are the gold standard for long-haul silence, but the lack of a folding hinge means they won't fit your compact sling bag."

Reproduce this run locally:

```bash
bun run benchmarks/cold-start-explainability.ts
```
