"""TasteRay Business - Recommendation API — zero-dependency Python Ray Instant (/v1/choose) example.

Run without a key (uses keyless /v1/demo/choose):
    python3 examples/python/choose_instant.py

Run with a key (uses authenticated /v1/choose):
    TASTERAY_API_KEY=reco_live_... python3 examples/python/choose_instant.py
"""

from __future__ import annotations

import json
import os
import urllib.request

BASE_URL = os.environ.get("TASTERAY_API_BASE_URL", "https://api.tasteray.com").rstrip("/")
API_KEY = os.environ.get("TASTERAY_API_KEY", "").strip()


def choose_instant() -> dict:
    endpoint = f"{BASE_URL}/v1/choose" if API_KEY else f"{BASE_URL}/v1/demo/choose"
    payload = {
        "vertical": "coffee",
        "context": {
            "profile": (
                "Brewing afternoon pour-over after 3 PM. Strictly avoids caffeine late in the day "
                "and loves floral Ethiopian notes under $24."
            ),
            "preferences": ["decaf", "light roast", "floral notes", "pour-over"],
            "constraints": {"caffeine_free": True, "max_price_usd": 24},
        },
        "items": [
            {
                "id": "sku-decaf-ethiopia",
                "name": "Swiss Water Decaf Ethiopia Guji",
                "description": "Naturally decaffeinated light-roast Ethiopian beans with jasmine, peach, and bergamot.",
                "metadata": {"caffeine_free": True, "roast": "light", "price_usd": 21},
            },
            {
                "id": "sku-high-caf-robusta",
                "name": "Midnight Rocket High-Caffeine Espresso",
                "description": "Extra-caffeinated dark robusta blend engineered for maximum caffeine kick.",
                "metadata": {"caffeine_free": False, "roast": "dark", "price_usd": 16},
            },
            {
                "id": "sku-luxury-geisha",
                "name": "Reserve Panama Geisha Whole Bean (Caffeinated)",
                "description": "Single-estate caffeinated competition lot priced for collectors.",
                "metadata": {"caffeine_free": False, "roast": "light", "price_usd": 68},
            },
            {
                "id": "sku-decaf-colombia",
                "name": "Sugarcane Decaf Colombia Huila",
                "description": "Clean ethyl-acetate decaf with sweet caramel, mandarin zest, and low acidity.",
                "metadata": {"caffeine_free": True, "roast": "light-medium", "price_usd": 19},
            },
        ],
        "custom_checks": [
            {
                "id": "safe_after_3pm",
                "question": "Is this coffee safe for a strict caffeine-free afternoon drinker?",
            },
            {
                "id": "good_for_pourover",
                "question": "Does this roast profile shine as a floral filter pour-over?",
            },
        ],
        "options": {"count": 4, "grounding": False},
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
    print(json.dumps(choose_instant(), indent=2))
