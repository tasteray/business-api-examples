/**
 * Recipe 3: Cross-format taste bridge (use a movie/TV seed to rank books & games).
 * Run: bun run examples/typescript/cross-format-bridge.ts
 */
import { callTasteRay } from './client.js';
import type { CatalogItem, RecommendResponse } from './client.js';

export const CROSS_MEDIA_CATALOG: Array<CatalogItem> = [
  {
    id: 'bk-piranesi',
    name: 'Piranesi',
    description: 'A quiet, haunting novel set inside an infinite labyrinth of classical halls and tides.',
    metadata: { format: 'book', author: 'Susanna Clarke', pages: 272 },
  },
  {
    id: 'gm-control',
    name: 'Control',
    description: 'Brutalist supernatural thriller game set inside a shifting federal bureau.',
    metadata: { format: 'video-game', studio: 'Remedy Entertainment', hours: 12 },
  },
  {
    id: 'gm-fifa-26',
    name: 'EA Sports FC',
    description: 'Competitive annual association football simulation.',
    metadata: { format: 'video-game', genre: 'sports' },
  },
  {
    id: 'bk-employees',
    name: 'The Employees',
    description: 'Short workplace sci-fi novel told through terse HR interviews aboard a spaceship.',
    metadata: { format: 'book', author: 'Olga Ravn', pages: 144 },
  },
];

export async function runCrossFormatBridge() {
  return callTasteRay<RecommendResponse>('/v1/recommend', {
    vertical: 'books and video games',
    context: {
      profile: 'Just finished Severance and wants books or games with the same eerie institutional architecture and mystery-box restraint.',
      preferences: ['uncanny architecture', 'dry workplace satire', 'philosophical mystery'],
    },
    items: CROSS_MEDIA_CATALOG,
    options: { count: 3, explanation_depth: 'brief', fast: true, grounding: false },
  });
}

if (import.meta.main) {
  const { endpoint, latencyMs, data } = await runCrossFormatBridge();
  console.log(`Endpoint: ${endpoint} (${latencyMs}ms)`);
  console.log(JSON.stringify(data, null, 2));
}
