import { describe, expect, test } from 'bun:test';
import { existsSync, readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import {
  BENCHMARK_SCENARIOS,
  CHOOSE_BENCHMARK_SCENARIOS,
  evaluateChooseResponse,
  evaluateRecommendResponse,
} from '../benchmarks/cold-start-explainability.js';
import {
  parseRateLimitWaitMs,
  resolveEndpointUrl,
} from '../examples/typescript/client.js';
import type {
  ChooseResponse,
  RecommendResponse,
} from '../examples/typescript/client.js';
import { buildChooseInstantRequest } from '../examples/typescript/choose-instant.js';
import {
  BUILT_IN_DEMO_CATALOGS,
  buildCatalogChooseRequest,
  buildCatalogSyncRecipe,
} from '../examples/typescript/catalog-grounding-pipeline.js';
import {
  buildPurchaseOutcome,
  buildRefundClawbackOutcome,
} from '../examples/typescript/record-outcomes.js';

const ZERO_FLAGS = {
  too_expensive: 0,
  too_long: 0,
  too_intense: 0,
  too_complex: 0,
  style_mismatch: 0,
  constraint_conflict: 0,
} as const;

const ZERO_PROBS = {
  too_expensive: 0.02,
  too_long: 0.01,
  too_intense: 0.01,
  too_complex: 0.01,
  style_mismatch: 0.02,
  constraint_conflict: 0.01,
} as const;

describe('client endpoint resolution and rate-limit parsing', () => {
  test('routes demo-capable paths to /v1/demo/* without an API key and /v1/* with one', () => {
    expect(resolveEndpointUrl('/v1/choose', undefined, 'https://api.tasteray.com')).toBe(
      'https://api.tasteray.com/v1/demo/choose'
    );
    expect(resolveEndpointUrl('/v1/recommend', '', 'https://api.tasteray.com/')).toBe(
      'https://api.tasteray.com/v1/demo/recommend'
    );
    expect(resolveEndpointUrl('/v1/explain', 'reco_live_abc', 'https://api.tasteray.com')).toBe(
      'https://api.tasteray.com/v1/explain'
    );
    expect(resolveEndpointUrl('/v1/outcomes', undefined, 'https://api.tasteray.com')).toBe(
      'https://api.tasteray.com/v1/outcomes'
    );
    expect(resolveEndpointUrl('/v1/catalogs', undefined, 'https://api.tasteray.com')).toBe(
      'https://api.tasteray.com/v1/catalogs'
    );
  });

  test('computes backoff wait time from Retry-After or epoch-ms X-RateLimit-Reset', () => {
    const withRetryAfter = new Headers({ 'Retry-After': '12' });
    expect(parseRateLimitWaitMs(withRetryAfter, 1_700_000_000_000)).toBe(12_000);

    const withEpochMsReset = new Headers({ 'X-RateLimit-Reset': '1700000004500' });
    expect(parseRateLimitWaitMs(withEpochMsReset, 1_700_000_000_000)).toBe(4_500);

    const pastReset = new Headers({ 'X-RateLimit-Reset': '1699999999000' });
    expect(parseRateLimitWaitMs(pastReset, 1_700_000_000_000)).toBe(0);
  });
});

describe('Ray Instant /v1/choose benchmark evaluator & examples', () => {
  test('passes inline Ray Instant response with custom_checks and structured issues flags', () => {
    const scenario = CHOOSE_BENCHMARK_SCENARIOS[0]!;
    const mockChoose: ChooseResponse = {
      results: [
        {
          rank: 1,
          item: {
            id: 'sku-decaf-ethiopia',
            name: 'Swiss Water Decaf Ethiopia Guji',
            vertical: 'coffee',
          },
          match_percent: 96,
          confidence_percent: 90,
          is_good_pick: 1,
          good_pick_probability: 0.96,
          will_delight: 1,
          delight_probability: 0.89,
          satisfaction_tier: 'top_pick',
          issues: { active: [], flags: { ...ZERO_FLAGS }, probabilities: { ...ZERO_PROBS } },
          custom_checks: {
            safe_after_3pm: { value: 1, probability: 0.98, confidence_percent: 98 },
            good_for_pourover: { value: 1, probability: 0.94, confidence_percent: 94 },
          },
          attribution_token: 'tr_attr_test_inline_1',
        },
        {
          rank: 2,
          item: {
            id: 'sku-high-caf-robusta',
            name: 'Midnight Rocket High-Caffeine Espresso',
            vertical: 'coffee',
          },
          match_percent: 4,
          confidence_percent: 95,
          is_good_pick: 0,
          good_pick_probability: 0.04,
          will_delight: 0,
          delight_probability: 0.01,
          satisfaction_tier: 'skip',
          issues: {
            active: ['too_intense', 'constraint_conflict'],
            flags: { ...ZERO_FLAGS, too_intense: 1, constraint_conflict: 1 },
            probabilities: { ...ZERO_PROBS, too_intense: 0.91, constraint_conflict: 0.97 },
          },
          custom_checks: {
            safe_after_3pm: { value: 0, probability: 0.02, confidence_percent: 98 },
            good_for_pourover: { value: 0, probability: 0.08, confidence_percent: 92 },
          },
        },
      ],
      summary: {
        evaluated_count: 4,
        returned_count: 2,
        good_picks_count: 1,
        delight_picks_count: 1,
      },
      meta: {
        request_id: 'req_choose_unit_1',
        processing_time_ms: 215,
        billing: {
          credits_charged: 0.5,
          base_credits: 0.5,
          grounding_credits: 0,
          model_tier: 'instant',
          profile_tier: 'anonymous',
          grounding_tier: 'off',
          billing_mode: 'credits',
        },
      },
    };

    const result = evaluateChooseResponse(scenario, mockChoose);
    expect(result.catalogFidelityPassed).toBe(true);
    expect(result.topPickConstraintPassed).toBe(true);
    expect(result.structuredOutputPassed).toBe(true);
    expect(result.customChecksPassed).toBe(true);
    expect(result.disqualifiedIssuesSummary).toContain('constraint_conflict');
  });

  test('passes Catalog Grounding response on demo-games-catalog with billing and recall metadata', () => {
    const scenario = CHOOSE_BENCHMARK_SCENARIOS[1]!;
    const mockCatalogChoose: ChooseResponse = {
      results: [
        {
          rank: 1,
          item: {
            id: 'game-hades-steam',
            name: 'Hades (Steam Key - GLOBAL)',
            vertical: 'games',
          },
          match_percent: 94,
          confidence_percent: 88,
          is_good_pick: 1,
          good_pick_probability: 0.94,
          will_delight: 1,
          delight_probability: 0.9,
          satisfaction_tier: 'top_pick',
          issues: { active: [], flags: { ...ZERO_FLAGS }, probabilities: { ...ZERO_PROBS } },
          custom_checks: {
            good_for_gift: { value: 1, probability: 0.92, confidence_percent: 92 },
          },
          explanation: {
            why_match: 'Crisp 35-minute runs and Steam Deck Verified controls under $20.',
            key_factors: ['Under $20 Steam GLOBAL key', '35-minute weekday session loop'],
          },
          attribution_token: 'tr_attr_catalog_1',
        },
      ],
      summary: {
        evaluated_count: 10,
        returned_count: 1,
        good_picks_count: 1,
        delight_picks_count: 1,
      },
      meta: {
        request_id: 'req_choose_cat_1',
        processing_time_ms: 280,
        catalog_grounding: {
          catalog_id: 'demo-games-catalog',
          total_catalog_items: 30,
          recalled_candidates: 10,
          recall_time_ms: 2,
          recall_mode: 'demo_builtin',
          live_check_used: false,
        },
        billing: {
          credits_charged: 1.5,
          base_credits: 0.5,
          grounding_credits: 1,
          model_tier: 'instant',
          profile_tier: 'anonymous',
          grounding_tier: 'catalog',
          billing_mode: 'credits',
        },
      },
    };

    const result = evaluateChooseResponse(scenario, mockCatalogChoose);
    expect(result.catalogFidelityPassed).toBe(true);
    expect(result.topPickConstraintPassed).toBe(true);
    expect(result.structuredOutputPassed).toBe(true);
    expect(result.customChecksPassed).toBe(true);
    expect(result.recalledCandidates).toBe(10);
    expect(result.totalCatalogItems).toBe(30);
  });

  test('fails topPickConstraintPassed when winner has active constraint_conflict even if disqualifiedTopIds is empty', () => {
    const scenario = CHOOSE_BENCHMARK_SCENARIOS[1]!;
    const conflictWinner: ChooseResponse = {
      results: [
        {
          rank: 1,
          item: {
            id: 'game-over-budget',
            name: 'Over-Budget Deluxe Edition',
            vertical: 'games',
          },
          match_percent: 80,
          confidence_percent: 85,
          is_good_pick: 1,
          good_pick_probability: 0.8,
          will_delight: 0,
          delight_probability: 0.4,
          satisfaction_tier: 'solid',
          issues: {
            active: ['too_expensive', 'constraint_conflict'],
            flags: { ...ZERO_FLAGS, too_expensive: 1, constraint_conflict: 1 },
            probabilities: { ...ZERO_PROBS, too_expensive: 0.9, constraint_conflict: 0.92 },
          },
          custom_checks: {
            good_for_gift: { value: 1, probability: 0.85, confidence_percent: 85 },
          },
        },
      ],
      summary: {
        evaluated_count: 10,
        returned_count: 1,
        good_picks_count: 1,
        delight_picks_count: 0,
      },
      meta: {
        request_id: 'req_choose_cat_conflict',
        catalog_grounding: {
          catalog_id: 'demo-games-catalog',
          total_catalog_items: 30,
          recalled_candidates: 10,
          recall_time_ms: 2,
          recall_mode: 'demo_builtin',
          live_check_used: false,
        },
      },
    };

    const result = evaluateChooseResponse(scenario, conflictWinner);
    expect(result.catalogFidelityPassed).toBe(true);
    expect(result.topPickConstraintPassed).toBe(false);
  });

  test('choose-instant and catalog-grounding builders produce valid request shapes', () => {
    const instantReq = buildChooseInstantRequest();
    expect(instantReq.items?.length).toBe(4);
    expect(instantReq.custom_checks?.length).toBe(2);
    expect(instantReq.options?.grounding).toBe(false);

    const catalogReq = buildCatalogChooseRequest({ explainTop: 2 });
    expect(catalogReq.catalog_id).toBe('demo-games-catalog');
    expect(catalogReq.options?.grounding).toBe('catalog');
    expect(catalogReq.options?.explain_top).toBe(2);
    expect(BUILT_IN_DEMO_CATALOGS).toEqual([
      'demo-games-catalog',
      'demo-movies-catalog',
      'demo-electronics-catalog',
    ]);

    const syncRecipe = buildCatalogSyncRecipe('store-games-prod');
    expect(syncRecipe.config.catalog_id).toBe('store-games-prod');
    expect(syncRecipe.config.feed_format).toBe('shopify_json');
    expect(syncRecipe.items.length).toBeGreaterThanOrEqual(2);
  });
});

describe('POST /v1/outcomes attribution & refund clawback helpers', () => {
  test('builds purchase and matching refund clawback payloads sharing order_id and attribution_token', () => {
    const shared = {
      requestId: 'req_1772370000000_abc123',
      itemId: 'game-balatro-steam',
      attributionToken: 'tr_attr_hmac_example',
      orderId: 'ord_20261218_001',
      valueUsd: 13.89,
      holdoutArm: 'treatment' as const,
    };

    const purchase = buildPurchaseOutcome(shared);
    const refund = buildRefundClawbackOutcome(shared);

    expect(purchase.event).toBe('purchased');
    expect(purchase.order_id).toBe(shared.orderId);
    expect(purchase.attribution_token).toBe(shared.attributionToken);
    expect(purchase.holdout_arm).toBe('treatment');
    expect(purchase.key_revealed).toBe(true);

    expect(refund.event).toBe('refunded');
    expect(refund.order_id).toBe(purchase.order_id);
    expect(refund.attribution_token).toBe(purchase.attribution_token);
    expect(refund.holdout_arm).toBe('treatment');
    expect(refund.value_usd).toBe(purchase.value_usd);
  });
});

describe('cold-start benchmark evaluator', () => {
  test('passes when returned items come strictly from catalog and respect negative constraints', () => {
    const scenario = BENCHMARK_SCENARIOS[0]!;
    const mockResponse: RecommendResponse = {
      recommendations: [
        {
          item: {
            id: 'sku-decaf-ethiopia',
            name: 'Swiss Water Decaf Ethiopia Guji',
            vertical: 'coffee',
            type: 'product',
          },
          explanation: {
            why_match:
              'Naturally decaffeinated light-roast Ethiopian beans match the late-afternoon pour-over preference.',
            key_factors: ['caffeine-free', 'floral Ethiopian profile'],
          },
          confidence: 0.94,
          attribution_token: 'tr_attr_rec_1',
        },
      ],
      meta: { request_id: 'req_unit_1' },
    };

    const result = evaluateRecommendResponse(scenario, mockResponse);
    expect(result.catalogFidelityPassed).toBe(true);
    expect(result.constraintPassed).toBe(true);
    expect(result.explanationsComplete).toBe(true);
  });

  test('fails catalog fidelity if model hallucinates an unsent item', () => {
    const scenario = BENCHMARK_SCENARIOS[0]!;
    const mockResponse: RecommendResponse = {
      recommendations: [
        {
          item: {
            id: 'sku-hallucinated',
            name: 'Invented Coffee Not In Catalog',
            vertical: 'coffee',
            type: 'product',
          },
          explanation: {
            why_match: 'Hallucinated item outside the catalog list.',
            key_factors: ['fake'],
          },
          confidence: 0.5,
        },
      ],
      meta: { request_id: 'req_unit_2' },
    };

    const result = evaluateRecommendResponse(scenario, mockResponse);
    expect(result.catalogFidelityPassed).toBe(false);
  });

  test('fails negative constraint check if disqualified SKU is returned', () => {
    const scenario = BENCHMARK_SCENARIOS[0]!;
    const mockResponse: RecommendResponse = {
      recommendations: [
        {
          item: {
            id: 'sku-high-caf-robusta',
            name: 'Midnight Rocket High-Caffeine Espresso',
            vertical: 'coffee',
            type: 'product',
          },
          explanation: {
            why_match: 'Strong espresso roast.',
            key_factors: ['dark roast'],
          },
          confidence: 0.4,
        },
      ],
      meta: { request_id: 'req_unit_3' },
    };

    const result = evaluateRecommendResponse(scenario, mockResponse);
    expect(result.catalogFidelityPassed).toBe(true);
    expect(result.constraintPassed).toBe(false);
  });
});

describe('repository examples, ForMe embeds & benchmark artifacts', () => {
  const root = resolve(import.meta.dir, '..');

  test('Shopify, WooCommerce, and React examples reference live widget.js and required data attributes', () => {
    const files = [
      'examples/forme/shopify-main-product.liquid',
      'examples/forme/woocommerce-functions.php',
      'examples/forme/ProductVerdictWidget.tsx',
    ];
    for (const rel of files) {
      const fullPath = resolve(root, rel);
      expect(existsSync(fullPath)).toBe(true);
      const content = readFileSync(fullPath, 'utf8');
      expect(content).toContain('https://forme.tasteray.com/widget.js');
      expect(content).toContain('data-tasteray-feature="for-me"');
      expect(content).toContain('data-tasteray-medium');
      expect(content).not.toContain('1,000 verdict checks');
      expect(content).not.toContain('1,000 checks/domain/month');
    }
  });

  test('new choose, catalog grounding, and outcomes examples exist across TS, Python, and cURL', () => {
    const expectedFiles = [
      'examples/typescript/choose-instant.ts',
      'examples/typescript/catalog-grounding-pipeline.ts',
      'examples/typescript/record-outcomes.ts',
      'examples/python/choose_instant.py',
      'examples/python/catalog_grounding.py',
      'examples/python/record_outcomes.py',
      'examples/curl/demo-choose.sh',
      'examples/curl/demo-choose-catalog.sh',
      'examples/curl/catalog-sync.sh',
      'examples/curl/record-outcomes.sh',
      'benchmarks/results/2026-12-18-live-benchmark.md',
    ];
    for (const rel of expectedFiles) {
      expect(existsSync(resolve(root, rel))).toBe(true);
    }
  });

  test('README uses current credit pricing, ForMe terms, and canonical discovery links', () => {
    const readme = readFileSync(resolve(root, 'README.md'), 'utf8');
    expect(readme).toContain('POST /v1/choose');
    expect(readme).toContain('demo-games-catalog');
    expect(readme).toContain('POST /v1/outcomes');
    expect(readme).toContain('1,000 credits/month (500 synced SKUs)');
    expect(readme).toContain('https://api.tasteray.com/SKILL.md');
    expect(readme).toContain('https://forme.tasteray.com/SKILL.md');
    expect(readme).toContain('https://api.tasteray.com/.well-known/ai-catalog.json');
    expect(readme).toContain('https://api.tasteray.com/mcp');
    expect(readme).toContain('2026-12-18-live-benchmark.md');
    expect(readme).not.toContain('1,000 checks/domain/month');
    expect(readme).not.toContain('1,000 requests/month');
  });
});
