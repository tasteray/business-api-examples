#!/usr/bin/env bash
set -euo pipefail

# Keyless cold-start recommendation smoke test (IP limited: 5/min, 25/day)
curl -sS -X POST https://api.tasteray.com/v1/demo/recommend \
  -H "Content-Type: application/json" \
  -d '{
    "vertical": "movies",
    "context": {
      "preferences": ["slow-burn sci-fi", "philosophical mystery", "practical visuals"],
      "constraints": { "runtime_max": 130 }
    },
    "options": { "count": 3, "explanation_depth": "brief", "fast": true, "grounding": false }
  }' | jq .
