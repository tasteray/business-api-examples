/**
 * TasteRay Business - Recommendation API — Shared lightweight client helper.
 *
 * Uses authenticated `/v1/*` when `TASTERAY_API_KEY` is set, otherwise keyless
 * `/v1/demo/*` for `/v1/choose`, `/v1/recommend`, and `/v1/explain`.
 * Catalog management (`/v1/catalogs/*`) and outcome telemetry (`/v1/outcomes`)
 * always require `TASTERAY_API_KEY`.
 */
export const API_BASE_URL = (process.env.TASTERAY_API_BASE_URL ?? 'https://api.tasteray.com').replace(/\/+$/, '');

export type JsonValue = string | number | boolean | null | Array<JsonValue> | JsonObject;
export interface JsonObject {
  [key: string]: JsonValue;
}

export interface CatalogItem {
  id: string;
  name: string;
  description?: string;
  metadata?: JsonObject;
}

export interface HistoryItem {
  item: string;
  rating: string;
  metadata?: JsonObject;
}

export interface RecommendationContext {
  preferences?: Array<string>;
  profile?: string;
  constraints?: JsonObject;
  history?: Array<HistoryItem>;
  history_text?: string;
  user_id?: string;
  tasteray_profile_token?: string;
}

export type GroundingOption = boolean | 'catalog' | 'standard' | 'deep';
export type GroundingTier = 'off' | 'catalog' | 'standard' | 'deep';
export type ProfileTier = 'anonymous' | 'personal_profile' | 'tasteray_linked';
export type ModelTier = 'instant' | 'fast' | 'deep';
export type BillingMode = 'credits' | 'cps';

export interface BillingMeta {
  credits_charged: number;
  base_credits: number;
  grounding_credits: number;
  model_tier: ModelTier;
  profile_tier: ProfileTier;
  grounding_tier: GroundingTier;
  billing_mode: BillingMode;
}

export interface CatalogGrounding {
  catalog_id: string;
  total_catalog_items: number;
  recalled_candidates: number;
  recall_time_ms: number;
  recall_mode: 'hybrid_vector_fts' | 'fts_sql' | 'demo_builtin';
  live_check_used: boolean;
  live_check_status?: 'ok' | 'skipped' | 'fallback_cached';
  live_check_ms?: number;
}

export interface ResponseMeta {
  request_id: string;
  timestamp?: string;
  processing_time_ms?: number;
  prompt_version?: string;
  total_results?: number;
  catalog_grounding?: CatalogGrounding;
  billing?: BillingMeta;
  attribution_token?: string;
  notices?: Array<{ code: 'SLOW_RESPONSE'; message: string }>;
}

// ---------------------------------------------------------------------------
// POST /v1/choose (Ray Instant — sub-300ms discriminative reranker)
// ---------------------------------------------------------------------------

export type ChooseIssueCode =
  | 'too_expensive'
  | 'too_long'
  | 'too_intense'
  | 'too_complex'
  | 'style_mismatch'
  | 'constraint_conflict';

export type SatisfactionTier = 'skip' | 'weak' | 'solid' | 'great' | 'top_pick';

export interface ChooseCustomCheckInput {
  id: string;
  question: string;
}

export interface ChooseCustomCheckResult {
  value: 0 | 1;
  probability: number;
  confidence_percent: number;
}

export interface ChooseRequest {
  vertical: string;
  context: RecommendationContext;
  items?: Array<CatalogItem>;
  catalog_id?: string;
  custom_checks?: Array<ChooseCustomCheckInput>;
  options?: {
    count?: number;
    recall_limit?: number;
    grounding?: false | 'off' | 'catalog';
    explain_top?: number;
    language?: string;
  };
}

export interface ChosenItemResult {
  rank: number;
  item: {
    id: string;
    name: string;
    vertical: string;
    description?: string;
    metadata?: JsonObject;
  };
  match_percent: number;
  confidence_percent: number;
  is_good_pick: 0 | 1;
  good_pick_probability: number;
  will_delight: 0 | 1;
  delight_probability: number;
  satisfaction_tier: SatisfactionTier;
  issues: {
    active: Array<ChooseIssueCode>;
    flags: Record<ChooseIssueCode, 0 | 1>;
    probabilities: Record<ChooseIssueCode, number>;
  };
  custom_checks?: Record<string, ChooseCustomCheckResult>;
  explanation?: {
    why_match: string;
    key_factors: Array<string>;
  };
  attribution_token?: string;
}

export interface ChooseResponse {
  results: Array<ChosenItemResult>;
  summary: {
    evaluated_count: number;
    returned_count: number;
    good_picks_count: number;
    delight_picks_count: number;
  };
  meta: ResponseMeta;
}

// ---------------------------------------------------------------------------
// POST /v1/recommend & POST /v1/explain
// ---------------------------------------------------------------------------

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
    attribution_token?: string;
    metadata?: {
      taste_match_score?: number | null;
      mood_match?: string | null;
      emotional_appeal?: string | null;
      reasoning?: string | null;
    } | null;
  }>;
  meta: ResponseMeta;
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
  meta: ResponseMeta;
}

// ---------------------------------------------------------------------------
// Catalog Grounding (/v1/catalogs/*)
// ---------------------------------------------------------------------------

export type CatalogFeedFormat = 'auto' | 'json' | 'ndjson' | 'shopify_json' | 'google_merchant_xml';

export interface CatalogConfigRequest {
  catalog_id: string;
  name: string;
  vertical: string;
  feed_url?: string;
  feed_format?: CatalogFeedFormat;
  live_check_url?: string;
}

export interface CatalogItemInput {
  id: string;
  name: string;
  description?: string;
  category?: string;
  price?: number;
  currency?: string;
  in_stock?: boolean;
  region?: string;
  platform?: string;
  url?: string;
  image_url?: string;
  tags?: Array<string>;
  metadata?: JsonObject;
}

export interface CatalogUpsertItemsRequest {
  items?: Array<CatalogItemInput>;
  delete_ids?: Array<string>;
}

export interface CatalogSyncRequest {
  feed_url?: string;
  feed_format?: CatalogFeedFormat;
}

export interface CatalogSummary {
  catalog_id: string;
  name: string;
  vertical: string;
  item_count: number;
  sku_limit: number;
  built_in?: boolean;
  feed_url?: string | null;
  feed_format: CatalogFeedFormat;
  has_live_check: boolean;
  live_check_url?: string | null;
  last_synced_at?: string | null;
  created_at: string;
  updated_at: string;
}

export interface CatalogSingleResponse {
  catalog: CatalogSummary;
  meta: { request_id: string; timestamp: string };
}

export interface CatalogListResponse {
  catalogs: Array<CatalogSummary>;
  meta: { request_id: string; timestamp: string; total_results: number };
}

export interface CatalogUpsertResponse {
  catalog_id: string;
  upserted: number;
  deleted: number;
  indexed_vectors: number;
  item_count: number;
  sku_limit: number;
  meta: { request_id: string; timestamp: string };
}

export interface CatalogSyncResponse {
  catalog_id: string;
  source_url: string;
  parsed_items: number;
  upserted: number;
  indexed_vectors: number;
  item_count: number;
  sku_limit: number;
  meta: { request_id: string; timestamp: string };
}

export interface CatalogDeleteResponse {
  deleted: boolean;
  catalog_id: string;
  meta: { request_id: string; timestamp: string };
}

// ---------------------------------------------------------------------------
// POST /v1/outcomes (CPS / Holdout Attribution — 0 credits)
// ---------------------------------------------------------------------------

export type OutcomeEventType =
  | 'clicked'
  | 'add_to_cart'
  | 'purchased'
  | 'refunded'
  | 'engaged_stream'
  | 'trial_converted'
  | 'churn_saved';

export interface OutcomeRequest {
  request_id: string;
  item_id?: string;
  attribution_token?: string;
  event: OutcomeEventType;
  order_id?: string;
  value_usd?: number;
  currency?: string;
  holdout_arm?: 'treatment' | 'control';
  key_revealed?: boolean;
  metadata?: JsonObject;
}

export interface OutcomeResponse {
  recorded: boolean;
  duplicate: boolean;
  event: OutcomeEventType;
  request_id: string;
  meta: { request_id: string; timestamp: string };
}

// ---------------------------------------------------------------------------
// HTTP Helpers
// ---------------------------------------------------------------------------

export type DemoCapablePath = '/v1/choose' | '/v1/recommend' | '/v1/explain';

export function resolveEndpointUrl(
  path: string,
  apiKey?: string,
  baseUrl: string = API_BASE_URL
): string {
  const normalizedBase = baseUrl.replace(/\/+$/, '');
  const trimmedKey = apiKey?.trim();
  const isDemoCapable =
    path === '/v1/choose' || path === '/v1/recommend' || path === '/v1/explain';
  const resolvedPath =
    trimmedKey || !isDemoCapable ? path : path.replace('/v1/', '/v1/demo/');
  return `${normalizedBase}${resolvedPath}`;
}

/**
 * Compute backoff delay from HTTP 429 headers.
 * Note: `X-RateLimit-Reset` is a Unix timestamp in **milliseconds** (not seconds).
 */
export function parseRateLimitWaitMs(
  headers: Pick<Headers, 'get'>,
  nowMs: number = Date.now()
): number {
  const retryAfter = headers.get('Retry-After');
  if (retryAfter) {
    const seconds = Number(retryAfter);
    if (Number.isFinite(seconds) && seconds >= 0) {
      return Math.ceil(seconds * 1000);
    }
  }
  const resetMsRaw = headers.get('X-RateLimit-Reset');
  if (resetMsRaw) {
    const resetMs = Number(resetMsRaw);
    if (Number.isFinite(resetMs)) {
      return Math.max(0, Math.ceil(resetMs - nowMs));
    }
  }
  return 1000;
}

export interface ApiCallResult<TResponse> {
  endpoint: string;
  latencyMs: number;
  data: TResponse;
}

export async function callTasteRay<TResponse>(
  path: DemoCapablePath,
  payload: Record<string, unknown> | ChooseRequest
): Promise<ApiCallResult<TResponse>> {
  const apiKey = process.env.TASTERAY_API_KEY?.trim();
  const endpoint = resolveEndpointUrl(path, apiKey);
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

async function callAuthenticated<TResponse>(
  method: 'GET' | 'POST' | 'DELETE',
  path: string,
  payload?: unknown
): Promise<ApiCallResult<TResponse>> {
  const apiKey = process.env.TASTERAY_API_KEY?.trim();
  if (!apiKey) {
    throw new Error(
      `TASTERAY_API_KEY is required for ${method} ${path}. Mint a free key (1,000 credits/month, 500 synced SKUs) at https://api.tasteray.com/generate-key`
    );
  }

  const endpoint = `${API_BASE_URL}${path}`;
  const headers: Record<string, string> = {
    Accept: 'application/json',
    'X-API-Key': apiKey,
  };
  const init: RequestInit = {
    method,
    headers,
    signal: AbortSignal.timeout(45_000),
  };
  if (payload !== undefined) {
    headers['Content-Type'] = 'application/json';
    init.body = JSON.stringify(payload);
  }

  const startedAt = performance.now();
  const response = await fetch(endpoint, init);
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

/** Sub-300ms Ray Instant reranking (falls back to keyless `/v1/demo/choose` without an API key). */
export async function chooseItems(
  request: ChooseRequest
): Promise<ApiCallResult<ChooseResponse>> {
  return callTasteRay<ChooseResponse>('/v1/choose', request);
}

/** List synced catalogs plus the 3 built-in demo catalogs (`GET /v1/catalogs`). */
export async function listCatalogs(): Promise<ApiCallResult<CatalogListResponse>> {
  return callAuthenticated<CatalogListResponse>('GET', '/v1/catalogs');
}

/** Register or update a Catalog Grounding namespace (`POST /v1/catalogs`, 0 ingestion credits). */
export async function createCatalog(
  config: CatalogConfigRequest
): Promise<ApiCallResult<CatalogSingleResponse>> {
  return callAuthenticated<CatalogSingleResponse>('POST', '/v1/catalogs', config);
}

/** Inspect a catalog namespace (`GET /v1/catalogs/:catalog_id`). */
export async function getCatalog(
  catalogId: string
): Promise<ApiCallResult<CatalogSingleResponse>> {
  return callAuthenticated<CatalogSingleResponse>(
    'GET',
    `/v1/catalogs/${encodeURIComponent(catalogId)}`
  );
}

/** Delete a catalog namespace and its indexed SKUs (`DELETE /v1/catalogs/:catalog_id`). */
export async function deleteCatalog(
  catalogId: string
): Promise<ApiCallResult<CatalogDeleteResponse>> {
  return callAuthenticated<CatalogDeleteResponse>(
    'DELETE',
    `/v1/catalogs/${encodeURIComponent(catalogId)}`
  );
}

/** Push up to 1,000 SKUs or delete IDs incrementally (`POST /v1/catalogs/:catalog_id/items`, 0 credits). */
export async function upsertCatalogItems(
  catalogId: string,
  body: CatalogUpsertItemsRequest
): Promise<ApiCallResult<CatalogUpsertResponse>> {
  return callAuthenticated<CatalogUpsertResponse>(
    'POST',
    `/v1/catalogs/${encodeURIComponent(catalogId)}/items`,
    body
  );
}

/** Pull a JSON, NDJSON, Shopify `products.json`, or Google Merchant XML feed (`POST /v1/catalogs/:catalog_id/sync`, 0 credits). */
export async function syncCatalog(
  catalogId: string,
  body: CatalogSyncRequest = {}
): Promise<ApiCallResult<CatalogSyncResponse>> {
  return callAuthenticated<CatalogSyncResponse>(
    'POST',
    `/v1/catalogs/${encodeURIComponent(catalogId)}/sync`,
    body
  );
}

/** Record click, cart, purchase, refund clawback, or holdout outcome telemetry (`POST /v1/outcomes`, 0 credits). */
export async function recordOutcome(
  outcome: OutcomeRequest
): Promise<ApiCallResult<OutcomeResponse>> {
  return callAuthenticated<OutcomeResponse>('POST', '/v1/outcomes', outcome);
}
