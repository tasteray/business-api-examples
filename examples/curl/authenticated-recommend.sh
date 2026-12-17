#!/usr/bin/env bash
set -euo pipefail

# Authenticated catalog ranking example.
# Get a free API key — 1,000 credits/month (500 synced SKUs) — at https://api.tasteray.com/generate-key
: "${TASTERAY_API_KEY:?Set TASTERAY_API_KEY=reco_live_... first}"

curl -sS -X POST https://api.tasteray.com/v1/recommend \
  -H "Content-Type: application/json" \
  -H "X-API-Key: ${TASTERAY_API_KEY}" \
  -d '{
    "vertical": "books",
    "context": {
      "profile": "Enjoys hard sci-fi with practical problem solving and hopeful stakes.",
      "constraints": { "avoid": ["grimdark"] }
    },
    "items": [
      { "id": "bk-1", "name": "Project Hail Mary", "description": "Astronaut engineers survival using physics and teamwork." },
      { "id": "bk-2", "name": "Blood Meridian", "description": "Violent bleak anti-western across the borderlands." },
      { "id": "bk-3", "name": "The Martian", "description": "Stranded botanist survives on Mars with ingenuity." }
    ],
    "options": { "count": 2, "explanation_depth": "detailed", "fast": true, "grounding": false }
  }' | jq .
