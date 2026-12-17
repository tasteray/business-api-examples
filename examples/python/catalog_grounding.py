"""TasteRay Business - Recommendation API — zero-dependency Python Catalog Grounding example.

Queries the built-in `demo-games-catalog` (keyless /v1/demo/choose when TASTERAY_API_KEY is unset,
or authenticated /v1/choose with combined 3-stage `options.explain_top: 2` when TASTERAY_API_KEY is set).
Also includes `sync_custom_catalog()` showing the 0-credit `/v1/catalogs` registration & upsert recipe.

Run:
    python3 examples/python/catalog_grounding.py
"""

from __future__ import annotations

import json
import os
import urllib.request

BASE_URL = os.environ.get("TASTERAY_API_BASE_URL", "https://api.tasteray.com").rstrip("/")
API_KEY = os.environ.get("TASTERAY_API_KEY", "").strip()


def _post_json(path: str, payload: dict, require_auth: bool = False) -> dict:
    if require_auth and not API_KEY:
        raise RuntimeError(f"Set TASTERAY_API_KEY=reco_live_... before calling {path}")
    headers = {"Content-Type": "application/json", "Accept": "application/json"}
    if API_KEY:
        headers["X-API-Key"] = API_KEY
    req = urllib.request.Request(
        f"{BASE_URL}{path}",
        data=json.dumps(payload).encode("utf-8"),
        headers=headers,
        method="POST",
    )
    with urllib.request.urlopen(req, timeout=45) as resp:
        return json.loads(resp.read().decode("utf-8"))


def choose_from_catalog(catalog_id: str = "demo-games-catalog") -> dict:
    path = "/v1/choose" if API_KEY else "/v1/demo/choose"
    payload = {
        "vertical": "games",
        "catalog_id": catalog_id,
        "context": {
            "profile": (
                "Plays 35 minutes on weekday nights on Steam Deck. Loved Hades and Balatro; "
                "wants crisp runs under $20."
            ),
            "preferences": ["roguelite", "crisp combat", "short session", "steam deck verified"],
            "constraints": {"max_price": 20, "platform": "Steam", "region": "GLOBAL"},
        },
        "custom_checks": [
            {
                "id": "good_for_gift",
                "question": "Is this a safe, high-delight gift for a Steam Deck player?",
            }
        ],
        "options": {
            "count": 5,
            "recall_limit": 10,
            "grounding": "catalog",
            # Stage L3 Ray Fast prose on the top 2 winners (authenticated /v1/choose; clamped to 0 on keyless demo)
            "explain_top": 2 if API_KEY else 0,
        },
    }
    return _post_json(path, payload)


def sync_custom_catalog(catalog_id: str = "store-games-staging") -> dict:
    """Register a custom catalog namespace and upsert SKUs (0 ingestion credits)."""
    created = _post_json(
        "/v1/catalogs",
        {
            "catalog_id": catalog_id,
            "name": "Digital Games Storefront",
            "vertical": "games",
            "feed_format": "auto",
        },
        require_auth=True,
    )
    upserted = _post_json(
        f"/v1/catalogs/{catalog_id}/items",
        {
            "items": [
                {
                    "id": "sku-hades-steam",
                    "name": "Hades (Steam Key - GLOBAL)",
                    "description": "Fast isometric action roguelite with crisp 35-minute runs. Steam Deck Verified.",
                    "category": "roguelite",
                    "price": 12.49,
                    "currency": "USD",
                    "in_stock": True,
                    "region": "GLOBAL",
                    "platform": "Steam",
                    "tags": ["roguelite", "crisp combat", "short session", "steam deck verified"],
                },
                {
                    "id": "sku-balatro-steam",
                    "name": "Balatro (Steam Key - GLOBAL)",
                    "description": "Poker roguelike deckbuilder with 25-minute runs. Steam Deck Verified.",
                    "category": "roguelite",
                    "price": 13.89,
                    "currency": "USD",
                    "in_stock": True,
                    "region": "GLOBAL",
                    "platform": "Steam",
                    "tags": ["roguelike", "deckbuilder", "short session", "steam deck verified"],
                },
            ]
        },
        require_auth=True,
    )
    return {"created": created, "upserted": upserted}


if __name__ == "__main__":
    print(json.dumps(choose_from_catalog(), indent=2))
