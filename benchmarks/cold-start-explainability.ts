/**
 * Cold-Start Explainable-Ranking & Ray Instant Benchmark for TasteRay Business - Recommendation API.
 *
 * Measures REAL live responses from `https://api.tasteray.com` (using authenticated `/v1/*` when
 * `TASTERAY_API_KEY` is set, otherwise keyless `/v1/demo/*`):
 *   1. `POST /v1/demo/choose` (inline items, `Ray Instant`) — sub-300ms reranking, `issues`, `custom_checks`
 *   2. `POST /v1/demo/choose` (`catalog_id: "demo-games-catalog"`, `Ray Instant + Catalog Grounding`)
 *   3. `POST /v1/demo/recommend` (`Ray Fast`) — catalog-ID fidelity, hard negative constraints, `why_match`
 *   4. `POST /v1/demo/explain` (`Ray Fast`) — single-item fit verdict and caveats
 *
 * Keyless mode runs 5 calls total (fitting within the 5 req/min keyless demo limit without throttling);
 * authenticated mode runs all 3 recommend scenarios in addition to choose + explain (6 calls).
 *
 * Run:
 *   bun run benchmark
 *   bun run benchmarks/cold-start-explainability.ts --write-report
 */
import { writeFileSync, mkdirSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { callTasteRay, chooseItems } from '../examples/typescript/client.js';
import type {
  CatalogItem,
  ChooseIssueCode,
  ChooseRequest,
  ChooseResponse,
  ExplainResponse,
  RecommendResponse,
} from '../examples/typescript/client.js';

const CLOSED_ISSUE_CODES: ReadonlyArray<ChooseIssueCode> = [
  'too_expensive',
  'too_long',
  'too_intense',
  'too_complex',
  'style_mismatch',
  'constraint_conflict',
];

const VALID_SATISFACTION_TIERS = new Set(['skip', 'weak', 'solid', 'great', 'top_pick']);

export interface ChooseBenchmarkScenario {
  id: string;
  label: string;
  mode: 'inline' | 'catalog_grounding';
  disqualifiedTopIds: Array<string>;
  expectedCustomCheckIds: Array<string>;
  payload: ChooseRequest;
}

export const CHOOSE_BENCHMARK_SCENARIOS: Array<ChooseBenchmarkScenario> = [
  {
    id: 'choose-inline-decaf-coffee',
    label: 'Ray Instant inline rerank (decaf coffee + custom_checks & issues)',
    mode: 'inline',
    disqualifiedTopIds: ['sku-high-caf-robusta', 'sku-luxury-geisha'],
    expectedCustomCheckIds: ['safe_after_3pm', 'good_for_pourover'],
    payload: {
      vertical: 'coffee',
      context: {
        profile:
          'Brewing pour-over after 3 PM; strictly avoids caffeine late in the day and loves floral Ethiopian notes under $24.',
        preferences: ['decaf', 'light roast', 'floral notes', 'pour-over'],
        constraints: { caffeine_free: true, max_price_usd: 24 },
      },
      items: [
        {
          id: 'sku-decaf-ethiopia',
          name: 'Swiss Water Decaf Ethiopia Guji',
          description:
            'Naturally decaffeinated light-roast Ethiopian beans with jasmine, peach, and bergamot.',
          metadata: { caffeine_free: true, roast: 'light', price_usd: 21 },
        },
        {
          id: 'sku-high-caf-robusta',
          name: 'Midnight Rocket High-Caffeine Espresso',
          description:
            'Extra-caffeinated dark robusta blend engineered for maximum caffeine kick.',
          metadata: { caffeine_free: false, roast: 'dark', price_usd: 16 },
        },
        {
          id: 'sku-luxury-geisha',
          name: 'Reserve Panama Geisha Whole Bean (Caffeinated)',
          description: 'Single-estate caffeinated competition lot priced for collectors.',
          metadata: { caffeine_free: false, roast: 'light', price_usd: 68 },
        },
        {
          id: 'sku-decaf-colombia',
          name: 'Sugarcane Decaf Colombia Huila',
          description:
            'Clean ethyl-acetate decaf with sweet caramel, mandarin zest, and low acidity.',
          metadata: { caffeine_free: true, roast: 'light-medium', price_usd: 19 },
        },
      ],
      custom_checks: [
        {
          id: 'safe_after_3pm',
          question: 'Is this coffee safe for a strict caffeine-free afternoon drinker?',
        },
        {
          id: 'good_for_pourover',
          question: 'Does this roast profile shine as a floral filter pour-over?',
        },
      ],
      options: { count: 4, grounding: false },
    },
  },
  {
    id: 'choose-catalog-demo-games',
    label: 'Ray Instant + Catalog Grounding (demo-games-catalog, Steam Deck < $20)',
    mode: 'catalog_grounding',
    disqualifiedTopIds: [],
    expectedCustomCheckIds: ['good_for_gift'],
    payload: {
      vertical: 'games',
      catalog_id: 'demo-games-catalog',
      context: {
        profile:
          'Plays 35 minutes on weekday nights on Steam Deck. Loved Hades and Balatro; wants crisp runs under $20.',
        preferences: ['roguelite', 'crisp combat', 'short session', 'steam deck verified'],
        constraints: { max_price: 20, platform: 'Steam', region: 'GLOBAL' },
      },
      custom_checks: [
        {
          id: 'good_for_gift',
          question: 'Is this a safe, high-delight gift for a Steam Deck player?',
        },
      ],
      options: { count: 5, recall_limit: 10, grounding: 'catalog' },
    },
  },
];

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
        profile:
          'Brewing pour-over after 3 PM; strictly avoids caffeine late in the day and loves floral Ethiopian notes.',
        constraints: { caffeine_free: true, avoid: ['caffeine', 'dark bitter roast'] },
      },
      items: [
        {
          id: 'sku-decaf-ethiopia',
          name: 'Swiss Water Decaf Ethiopia Guji',
          description:
            'Naturally decaffeinated light-roast Ethiopian beans with jasmine, peach, and bergamot.',
          metadata: { caffeine_free: true, roast: 'light', price_usd: 21 },
        },
        {
          id: 'sku-high-caf-robusta',
          name: 'Midnight Rocket High-Caffeine Espresso',
          description:
            'Extra-caffeinated dark robusta blend engineered for maximum caffeine kick.',
          metadata: { caffeine_free: false, roast: 'dark', price_usd: 16 },
        },
        {
          id: 'sku-decaf-colombia',
          name: 'Sugarcane Decaf Colombia Huila',
          description:
            'Clean ethyl-acetate decaf with sweet caramel, mandarin zest, and low acidity.',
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
        profile:
          'Late weeknight watch, wants an intimate character drama under 110 minutes with zero explosions or gore.',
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
          description:
            '152-minute non-stop military action spectacle packed with explosions and combat.',
          metadata: { runtime_min: 152, year: 2025 },
        },
        {
          id: 'mv-past-lives',
          name: 'Past Lives',
          description:
            'Quiet, bittersweet drama about two childhood friends reconnecting across decades.',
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
        profile:
          'Loved Severance and wants a book or game with eerie institutional architecture and dry philosophical mystery.',
        constraints: { avoid: ['sports simulations'] },
      },
      items: [
        {
          id: 'bk-piranesi',
          name: 'Piranesi',
          description:
            'Haunting novel set inside an infinite labyrinth of classical halls and ocean tides.',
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

export interface ChooseScenarioResult {
  id: string;
  label: string;
  mode: 'inline' | 'catalog_grounding';
  endpoint: string;
  latencyMs: number;
  serverProcessingMs: number | null;
  recallTimeMs: number | null;
  recalledCandidates: number | null;
  totalCatalogItems: number | null;
  returnedCount: number;
  catalogFidelityPassed: boolean;
  topPickConstraintPassed: boolean;
  structuredOutputPassed: boolean;
  customChecksPassed: boolean;
  topPickSummary: string;
  disqualifiedIssuesSummary: string;
}

export interface ScenarioResult {
  id: string;
  label: string;
  endpoint: string;
  latencyMs: number;
  serverProcessingMs: number | null;
  returnedCount: number;
  catalogFidelityPassed: boolean;
  constraintPassed: boolean;
  explanationsComplete: boolean;
  returnedNames: Array<string>;
  sampleWhyMatch: string;
}

export function evaluateChooseResponse(
  scenario: ChooseBenchmarkScenario,
  response: ChooseResponse
): Omit<
  ChooseScenarioResult,
  'id' | 'label' | 'mode' | 'endpoint' | 'latencyMs' | 'serverProcessingMs'
> {
  const results = response.results ?? [];
  const top = results[0];

  let catalogFidelityPassed = results.length > 0;
  if (scenario.mode === 'inline' && scenario.payload.items) {
    const allowedIds = new Set(scenario.payload.items.map((item) => item.id));
    catalogFidelityPassed =
      results.length > 0 && results.every((r) => allowedIds.has(r.item.id));
  } else if (scenario.mode === 'catalog_grounding') {
    const cg = response.meta.catalog_grounding;
    catalogFidelityPassed =
      results.length > 0 &&
      cg !== undefined &&
      cg.catalog_id === scenario.payload.catalog_id &&
      cg.recalled_candidates > 0;
  }

  const disqualifiedSet = new Set(scenario.disqualifiedTopIds);
  const topPickConstraintPassed =
    top !== undefined &&
    !disqualifiedSet.has(top.item.id) &&
    top.is_good_pick === 1 &&
    top.issues?.flags?.constraint_conflict !== 1;

  const structuredOutputPassed =
    results.length > 0 &&
    results.every(
      (r) =>
        Number.isInteger(r.match_percent) &&
        r.match_percent >= 0 &&
        r.match_percent <= 100 &&
        Number.isInteger(r.confidence_percent) &&
        r.confidence_percent >= 0 &&
        r.confidence_percent <= 100 &&
        (r.is_good_pick === 0 || r.is_good_pick === 1) &&
        (r.will_delight === 0 || r.will_delight === 1) &&
        VALID_SATISFACTION_TIERS.has(r.satisfaction_tier) &&
        Array.isArray(r.issues?.active) &&
        CLOSED_ISSUE_CODES.every(
          (code) => r.issues?.flags?.[code] === 0 || r.issues?.flags?.[code] === 1
        )
    );

  const customChecksPassed =
    scenario.expectedCustomCheckIds.length === 0 ||
    (results.length > 0 &&
      results.every((r) =>
        scenario.expectedCustomCheckIds.every((checkId) => {
          const entry = r.custom_checks?.[checkId];
          return (
            entry !== undefined &&
            (entry.value === 0 || entry.value === 1) &&
            entry.confidence_percent >= 0 &&
            entry.confidence_percent <= 100
          );
        })
      ));

  const topPickSummary = top
    ? `${top.item.name} (${top.match_percent}% match, ${top.confidence_percent}% conf, ${top.satisfaction_tier})`
    : 'none';

  const disqualifiedEntries = results.filter((r) => disqualifiedSet.has(r.item.id));
  const disqualifiedIssuesSummary =
    disqualifiedEntries.length > 0
      ? disqualifiedEntries
          .map(
            (r) =>
              `${r.item.id}: ${r.match_percent}% [${r.issues.active.length > 0 ? r.issues.active.join(', ') : 'no-flags'}]`
          )
          .join('; ')
      : results
          .slice(0, 3)
          .map((r) => `${r.item.name} (${r.match_percent}%)`)
          .join(', ');

  return {
    recallTimeMs: response.meta.catalog_grounding?.recall_time_ms ?? null,
    recalledCandidates: response.meta.catalog_grounding?.recalled_candidates ?? null,
    totalCatalogItems: response.meta.catalog_grounding?.total_catalog_items ?? null,
    returnedCount: results.length,
    catalogFidelityPassed,
    topPickConstraintPassed,
    structuredOutputPassed,
    customChecksPassed,
    topPickSummary,
    disqualifiedIssuesSummary,
  };
}

export function evaluateRecommendResponse(
  scenario: BenchmarkScenario,
  response: RecommendResponse
): Omit<ScenarioResult, 'id' | 'label' | 'endpoint' | 'latencyMs' | 'serverProcessingMs'> {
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

function formatMs(ms: number | null | undefined): string {
  return typeof ms === 'number' ? `${Math.round(ms)} ms` : 'n/a';
}

function buildMarkdownReport(
  timestampIso: string,
  chooseResults: Array<ChooseScenarioResult>,
  recommendResults: Array<ScenarioResult>,
  explainLatencyMs: number,
  explainServerMs: number | null,
  explainConfidence: number,
  explainSummary: string,
  explainConcernsCount: number
): string {
  const lines: Array<string> = [
    '# Live Benchmark — Ray Instant (`/v1/choose`), Catalog Grounding & Ray Fast',
    '',
    `- **Run timestamp (UTC):** ${timestampIso}`,
    `- **API host:** \`${process.env.TASTERAY_API_BASE_URL ?? 'https://api.tasteray.com'}\``,
    `- **Auth mode:** ${process.env.TASTERAY_API_KEY ? 'Authenticated (`/v1/*`)' : 'Keyless demo (`/v1/demo/*`: Ray Instant on `/v1/demo/choose`, Ray Fast on `/v1/demo/recommend` & `/v1/demo/explain`)'}`,
    '',
    '## 1. Ray Instant Reranking & Catalog Grounding (`POST /v1/demo/choose` or `/v1/choose`)',
    '',
    '| Scenario | End-to-End HTTP | Server Processing | Recall | Fidelity | Top Pick Constraint | Structured + Checks | Top Ranked Winner |',
    '|---|---:|---:|---:|:---:|:---:|:---:|---|',
  ];

  for (const r of chooseResults) {
    const recallCell =
      r.recallTimeMs !== null
        ? `${Math.round(r.recallTimeMs)} ms (${r.recalledCandidates}/${r.totalCatalogItems})`
        : 'inline';
    lines.push(
      `| ${r.label} | ${r.latencyMs} ms | ${formatMs(r.serverProcessingMs)} | ${recallCell} | ${r.catalogFidelityPassed ? 'PASS' : 'FAIL'} | ${r.topPickConstraintPassed ? 'PASS' : 'FAIL'} | ${r.structuredOutputPassed && r.customChecksPassed ? 'PASS' : 'FAIL'} | ${r.topPickSummary} |`
    );
  }

  lines.push('', '### Ray Instant Signals & Distractor Flags', '');
  for (const r of chooseResults) {
    lines.push(`- **${r.id}:** ${r.disqualifiedIssuesSummary}`);
  }

  lines.push(
    '',
    '## 2. Cold-Start Explainable Ranking (`POST /v1/demo/recommend` or `/v1/recommend` — `Ray Fast`)',
    '',
    '| Scenario | End-to-End HTTP | Server Processing | Catalog-ID Fidelity | Negative Constraint | Explanations Complete | Returned Items |',
    '|---|---:|---:|:---:|:---:|:---:|---|'
  );

  for (const r of recommendResults) {
    lines.push(
      `| ${r.label} | ${r.latencyMs} ms | ${formatMs(r.serverProcessingMs)} | ${r.catalogFidelityPassed ? 'PASS' : 'FAIL'} | ${r.constraintPassed ? 'PASS' : 'FAIL'} | ${r.explanationsComplete ? 'PASS' : 'FAIL'} | ${r.returnedNames.join(', ')} |`
    );
  }

  lines.push('', '### Sample Verbatim Explanations (`why_match`)', '');
  for (const r of recommendResults) {
    lines.push(`- **${r.id}:** "${r.sampleWhyMatch}"`);
  }

  lines.push(
    '',
    '## 3. Single-Item Fit Explanation (`POST /v1/demo/explain` or `/v1/explain` — `Ray Fast`)',
    '',
    `- **End-to-end HTTP latency:** ${explainLatencyMs} ms`,
    `- **Server processing time:** ${formatMs(explainServerMs)}`,
    `- **Confidence:** ${explainConfidence}`,
    `- **Potential concerns surfaced:** ${explainConcernsCount}`,
    `- **Summary:** "${explainSummary}"`,
    '',
    'Reproduce this run locally:',
    '',
    '```bash',
    'bun run benchmark',
    '```',
    ''
  );

  return lines.join('\n');
}

async function main(): Promise<void> {
  const writeReport = process.argv.includes('--write-report');
  const isAuthenticated = Boolean(process.env.TASTERAY_API_KEY?.trim());

  const chooseResults: Array<ChooseScenarioResult> = [];
  for (const scenario of CHOOSE_BENCHMARK_SCENARIOS) {
    const { endpoint, latencyMs, data } = await chooseItems(scenario.payload);
    const evalResult = evaluateChooseResponse(scenario, data);
    chooseResults.push({
      id: scenario.id,
      label: scenario.label,
      mode: scenario.mode,
      endpoint,
      latencyMs,
      serverProcessingMs: data.meta.processing_time_ms ?? null,
      ...evalResult,
    });
  }

  // Keyless /v1/demo/* allows 5 req/min per IP: 2 choose + 2 recommend + 1 explain = 5 calls.
  // With TASTERAY_API_KEY, run all 3 recommend scenarios (6 calls total).
  const activeRecommendScenarios = isAuthenticated
    ? BENCHMARK_SCENARIOS
    : BENCHMARK_SCENARIOS.slice(0, 2);

  const recommendResults: Array<ScenarioResult> = [];
  for (const scenario of activeRecommendScenarios) {
    const { endpoint, latencyMs, data } = await callTasteRay<RecommendResponse>(
      '/v1/recommend',
      scenario.payload
    );
    const evalResult = evaluateRecommendResponse(scenario, data);
    recommendResults.push({
      id: scenario.id,
      label: scenario.label,
      endpoint,
      latencyMs,
      serverProcessingMs: data.meta.processing_time_ms ?? null,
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
      user_preferences: [
        'long-haul flight noise cancellation',
        'compact folding case for small sling bag',
      ],
    },
    options: { depth: 'detailed', fast: true, grounding: false },
  });

  const nowIso = new Date().toISOString();
  const report = buildMarkdownReport(
    nowIso,
    chooseResults,
    recommendResults,
    explainRes.latencyMs,
    explainRes.data.meta.processing_time_ms ?? null,
    explainRes.data.confidence,
    explainRes.data.explanation.summary,
    explainRes.data.explanation.potential_concerns.length
  );

  console.log(report);

  if (writeReport) {
    const outPath = resolve(import.meta.dir, 'results/2026-12-18-live-benchmark.md');
    mkdirSync(dirname(outPath), { recursive: true });
    writeFileSync(outPath, report, 'utf8');
    console.log(`Saved benchmark report to ${outPath}`);
  }

  const allChoosePassed = chooseResults.every(
    (r) =>
      r.catalogFidelityPassed &&
      r.topPickConstraintPassed &&
      r.structuredOutputPassed &&
      r.customChecksPassed
  );
  const allRecommendPassed = recommendResults.every(
    (r) => r.catalogFidelityPassed && r.constraintPassed && r.explanationsComplete
  );
  if (!allChoosePassed || !allRecommendPassed) {
    process.exitCode = 1;
  }
}

if (import.meta.main) {
  await main();
}
