/**
 * Recipe 6: Catalog Grounding (`/v1/catalogs/*` + `catalog_id`) and combined 3-stage pipeline:
 *   Stage L1 (40-80ms): Hybrid vector + full-text recall from 500 to 1,000,000+ SKUs
 *   Stage L2 (150-300ms): Ray Instant (`POST /v1/choose`) scores and ranks candidates
 *   Stage L3 (optional): `options.explain_top: 2` attaches Ray Fast written prose to top 2 winners
 *
 * Run without a key (uses built-in `demo-games-catalog` on keyless `/v1/demo/choose`):
 *   bun run examples/typescript/catalog-grounding-pipeline.ts
 *
 * Run with a key to also enable `options.explain_top: 2` (or pass `--sync` to register & upsert a custom catalog):
 *   TASTERAY_API_KEY=reco_live_... bun run examples/typescript/catalog-grounding-pipeline.ts
 */
import {
  chooseItems,
  createCatalog,
  syncCatalog,
  upsertCatalogItems,
} from './client.js';
import type {
  CatalogConfigRequest,
  CatalogItemInput,
  ChooseRequest,
} from './client.js';

export const BUILT_IN_DEMO_CATALOGS = [
  'demo-games-catalog',
  'demo-movies-catalog',
  'demo-electronics-catalog',
] as const;

export function buildCatalogChooseRequest(options?: {
  catalogId?: string;
  explainTop?: number;
}): ChooseRequest {
  const explainTop = options?.explainTop ?? (process.env.TASTERAY_API_KEY?.trim() ? 2 : 0);
  return {
    vertical: 'games',
    catalog_id: options?.catalogId ?? 'demo-games-catalog',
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
    options: {
      count: 5,
      recall_limit: 10,
      grounding: 'catalog',
      explain_top: explainTop,
    },
  };
}

export function buildCatalogSyncRecipe(catalogId = 'store-games-staging'): {
  config: CatalogConfigRequest;
  items: Array<CatalogItemInput>;
} {
  return {
    config: {
      catalog_id: catalogId,
      name: 'Digital Games Storefront',
      vertical: 'games',
      feed_url: 'https://store.example.com/products.json',
      feed_format: 'shopify_json',
      live_check_url: 'https://store.example.com/api/tasteray-live-check',
    },
    items: [
      {
        id: 'sku-hades-steam',
        name: 'Hades (Steam Key - GLOBAL)',
        description:
          'Fast isometric action roguelite with crisp 35-minute runs. Steam Deck Verified.',
        category: 'roguelite',
        price: 12.49,
        currency: 'USD',
        in_stock: true,
        region: 'GLOBAL',
        platform: 'Steam',
        tags: ['roguelite', 'crisp combat', 'short session', 'steam deck verified'],
      },
      {
        id: 'sku-balatro-steam',
        name: 'Balatro (Steam Key - GLOBAL)',
        description:
          'Poker roguelike deckbuilder with 25-minute runs and instant flow. Steam Deck Verified.',
        category: 'roguelite',
        price: 13.89,
        currency: 'USD',
        in_stock: true,
        region: 'GLOBAL',
        platform: 'Steam',
        tags: ['roguelike', 'deckbuilder', 'short session', 'steam deck verified'],
      },
    ],
  };
}

/**
 * Authenticated sync recipe: register a catalog, push SKUs (0 ingestion credits),
 * optionally trigger a Shopify / Google Merchant XML / NDJSON feed pull, then query it.
 */
export async function syncAndQueryCustomCatalog(catalogId = 'store-games-staging', pullFeed = false) {
  const { config, items } = buildCatalogSyncRecipe(catalogId);
  const created = await createCatalog({
    catalog_id: config.catalog_id,
    name: config.name,
    vertical: config.vertical,
    ...(pullFeed && config.feed_url ? { feed_url: config.feed_url, feed_format: config.feed_format } : {}),
  });
  const upserted = await upsertCatalogItems(catalogId, { items });
  const synced = pullFeed ? await syncCatalog(catalogId) : null;
  const chosen = await chooseItems(buildCatalogChooseRequest({ catalogId, explainTop: 2 }));
  return { created, upserted, synced, chosen };
}

export async function runDemoCatalogGrounding() {
  return chooseItems(buildCatalogChooseRequest());
}

if (import.meta.main) {
  if (process.argv.includes('--sync')) {
    const out = await syncAndQueryCustomCatalog();
    console.log(JSON.stringify(out, null, 2));
  } else {
    const { endpoint, latencyMs, data } = await runDemoCatalogGrounding();
    console.log(`Endpoint: ${endpoint} (${latencyMs}ms)`);
    if (data.meta.catalog_grounding) {
      const cg = data.meta.catalog_grounding;
      console.log(
        `Catalog Grounding: ${cg.catalog_id} (${cg.recalled_candidates}/${cg.total_catalog_items} recalled in ${cg.recall_time_ms}ms via ${cg.recall_mode})`
      );
    }
    console.log(JSON.stringify(data, null, 2));
  }
}
