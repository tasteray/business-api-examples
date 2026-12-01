/**
 * TasteRay Business - Recommendation API — Shared lightweight client helper.
 * Uses authenticated /v1/* when TASTERAY_API_KEY is set, otherwise keyless /v1/demo/*.
 */
export const API_BASE_URL = (process.env.TASTERAY_API_BASE_URL ?? 'https://api.tasteray.com').replace(/\/+$/, '');

export interface CatalogItem {
  id: string;
  name: string;
  description?: string;
  metadata?: Record<string, string | number | boolean | Array<string>>;
}

export interface RecommendResponse {
  recommendations: Array<{
    item: {
      id?: string;
      name: string;
      vertical: string;
      type: string;
      metadata?: Record<string, unknown> | null;
    };
    explanation: {
      why_match: string;
      key_factors: Array<string>;
      potential_concerns?: Array<string> | null;
    };
    confidence: number;
  }>;
  meta: {
    request_id: string;
    processing_time_ms?: number;
  };
}

export interface ExplainResponse {
  explanation: {
    summary: string;
    detailed_reasoning: {
      taste_alignment: Array<string>;
      constraint_satisfaction: Array<string>;
      unique_factors: Array<string>;
    };
    potential_concerns: Array<string>;
    alternatives?: Array<{ name: string; reason: string; key_difference: string }> | null;
  };
  confidence: number;
  meta: {
    request_id: string;
    processing_time_ms?: number;
  };
}

export async function callTasteRay<TResponse>(
  path: '/v1/recommend' | '/v1/explain',
  payload: Record<string, unknown>
): Promise<{ endpoint: string; latencyMs: number; data: TResponse }> {
  const apiKey = process.env.TASTERAY_API_KEY?.trim();
  const resolvedPath = apiKey ? path : path.replace('/v1/', '/v1/demo/');
  const endpoint = `${API_BASE_URL}${resolvedPath}`;
  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
    Accept: 'application/json',
  };
  if (apiKey) {
    headers['X-API-Key'] = apiKey;
  }

  const startedAt = performance.now();
  const response = await fetch(endpoint, {
    method: 'POST',
    headers,
    body: JSON.stringify(payload),
    signal: AbortSignal.timeout(45_000),
  });
  const latencyMs = Math.round(performance.now() - startedAt);

  if (!response.ok) {
    throw new Error(`HTTP ${response.status} from ${endpoint}: ${await response.text()}`);
  }

  return {
    endpoint,
    latencyMs,
    data: (await response.json()) as TResponse,
  };
}
