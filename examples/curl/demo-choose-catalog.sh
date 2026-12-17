#!/usr/bin/env bash
set -euo pipefail

# Catalog Grounding with built-in demo-games-catalog (Ray Instant + Catalog Grounding).
# Keyless demo clamps explain_top to 0; export TASTERAY_API_KEY to run the full 3-stage
# pipeline (Catalog recall -> Ray Instant rerank -> Ray Fast prose on options.explain_top: 2).
BASE_URL="${TASTERAY_API_BASE_URL:-https://api.tasteray.com}"
ENDPOINT="${BASE_URL%/}/v1/demo/choose"
AUTH_ARGS=()
EXPLAIN_TOP=0
if [[ -n "${TASTERAY_API_KEY:-}" ]]; then
  ENDPOINT="${BASE_URL%/}/v1/choose"
  AUTH_ARGS=(-H "X-API-Key: ${TASTERAY_API_KEY}")
  EXPLAIN_TOP=2
fi

curl -sS -X POST "${ENDPOINT}" \
  -H "Content-Type: application/json" \
  "${AUTH_ARGS[@]}" \
  -d "{
    \"vertical\": \"games\",
    \"catalog_id\": \"demo-games-catalog\",
    \"context\": {
      \"profile\": \"Plays 35 minutes on weekday nights on Steam Deck. Loved Hades and Balatro; wants crisp runs under \$20.\",
      \"preferences\": [\"roguelite\", \"crisp combat\", \"short session\", \"steam deck verified\"],
      \"constraints\": { \"max_price\": 20, \"platform\": \"Steam\", \"region\": \"GLOBAL\" }
    },
    \"custom_checks\": [
      { \"id\": \"good_for_gift\", \"question\": \"Is this a safe, high-delight gift for a Steam Deck player?\" }
    ],
    \"options\": {
      \"count\": 5,
      \"recall_limit\": 10,
      \"grounding\": \"catalog\",
      \"explain_top\": ${EXPLAIN_TOP}
    }
  }" | jq .
