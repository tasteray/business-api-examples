/**
 * Recipe 4: Single-item fit explanation ("Why does this SKU fit or miss this buyer?").
 * Run: bun run examples/typescript/explain-item.ts
 */
import { callTasteRay } from './client.js';
import type { ExplainResponse } from './client.js';

export async function runExplainItem() {
  return callTasteRay<ExplainResponse>('/v1/explain', {
    vertical: 'headphones',
    item: {
      name: 'Sony WH-1000XM5',
      type: 'product',
      metadata: {
        price_usd: 349,
        anc: true,
        foldable: false,
        battery_hours: 30,
        multipoint: true,
      },
    },
    context: {
      profile: 'Travels weekly by plane, works in loud open offices, packs light in a small sling bag, and switches between MacBook and iPhone.',
      constraints: { max_price_usd: 400 },
    },
    options: { depth: 'detailed', include_alternatives: true, fast: true, grounding: false },
  });
}

if (import.meta.main) {
  const { endpoint, latencyMs, data } = await runExplainItem();
  console.log(`Endpoint: ${endpoint} (${latencyMs}ms)`);
  console.log(JSON.stringify(data, null, 2));
}
