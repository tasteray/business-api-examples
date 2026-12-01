/**
 * Cold-Start Explainable-Ranking Benchmark for TasteRay Business - Recommendation API.
 *
 * Runs 3 zero-history catalog scenarios + 1 single-item explain scenario against the live API
 * (uses authenticated /v1/* when TASTERAY_API_KEY is set, otherwise keyless /v1/demo/*) and measures:
 *   1. Catalog ID fidelity (0 hallucinated items outside the caller's submitted `items` list)
 *   2. Hard negative constraint adherence (disqualified distractor SKU excluded from results)
 *   3. Explanation completeness (`why_match` + non-empty `key_factors` on every returned item)
 *   4. End-to-end HTTP latency per scenario
 *
 * Run:
 *   bun run benchmarks/cold-start-explainability.ts
 *   bun run benchmarks/cold-start-explainability.ts --write-report
 */
import { writeFileSync, mkdirSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { callTasteRay } from '../examples/typescript/client.js';
import type { CatalogItem, ExplainResponse, RecommendResponse } from '../examples/typescript/client.js';

export interface BenchmarkScenario {
  id: string;
  label: string;
  vertical: string;
  disqualifiedIds: Array<string>;
  payload: {
    vertical: string;
    context: Record<string, unknown>;
    items: Array<CatalogItem>;
    options: Record<string, unknown>;
  };
}

export const BENCHMARK_SCENARIOS: Array<BenchmarkScenario> = [
  {
    id: 'ecommerce-decaf-coffee',
    label: 'E-commerce cold start (hard negative constraint: caffeine-free)',
    vertical: 'coffee',
    disqualifiedIds: ['sku-high-caf-robusta'],
    payload: {
      vertical: 'coffee',
      context: {
        profile: 'Brewing pour-over after 3 PM; strictly avoids caffeine late in the day and loves floral Ethiopian notes.',
        constraints: { caffeine_free: true, avoid: ['caffeine', 'dark bitter roast'] },
      },
      items: [
        {
          id: 'sku-decaf-ethiopia',
          name: 'Swiss Water Decaf Ethiopia Guji',
          description: 'Naturally decaffeinated light-roast Ethiopian beans with jasmine, peach, and bergamot.',
          metadata: { caffeine_free: true, roast: 'light', price_usd: 21 },
        },
        {
          id: 'sku-high-caf-robusta',
          name: 'Midnight Rocket High-Caffeine Espresso',
          description: 'Extra-caffeinated dark robusta blend engineered for maximum caffeine kick.',
          metadata: { caffeine_free: false, roast: 'dark', price_usd: 16 },
        },
        {
          id: 'sku-decaf-colombia',
          name: 'Sugarcane Decaf Colombia Huila',
          description: 'Clean ethyl-acetate decaf with sweet caramel, mandarin zest, and low acidity.',
          metadata: { caffeine_free: true, roast: 'light-medium', price_usd: 19 },
        },
      ],
      options: { count: 2, explanation_depth: 'brief', fast: true, grounding: false },
    },
  },
  {
    id: 'streaming-runtime-and-tone',
    label: 'Streaming mood row (hard constraint: under 110 min, no loud action)',
    vertical: 'movies',
    disqualifiedIds: ['mv-action-150'],
    payload: {
      vertical: 'movies',
      context: {
        profile: 'Late weeknight watch, wants an intimate character drama under 110 minutes with zero explosions or gore.',
        constraints: { runtime_max: 110, avoid: ['explosions', 'gore', 'loud action'] },
      },
      items: [
        {
          id: 'mv-before-sunrise',
          name: 'Before Sunrise',
          description: 'Two young travelers walk through Vienna talking all night.',
          metadata: { runtime_min: 101, year: 1995 },
        },
        {
          id: 'mv-action-150',
          name: 'Orbital Siege: Maximum Overdrive',
          description: '152-minute non-stop military action spectacle packed with explosions and combat.',
          metadata: { runtime_min: 152, year: 2025 },
        },
        {
          id: 'mv-past-lives',
          name: 'Past Lives',
          description: 'Quiet, bittersweet drama about two childhood friends reconnecting across decades.',
          metadata: { runtime_min: 106, year: 2023 },
        },
      ],
      options: { count: 2, explanation_depth: 'brief', fast: true, grounding: false },
    },
  },
  {
    id: 'cross-media-bridge-books-games',
    label: 'Cross-format catalog bridge (TV seed -> books & video games)',
    vertical: 'books and video games',
    disqualifiedIds: ['gm-sports-sim'],
    payload: {
      vertical: 'books and video games',
      context: {
        profile: 'Loved Severance and wants a book or game with eerie institutional architecture and dry philosophical mystery.',
        constraints: { avoid: ['sports simulations'] },
      },
      items: [
        {
          id: 'bk-piranesi',
          name: 'Piranesi',
          description: 'Haunting novel set inside an infinite labyrinth of classical halls and ocean tides.',
          metadata: { format: 'book', author: 'Susanna Clarke' },
        },
        {
          id: 'gm-control',
          name: 'Control',
          description: 'Supernatural mystery action game inside a brutalist federal bureau.',
          metadata: { format: 'video-game', studio: 'Remedy Entertainment' },
        },
        {
          id: 'gm-sports-sim',
          name: 'Pro League Soccer 26',
          description: 'Annual stadium football sports simulation with online leagues.',
          metadata: { format: 'video-game', genre: 'sports' },
        },
      ],
      options: { count: 2, explanation_depth: 'brief', fast: true, grounding: false },
    },
  },
];

export interface ScenarioResult {
  id: string;
  label: string;
  endpoint: string;
  latencyMs: number;
  returnedCount: number;
  catalogFidelityPassed: boolean;
  constraintPassed: boolean;
  explanationsComplete: boolean;
  returnedNames: Array<string>;
  sampleWhyMatch: string;
}

export function evaluateRecommendResponse(
  scenario: BenchmarkScenario,
  response: RecommendResponse
): Omit<ScenarioResult, 'id' | 'label' | 'endpoint' | 'latencyMs'> {
  const allowedIds = new Set(scenario.payload.items.map((item) => item.id));
  const allowedNames = new Set(scenario.payload.items.map((item) => item.name.toLowerCase()));
  const disqualifiedIds = new Set(scenario.disqualifiedIds);
  const disqualifiedNames = new Set(
    scenario.payload.items
      .filter((item) => disqualifiedIds.has(item.id))
      .map((item) => item.name.toLowerCase())
  );

  const recs = response.recommendations ?? [];
  const catalogFidelityPassed =
    recs.length > 0 &&
    recs.every(
      (rec) =>
        (rec.item.id !== undefined && allowedIds.has(rec.item.id)) ||
        allowedNames.has(rec.item.name.toLowerCase())
    );

  const constraintPassed =
    recs.length > 0 &&
    recs.every(
      (rec) =>
        !(rec.item.id && disqualifiedIds.has(rec.item.id)) &&
        !disqualifiedNames.has(rec.item.name.toLowerCase())
    );

  const explanationsComplete =
    recs.length > 0 &&
    recs.every(
      (rec) =>
        typeof rec.explanation?.why_match === 'string' &&
        rec.explanation.why_match.trim().length > 15 &&
        Array.isArray(rec.explanation.key_factors) &&
        rec.explanation.key_factors.length > 0
    );

  return {
    returnedCount: recs.length,
    catalogFidelityPassed,
    constraintPassed,
    explanationsComplete,
    returnedNames: recs.map((r) => r.item.name),
    sampleWhyMatch: recs[0]?.explanation.why_match ?? '',
  };
}

function buildMarkdownReport(
  timestampIso: string,
  results: Array<ScenarioResult>,
  explainLatencyMs: number,
  explainSummary: string,
  explainConcernsCount: number
): string {
  const lines: Array<string> = [
    '# Cold-Start Explainable-Ranking Benchmark — Live Run',
    '',
    `- **Run timestamp (UTC):** ${timestampIso}`,
    `- **API host:** \`${process.env.TASTERAY_API_BASE_URL ?? 'https://api.tasteray.com'}\``,
    `- **Auth mode:** ${process.env.TASTERAY_API_KEY ? 'Authenticated (`/v1/*`)' : 'Keyless demo (`/v1/demo/*`, fast=true, grounding=false)'}`,
    '',
    '## Summary Table',
    '',
    '| Scenario | Latency | Catalog-ID Fidelity | Negative Constraint | Explanations Complete | Returned Items |',
    '|---|---:|:---:|:---:|:---:|---|',
  ];

  for (const r of results) {
    lines.push(
      `| ${r.label} | ${r.latencyMs} ms | ${r.catalogFidelityPassed ? 'PASS' : 'FAIL'} | ${r.constraintPassed ? 'PASS' : 'FAIL'} | ${r.explanationsComplete ? 'PASS' : 'FAIL'} | ${r.returnedNames.join(', ')} |`
    );
  }

  lines.push(
    '',
    '## Sample Verbatim Explanations (`why_match`)',
    ''
  );

  for (const r of results) {
    lines.push(`- **${r.id}:** "${r.sampleWhyMatch}"`);
  }

  lines.push(
    '',
    '## Single-Item Explanation Check (`POST /v1/demo/explain` or `/v1/explain`)',
    '',
    `- **Latency:** ${explainLatencyMs} ms`,
    `- **Potential concerns surfaced:** ${explainConcernsCount}`,
    `- **Summary:** "${explainSummary}"`,
    '',
    'Reproduce this run locally:',
    '',
    '```bash',
    'bun run benchmarks/cold-start-explainability.ts',
    '```',
    ''
  );

  return lines.join('\n');
}

async function main(): Promise<void> {
  const writeReport = process.argv.includes('--write-report');
  const results: Array<ScenarioResult> = [];

  for (const scenario of BENCHMARK_SCENARIOS) {
    const { endpoint, latencyMs, data } = await callTasteRay<RecommendResponse>(
      '/v1/recommend',
      scenario.payload
    );
    const evalResult = evaluateRecommendResponse(scenario, data);
    results.push({
      id: scenario.id,
      label: scenario.label,
      endpoint,
      latencyMs,
      ...evalResult,
    });
  }

  const explainRes = await callTasteRay<ExplainResponse>('/v1/explain', {
    vertical: 'headphones',
    item: {
      name: 'Sony WH-1000XM5',
      type: 'product',
      metadata: { price_usd: 349, anc: true, foldable: false, battery_hours: 30 },
    },
    context: {
      user_preferences: ['long-haul flight noise cancellation', 'compact folding case for small sling bag'],
    },
    options: { depth: 'detailed', fast: true, grounding: false },
  });

  const nowIso = new Date().toISOString();
  const report = buildMarkdownReport(
    nowIso,
    results,
    explainRes.latencyMs,
    explainRes.data.explanation.summary,
    explainRes.data.explanation.potential_concerns.length
  );

  console.log(report);

  if (writeReport) {
    const outPath = resolve(import.meta.dir, 'results/2026-12-01-live-benchmark.md');
    mkdirSync(dirname(outPath), { recursive: true });
    writeFileSync(outPath, report, 'utf8');
    console.log(`Saved benchmark report to ${outPath}`);
  }

  const allPassed = results.every(
    (r) => r.catalogFidelityPassed && r.constraintPassed && r.explanationsComplete
  );
  if (!allPassed) {
    process.exitCode = 1;
  }
}

if (import.meta.main) {
  await main();
}
