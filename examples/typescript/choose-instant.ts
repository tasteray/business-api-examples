/**
 * Recipe 5: Sub-300ms Ray Instant reranking (`POST /v1/choose` / `/v1/demo/choose`)
 * with calibrated `match_percent`, `confidence_percent`, `0/1` pick/delight flags,
 * structured `issues`, and caller-defined `custom_checks`.
 *
 * Run without a key (uses keyless /v1/demo/choose):
 *   bun run examples/typescript/choose-instant.ts
 */
import { chooseItems } from './client.js';
import type { CatalogItem, ChooseRequest } from './client.js';

export const COFFEE_CHOOSE_ITEMS: Array<CatalogItem> = [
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
    id: 'sku-luxury-geisha',
    name: 'Reserve Panama Geisha Whole Bean (Caffeinated)',
    description: 'Single-estate caffeinated competition lot priced for collectors.',
    metadata: { caffeine_free: false, roast: 'light', price_usd: 68 },
  },
  {
    id: 'sku-decaf-colombia',
    name: 'Sugarcane Decaf Colombia Huila',
    description: 'Clean ethyl-acetate decaf with sweet caramel, mandarin zest, and low acidity.',
    metadata: { caffeine_free: true, roast: 'light-medium', price_usd: 19 },
  },
];

export function buildChooseInstantRequest(): ChooseRequest {
  return {
    vertical: 'coffee',
    context: {
      profile:
        'Brewing afternoon pour-over after 3 PM. Strictly avoids caffeine late in the day and loves floral Ethiopian notes under $24.',
      preferences: ['decaf', 'light roast', 'floral notes', 'pour-over'],
      constraints: { caffeine_free: true, max_price_usd: 24 },
    },
    items: COFFEE_CHOOSE_ITEMS,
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
  };
}

export async function runChooseInstant() {
  return chooseItems(buildChooseInstantRequest());
}

if (import.meta.main) {
  const { endpoint, latencyMs, data } = await runChooseInstant();
  console.log(`Endpoint: ${endpoint} (${latencyMs}ms)`);
  for (const r of data.results) {
    const issues = r.issues.active.length > 0 ? r.issues.active.join(', ') : 'none';
    const custom = r.custom_checks
      ? Object.entries(r.custom_checks)
          .map(([k, v]) => `${k}=${v.value} (${v.confidence_percent}%)`)
          .join(', ')
      : '';
    console.log(
      `#${r.rank} ${r.item.name} — match=${r.match_percent}% conf=${r.confidence_percent}% ` +
        `good=${r.is_good_pick} delight=${r.will_delight} tier=${r.satisfaction_tier} ` +
        `issues=[${issues}]${custom ? ` checks=[${custom}]` : ''}`
    );
  }
}
