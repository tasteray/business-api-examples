#!/usr/bin/env bash
set -euo pipefail

# Authenticated Catalog Grounding sync recipe (0 ingestion credits; +1 cr per grounded query).
# Sync 500 to 1,000,000+ SKUs via incremental push batches or feed pulls
# (JSON, NDJSON, Shopify products.json, Google Merchant XML) + optional 180ms live_check_url.
: "${TASTERAY_API_KEY:?Set TASTERAY_API_KEY=reco_live_... first}"
BASE_URL="${TASTERAY_API_BASE_URL:-https://api.tasteray.com}"
CATALOG_ID="${CATALOG_ID:-store-games-staging}"

REGISTER_BODY=$(jq -n --arg catalog_id "${CATALOG_ID}" '{
  catalog_id: $catalog_id,
  name: "My Digital Games Storefront",
  vertical: "games",
  feed_format: "auto"
}')

echo "1) Register catalog namespace (${CATALOG_ID})..."
curl -sS --fail-with-body -X POST "${BASE_URL%/}/v1/catalogs" \
  -H "Content-Type: application/json" \
  -H "X-API-Key: ${TASTERAY_API_KEY}" \
  -d "${REGISTER_BODY}" | jq .

echo "2) Upsert SKUs (up to 1,000 SKUs/batch, 0 inference credits)..."
curl -sS --fail-with-body -X POST "${BASE_URL%/}/v1/catalogs/${CATALOG_ID}/items" \
  -H "Content-Type: application/json" \
  -H "X-API-Key: ${TASTERAY_API_KEY}" \
  -d '{
    "items": [
      {
        "id": "sku-hades-steam",
        "name": "Hades (Steam Key - GLOBAL)",
        "description": "Fast isometric action roguelite with crisp 35-minute runs. Steam Deck Verified.",
        "category": "roguelite",
        "price": 12.49,
        "currency": "USD",
        "in_stock": true,
        "region": "GLOBAL",
        "platform": "Steam",
        "tags": ["roguelite", "crisp combat", "short session", "steam deck verified"]
      },
      {
        "id": "sku-balatro-steam",
        "name": "Balatro (Steam Key - GLOBAL)",
        "description": "Poker roguelike deckbuilder with 25-minute runs and instant flow. Steam Deck Verified.",
        "category": "roguelite",
        "price": 13.89,
        "currency": "USD",
        "in_stock": true,
        "region": "GLOBAL",
        "platform": "Steam",
        "tags": ["roguelike", "deckbuilder", "short session", "steam deck verified"]
      }
    ]
  }' | jq .

CHOOSE_BODY=$(jq -n --arg catalog_id "${CATALOG_ID}" '{
  vertical: "games",
  catalog_id: $catalog_id,
  context: {
    profile: "Weekday Steam Deck player who loves crisp 30-minute roguelites under $20.",
    constraints: { max_price: 20, platform: "Steam", region: "GLOBAL" }
  },
  options: { count: 5, recall_limit: 25, grounding: "catalog", explain_top: 2 }
}')

echo "3) Run combined 3-stage pipeline (Catalog Recall -> Ray Instant -> Ray Fast explain_top: 2)..."
curl -sS --fail-with-body -X POST "${BASE_URL%/}/v1/choose" \
  -H "Content-Type: application/json" \
  -H "X-API-Key: ${TASTERAY_API_KEY}" \
  -d "${CHOOSE_BODY}" | jq .
