#!/usr/bin/env bash
set -euo pipefail

# Keyless single-item explanation smoke test (IP limited: 5/min, 25/day)
curl -sS -X POST https://api.tasteray.com/v1/demo/explain \
  -H "Content-Type: application/json" \
  -d '{
    "vertical": "headphones",
    "item": {
      "name": "Sony WH-1000XM5",
      "type": "product",
      "metadata": { "price_usd": 349, "anc": true, "foldable": false }
    },
    "context": {
      "user_preferences": ["active noise cancellation", "long-haul flights", "compact packing"]
    },
    "options": { "depth": "detailed", "fast": true, "grounding": false }
  }' | jq .
