/**
 * Recipe 1: "More Like This" catalog row with zero interaction history.
 * Run: bun run examples/typescript/more-like-this.ts
 */
import { callTasteRay } from './client.js';
import type { CatalogItem, RecommendResponse } from './client.js';

export const STREAMING_CANDIDATES: Array<CatalogItem> = [
  {
    id: 'cat-silo',
    name: 'Silo',
    description: 'Underground dystopian mystery series about forbidden truths and institutional control.',
    metadata: { format: 'tv-series', runtime_min: 50, tone: ['tense', 'cerebral', 'mystery'] },
  },
  {
    id: 'cat-devils-hour',
    name: 'Devs',
    description: 'Slow-burn tech-company thriller questioning determinism and corporate secrecy.',
    metadata: { format: 'tv-series', runtime_min: 52, tone: ['clinical', 'philosophical', 'eerie'] },
  },
  {
    id: 'cat-friends',
    name: 'Friends',
    description: 'Multi-camera studio sitcom about six young adults living in Manhattan.',
    metadata: { format: 'tv-series', runtime_min: 22, tone: ['cozy', 'light', 'laugh-track'] },
  },
  {
    id: 'cat-counterpart',
    name: 'Counterpart',
    description: 'Cold-war bureaucratic sci-fi espionage thriller with a parallel-world twist.',
    metadata: { format: 'tv-series', runtime_min: 55, tone: ['methodical', 'noir', 'workplace'] },
  },
];

export async function runMoreLikeThis() {
  return callTasteRay<RecommendResponse>('/v1/recommend', {
    vertical: 'tv-series',
    context: {
      preferences: ['corporate dystopia', 'clinical visual style', 'mystery box with emotional stakes'],
      history_text: 'Loved Severance for its unsettling office surrealism and layered mystery.',
      constraints: { avoid: ['sitcoms', 'laugh-track comedy'] },
    },
    items: STREAMING_CANDIDATES,
    options: { count: 3, explanation_depth: 'brief', fast: true, grounding: false },
  });
}

if (import.meta.main) {
  const { endpoint, latencyMs, data } = await runMoreLikeThis();
  console.log(`Endpoint: ${endpoint} (${latencyMs}ms)`);
  console.log(JSON.stringify(data, null, 2));
}
