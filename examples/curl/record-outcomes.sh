#!/usr/bin/env bash
set -euo pipefail

# Server-to-server outcome telemetry & refund clawback (POST /v1/outcomes, 0 credits).
# Echo meta.request_id and attribution_token (tr_attr_*) returned by /v1/choose, /v1/recommend, or /v1/explain.
: "${TASTERAY_API_KEY:?Set TASTERAY_API_KEY=reco_live_... first}"
: "${REQUEST_ID:?Set REQUEST_ID=req_... from a prior API response}"
: "${ATTRIBUTION_TOKEN:?Set ATTRIBUTION_TOKEN=tr_attr_... from a prior API response}"

BASE_URL="${TASTERAY_API_BASE_URL:-https://api.tasteray.com}"
ORDER_ID="${ORDER_ID:-ord_demo_$(date +%Y%m%d_%H%M%S)}"

echo "1) Record attributed purchase (treatment arm)..."
curl -sS -X POST "${BASE_URL%/}/v1/outcomes" \
  -H "Content-Type: application/json" \
  -H "X-API-Key: ${TASTERAY_API_KEY}" \
  -d "{
    \"request_id\": \"${REQUEST_ID}\",
    \"item_id\": \"game-balatro-steam\",
    \"attribution_token\": \"${ATTRIBUTION_TOKEN}\",
    \"event\": \"purchased\",
    \"order_id\": \"${ORDER_ID}\",
    \"value_usd\": 13.89,
    \"currency\": \"USD\",
    \"holdout_arm\": \"treatment\",
    \"key_revealed\": true,
    \"metadata\": { \"placement\": \"steam-deck-shelf\" }
  }" | jq .

echo "2) Record refund clawback for the same order_id (90-day idempotency dedup)..."
curl -sS -X POST "${BASE_URL%/}/v1/outcomes" \
  -H "Content-Type: application/json" \
  -H "X-API-Key: ${TASTERAY_API_KEY}" \
  -d "{
    \"request_id\": \"${REQUEST_ID}\",
    \"item_id\": \"game-balatro-steam\",
    \"attribution_token\": \"${ATTRIBUTION_TOKEN}\",
    \"event\": \"refunded\",
    \"order_id\": \"${ORDER_ID}\",
    \"value_usd\": 13.89,
    \"currency\": \"USD\",
    \"holdout_arm\": \"treatment\"
  }" | jq .
