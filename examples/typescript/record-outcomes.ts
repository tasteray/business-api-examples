/**
 * Recipe 7: Outcome telemetry & refund clawback (`POST /v1/outcomes`, 0 credits).
 *
 * Echoes `meta.request_id` and `attribution_token` (`tr_attr_*`) from `/v1/choose`,
 * `/v1/recommend`, or `/v1/explain` to attribute purchases, measure 85/15 randomized
 * holdout incrementality (`holdout_arm`), and deduct refunded orders via `order_id`
 * idempotency.
 *
 * Run with an API key:
 *   TASTERAY_API_KEY=reco_live_... bun run examples/typescript/record-outcomes.ts
 */
import { chooseItems, recordOutcome } from './client.js';
import type { OutcomeRequest } from './client.js';

export function buildPurchaseOutcome(params: {
  requestId: string;
  itemId: string;
  attributionToken: string;
  orderId: string;
  valueUsd: number;
  currency?: string;
  holdoutArm?: 'treatment' | 'control';
}): OutcomeRequest {
  return {
    request_id: params.requestId,
    item_id: params.itemId,
    attribution_token: params.attributionToken,
    event: 'purchased',
    order_id: params.orderId,
    value_usd: params.valueUsd,
    currency: params.currency ?? 'USD',
    holdout_arm: params.holdoutArm ?? 'treatment',
    key_revealed: true,
    metadata: { placement: 'steam-deck-shelf' },
  };
}

export function buildRefundClawbackOutcome(params: {
  requestId: string;
  itemId: string;
  attributionToken: string;
  orderId: string;
  valueUsd: number;
  currency?: string;
  holdoutArm?: 'treatment' | 'control';
}): OutcomeRequest {
  return {
    request_id: params.requestId,
    item_id: params.itemId,
    attribution_token: params.attributionToken,
    event: 'refunded',
    order_id: params.orderId,
    value_usd: params.valueUsd,
    currency: params.currency ?? 'USD',
    holdout_arm: params.holdoutArm ?? 'treatment',
  };
}

export async function runOutcomesLifecycle() {
  // 1. Fetch a ranked pick to obtain a live request_id and HMAC attribution_token
  const chosen = await chooseItems({
    vertical: 'games',
    catalog_id: 'demo-games-catalog',
    context: {
      profile: 'Weekday Steam Deck player looking for crisp roguelites under $20.',
      constraints: { max_price: 20, platform: 'Steam', region: 'GLOBAL' },
    },
    options: { count: 3, grounding: 'catalog' },
  });

  const winner = chosen.data.results[0];
  const attributionToken = winner?.attribution_token ?? chosen.data.meta.attribution_token;
  if (!winner || !attributionToken) {
    throw new Error('Expected a ranked winner with an attribution_token (set TASTERAY_API_KEY).');
  }

  const orderId = `ord_example_${Date.now()}`;
  const priceUsd =
    typeof winner.item.metadata?.price_usd === 'number' ? winner.item.metadata.price_usd : 14.99;

  // 2. Record the attributed purchase (treatment arm)
  const purchase = await recordOutcome(
    buildPurchaseOutcome({
      requestId: chosen.data.meta.request_id,
      itemId: winner.item.id,
      attributionToken,
      orderId,
      valueUsd: priceUsd,
      holdoutArm: 'treatment',
    })
  );

  // 3. Record a refund clawback tied to the exact same order_id
  const refund = await recordOutcome(
    buildRefundClawbackOutcome({
      requestId: chosen.data.meta.request_id,
      itemId: winner.item.id,
      attributionToken,
      orderId,
      valueUsd: priceUsd,
      holdoutArm: 'treatment',
    })
  );

  return { chosen, purchase, refund };
}

if (import.meta.main) {
  const result = await runOutcomesLifecycle();
  console.log(JSON.stringify(result, null, 2));
}
