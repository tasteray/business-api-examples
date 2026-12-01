"""TasteRay Business - Recommendation API — zero-dependency Python recommend example.

Run without a key (uses keyless /v1/demo/recommend):
    python3 examples/python/recommend_catalog.py

Run with a key (uses authenticated /v1/recommend):
    TASTERAY_API_KEY=reco_live_... python3 examples/python/recommend_catalog.py
"""

from __future__ import annotations

import json
import os
import urllib.request

BASE_URL = os.environ.get("TASTERAY_API_BASE_URL", "https://api.tasteray.com").rstrip("/")
API_KEY = os.environ.get("TASTERAY_API_KEY", "").strip()


def recommend_catalog() -> dict:
    endpoint = f"{BASE_URL}/v1/recommend" if API_KEY else f"{BASE_URL}/v1/demo/recommend"
    payload = {
        "vertical": "coffee",
        "context": {
            "profile": "Drinks afternoon pour-over, sensitive to caffeine after 2 PM, prefers fruity washed Ethiopian notes.",
            "constraints": {"caffeine_free": True},
        },
        "items": [
            {
                "id": "sku-decaf-ethiopia",
                "name": "Swiss Water Decaf Ethiopia Guji",
                "description": "Naturally decaffeinated washed Ethiopian beans with jasmine and peach notes.",
                "metadata": {"caffeine_free": True, "roast": "light"},
            },
            {
                "id": "sku-dark-espresso",
                "name": "Double-Shot Italian Espresso Blend",
                "description": "High-caffeine robusta-arabica dark roast with bitter cocoa punch.",
                "metadata": {"caffeine_free": False, "roast": "dark"},
            },
            {
                "id": "sku-decaf-colombia",
                "name": "Sugarcane Decaf Colombia Huila",
                "description": "Ethyl-acetate decaf with sweet caramel, orange zest, and clean finish.",
                "metadata": {"caffeine_free": True, "roast": "light-medium"},
            },
        ],
        "options": {"count": 2, "explanation_depth": "brief", "fast": True, "grounding": False},
    }

    headers = {"Content-Type": "application/json", "Accept": "application/json"}
    if API_KEY:
        headers["X-API-Key"] = API_KEY

    req = urllib.request.Request(
        endpoint,
        data=json.dumps(payload).encode("utf-8"),
        headers=headers,
        method="POST",
    )
    with urllib.request.urlopen(req, timeout=45) as resp:
        return json.loads(resp.read().decode("utf-8"))


if __name__ == "__main__":
    print(json.dumps(recommend_catalog(), indent=2))
