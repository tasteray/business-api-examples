/**
 * Recipe 2: Natural-language / mood discovery row over your own catalog.
 * Run: bun run examples/typescript/mood-discovery-row.ts
 */
import { callTasteRay } from './client.js';
import type { CatalogItem, RecommendResponse } from './client.js';

export const MOVIE_CATALOG: Array<CatalogItem> = [
  {
    id: 'mv-before-sunrise',
    name: 'Before Sunrise',
    description: 'Two strangers walk through Vienna talking until dawn.',
    metadata: { year: 1995, runtime_min: 101, mood: ['warm', 'talkative', 'intimate'] },
  },
  {
    id: 'mv-past-lives',
    name: 'Past Lives',
    description: 'Childhood sweethearts reconnect in New York decades apart.',
    metadata: { year: 2023, runtime_min: 106, mood: ['wistful', 'quiet', 'bittersweet'] },
  },
  {
    id: 'mv-mad-max',
    name: 'Mad Max: Fury Road',
    description: 'Relentless high-octane desert chase through a wasteland.',
    metadata: { year: 2015, runtime_min: 120, mood: ['adrenaline', 'loud', 'action'] },
  },
  {
    id: 'mv-lost-in-translation',
    name: 'Lost in Translation',
    description: 'Two jet-lagged visitors form a quiet bond in late-night Tokyo.',
    metadata: { year: 2003, runtime_min: 102, mood: ['nocturnal', 'gentle', 'melancholic'] },
  },
];

export async function runMoodDiscoveryRow() {
  return callTasteRay<RecommendResponse>('/v1/recommend', {
    vertical: 'movies',
    context: {
      profile: 'Rainy Sunday night, wants a quiet, emotionally resonant conversation film under 110 minutes with zero action scenes.',
      constraints: { runtime_max: 110, avoid: ['explosions', 'loud action'] },
    },
    items: MOVIE_CATALOG,
    options: { count: 3, explanation_depth: 'brief', fast: true, grounding: false },
  });
}

if (import.meta.main) {
  const { endpoint, latencyMs, data } = await runMoodDiscoveryRow();
  console.log(`Endpoint: ${endpoint} (${latencyMs}ms)`);
  console.log(JSON.stringify(data, null, 2));
}
