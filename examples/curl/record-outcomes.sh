#!/usr/bin/env bash
set -euo pipefail

# Server-to-server outcome telemetry & refund clawback (POST /v1/outcomes, 0 credits).
# Echo meta.request_id, item.id, and attribution_token (tr_attr_*) returned by
# /v1/choose, /v1/recommend, or /v1/explain.
: "${TASTERAY_API_KEY:?Set TASTERAY_API_KEY=reco_live_... first}"
: "${REQUEST_ID:?Set REQUEST_ID=req_... from a prior API response}"
: "${ITEM_ID:?Set ITEM_ID=... from the attributed API response}"
: "${ATTRIBUTION_TOKEN:?Set ATTRIBUTION_TOKEN=tr_attr_... from a prior API response}"

BASE_URL="${TASTERAY_API_BASE_URL:-https://api.tasteray.com}"
ORDER_ID="${ORDER_ID:-ord_demo_$(date +%Y%m%d_%H%M%S)}"
VALUE_USD="${VALUE_USD:-13.89}"

PURCHASE_BODY=$(jq -n \
  --arg request_id "${REQUEST_ID}" \
  --arg item_id "${ITEM_ID}" \
  --arg attribution_token "${ATTRIBUTION_TOKEN}" \
  --arg order_id "${ORDER_ID}" \
  --argjson value_usd "${VALUE_USD}" \
  '{
    request_id: $request_id,
    item_id: $item_id,
    attribution_token: $attribution_token,
    event: "purchased",
    order_id: $order_id,
    value_usd: $value_usd,
    currency: "USD",
    holdout_arm: "treatment",
    key_revealed: true,
    metadata: { placement: "steam-deck-shelf" }
  }')

echo "1) Record attributed purchase (treatment arm)..."
curl -sS --fail-with-body -X POST "${BASE_URL%/}/v1/outcomes" \
  -H "Content-Type: application/json" \
  -H "X-API-Key: ${TASTERAY_API_KEY}" \
  -d "${PURCHASE_BODY}" | jq .

REFUND_BODY=$(jq -n \
  --arg request_id "${REQUEST_ID}" \
  --arg item_id "${ITEM_ID}" \
  --arg attribution_token "${ATTRIBUTION_TOKEN}" \
  --arg order_id "${ORDER_ID}" \
  --argjson value_usd "${VALUE_USD}" \
  '{
    request_id: $request_id,
    item_id: $item_id,
    attribution_token: $attribution_token,
    event: "refunded",
    order_id: $order_id,
    value_usd: $value_usd,
    currency: "USD",
    holdout_arm: "treatment"
  }')

echo "2) Record refund clawback for the same order_id (90-day idempotency dedup)..."
curl -sS --fail-with-body -X POST "${BASE_URL%/}/v1/outcomes" \
  -H "Content-Type: application/json" \
  -H "X-API-Key: ${TASTERAY_API_KEY}" \
  -d "${REFUND_BODY}" | jq .
