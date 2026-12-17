#!/usr/bin/env bash
set -euo pipefail

# Keyless Ray Instant sub-300ms reranking with custom_checks & structured issues flags.
# Automatically switches to authenticated /v1/choose when TASTERAY_API_KEY is set.
# IP limit when keyless: 5 req/min, 25 req/day.
BASE_URL="${TASTERAY_API_BASE_URL:-https://api.tasteray.com}"
ENDPOINT="${BASE_URL%/}/v1/demo/choose"
AUTH_ARGS=()
if [[ -n "${TASTERAY_API_KEY:-}" ]]; then
  ENDPOINT="${BASE_URL%/}/v1/choose"
  AUTH_ARGS=(-H "X-API-Key: ${TASTERAY_API_KEY}")
fi

curl -sS -X POST "${ENDPOINT}" \
  -H "Content-Type: application/json" \
  "${AUTH_ARGS[@]}" \
  -d '{
    "vertical": "coffee",
    "context": {
      "profile": "Brewing afternoon pour-over after 3 PM. Strictly avoids caffeine late in the day and loves floral Ethiopian notes under $24.",
      "preferences": ["decaf", "light roast", "floral notes", "pour-over"],
      "constraints": { "caffeine_free": true, "max_price_usd": 24 }
    },
    "items": [
      {
        "id": "sku-decaf-ethiopia",
        "name": "Swiss Water Decaf Ethiopia Guji",
        "description": "Naturally decaffeinated light-roast Ethiopian beans with jasmine, peach, and bergamot.",
        "metadata": { "caffeine_free": true, "roast": "light", "price_usd": 21 }
      },
      {
        "id": "sku-high-caf-robusta",
        "name": "Midnight Rocket High-Caffeine Espresso",
        "description": "Extra-caffeinated dark robusta blend engineered for maximum caffeine kick.",
        "metadata": { "caffeine_free": false, "roast": "dark", "price_usd": 16 }
      },
      {
        "id": "sku-luxury-geisha",
        "name": "Reserve Panama Geisha Whole Bean (Caffeinated)",
        "description": "Single-estate caffeinated competition lot priced for collectors.",
        "metadata": { "caffeine_free": false, "roast": "light", "price_usd": 68 }
      },
      {
        "id": "sku-decaf-colombia",
        "name": "Sugarcane Decaf Colombia Huila",
        "description": "Clean ethyl-acetate decaf with sweet caramel, mandarin zest, and low acidity.",
        "metadata": { "caffeine_free": true, "roast": "light-medium", "price_usd": 19 }
      }
    ],
    "custom_checks": [
      { "id": "safe_after_3pm", "question": "Is this coffee safe for a strict caffeine-free afternoon drinker?" },
      { "id": "good_for_pourover", "question": "Does this roast profile shine as a floral filter pour-over?" }
    ],
    "options": { "count": 4, "grounding": false }
  }' | jq .
