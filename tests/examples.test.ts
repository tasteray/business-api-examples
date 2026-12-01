import { describe, expect, test } from 'bun:test';
import { existsSync, readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import {
  BENCHMARK_SCENARIOS,
  evaluateRecommendResponse,
} from '../benchmarks/cold-start-explainability.js';
import type { RecommendResponse } from '../examples/typescript/client.js';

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
            why_match: 'Naturally decaffeinated light-roast Ethiopian beans match the late-afternoon pour-over preference.',
            key_factors: ['caffeine-free', 'floral Ethiopian profile'],
          },
          confidence: 0.94,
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

describe('ForMe e-commerce snippets', () => {
  test('Shopify, WooCommerce, and React examples reference live widget.js and required data attributes', () => {
    const root = resolve(import.meta.dir, '..');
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
    }
  });
});
