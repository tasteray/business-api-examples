"""TasteRay Business - Recommendation API — zero-dependency Python /v1/outcomes example.

Demonstrates reporting an attributed purchase (`purchased`) and a matching refund clawback
(`refunded`) with HMAC `attribution_token` (`tr_attr_*`) and `holdout_arm` (`treatment` | `control`).
Consumes 0 credits.

Run:
    TASTERAY_API_KEY=reco_live_... python3 examples/python/record_outcomes.py
"""

from __future__ import annotations

import json
import os
import time
import urllib.request

BASE_URL = os.environ.get("TASTERAY_API_BASE_URL", "https://api.tasteray.com").rstrip("/")
API_KEY = os.environ.get("TASTERAY_API_KEY", "").strip()


def _post_authenticated(path: str, payload: dict) -> dict:
    if not API_KEY:
        raise RuntimeError("Set TASTERAY_API_KEY=reco_live_... before calling POST /v1/outcomes")
    req = urllib.request.Request(
        f"{BASE_URL}{path}",
        data=json.dumps(payload).encode("utf-8"),
        headers={
            "Content-Type": "application/json",
            "Accept": "application/json",
            "X-API-Key": API_KEY,
        },
        method="POST",
    )
    with urllib.request.urlopen(req, timeout=45) as resp:
        return json.loads(resp.read().decode("utf-8"))


def record_purchase_and_refund(
    request_id: str,
    item_id: str,
    attribution_token: str,
    order_id: str,
    value_usd: float,
    holdout_arm: str = "treatment",
) -> dict:
    purchase = _post_authenticated(
        "/v1/outcomes",
        {
            "request_id": request_id,
            "item_id": item_id,
            "attribution_token": attribution_token,
            "event": "purchased",
            "order_id": order_id,
            "value_usd": value_usd,
            "currency": "USD",
            "holdout_arm": holdout_arm,
            "key_revealed": True,
            "metadata": {"placement": "steam-deck-shelf"},
        },
    )
    refund = _post_authenticated(
        "/v1/outcomes",
        {
            "request_id": request_id,
            "item_id": item_id,
            "attribution_token": attribution_token,
            "event": "refunded",
            "order_id": order_id,
            "value_usd": value_usd,
            "currency": "USD",
            "holdout_arm": holdout_arm,
        },
    )
    return {"purchase": purchase, "refund": refund}


if __name__ == "__main__":
    chosen = _post_authenticated(
        "/v1/choose",
        {
            "vertical": "games",
            "catalog_id": "demo-games-catalog",
            "context": {
                "profile": "Weekday Steam Deck player looking for crisp roguelites under $20.",
                "constraints": {"max_price": 20, "platform": "Steam", "region": "GLOBAL"},
            },
            "options": {"count": 3, "grounding": "catalog"},
        },
    )
    winner = chosen["results"][0]
    token = winner.get("attribution_token") or chosen["meta"].get("attribution_token")
    price = float(winner.get("item", {}).get("metadata", {}).get("price_usd", 14.99))
    result = record_purchase_and_refund(
        request_id=chosen["meta"]["request_id"],
        item_id=winner["item"]["id"],
        attribution_token=token,
        order_id=f"ord_py_{int(time.time())}",
        value_usd=price,
    )
    print(json.dumps(result, indent=2))
