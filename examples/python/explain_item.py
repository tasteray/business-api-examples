"""TasteRay Business - Recommendation API — zero-dependency Python explain example."""

from __future__ import annotations

import json
import os
import urllib.request

BASE_URL = os.environ.get("TASTERAY_API_BASE_URL", "https://api.tasteray.com").rstrip("/")
API_KEY = os.environ.get("TASTERAY_API_KEY", "").strip()


def explain_item() -> dict:
    endpoint = f"{BASE_URL}/v1/explain" if API_KEY else f"{BASE_URL}/v1/demo/explain"
    payload = {
        "vertical": "books",
        "item": {
            "name": "Project Hail Mary",
            "type": "book",
            "metadata": {"author": "Andy Weir", "pages": 496, "genre": "hard sci-fi"},
        },
        "context": {
            "user_preferences": ["optimistic problem-solving", "science grounded in physics", "fast pacing"],
            "constraints": {"avoid": ["grimdark cynicism"]},
        },
        "options": {"depth": "detailed", "fast": True, "grounding": False},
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
    print(json.dumps(explain_item(), indent=2))
