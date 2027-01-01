"""Live reseller fancy mobile numbers BFF.

Mirrors the exact pricing markup and pattern analysis from creativa_numbers
while keeping RESELLER_TOKEN and supplier base prices strictly server-side.
"""

from __future__ import annotations

import json
import logging
import os
import re
import threading
import time
import urllib.error
import urllib.request
from datetime import datetime, timezone
from pathlib import Path
from typing import Dict, List, Optional, Set, Tuple

logger = logging.getLogger("cratevia.live_numbers")

BASE_DIR = Path(__file__).resolve().parent
UPSTREAM_URL = "https://www.vipnumberskerala.in/api/reseller/numbers"
UPSTREAM_TIMEOUT_S = 10
AUTO_CACHE_TTL_S = 60
SYNC_COOLDOWN_S = 5
ALLOWED_ENV_KEYS = {"RESELLER_TOKEN", "MARKUP_INR", "MARKUP_PERCENT"}
MOBILE_RE = re.compile(r"^\+?\d{6,15}$")
CURRENCY_RE = re.compile(r"^[A-Z]{3}$")

_lock = threading.Lock()
_state: Dict[str, object] = {
    "currency": "INR",
    "numbers": [],
    "last_synced_at": None,
    "last_synced_mono": 0.0,
    "last_attempt_mono": 0.0,
    "last_status": "idle",  # idle | ok | missing_token | unauthorized | upstream_error
    "last_error": None,
}


class _NoRedirectHandler(urllib.request.HTTPRedirectHandler):
    def redirect_request(self, req, fp, code, msg, headers, newurl):
        raise urllib.error.HTTPError(req.full_url, code, "Redirects are disallowed", headers, fp)


_opener = urllib.request.build_opener(_NoRedirectHandler())


def _load_local_env() -> None:
    env_path = (BASE_DIR / ".env.local").resolve()
    if not str(env_path).startswith(str(BASE_DIR.resolve()) + os.sep):
        return
    if not env_path.is_file():
        return
    try:
        for raw_line in env_path.read_text(encoding="utf-8").splitlines():
            line = raw_line.strip()
            if not line or line.startswith("#") or "=" not in line:
                continue
            key, val = line.split("=", 1)
            key = key.strip()
            if key not in ALLOWED_ENV_KEYS:
                continue
            if os.environ.get(key):
                continue
            val = val.strip()
            if len(val) >= 2 and val[0] == val[-1] and val[0] in ('"', "'"):
                val = val[1:-1]
            os.environ[key] = val
    except OSError:
        logger.warning("Could not read backend .env.local file.")


_load_local_env()


def _get_reseller_token() -> str:
    return (os.environ.get("RESELLER_TOKEN") or "").strip()


def _get_markup_inr() -> int:
    raw = os.environ.get("MARKUP_INR", "").strip()
    if not raw:
        return 0
    try:
        val = float(raw)
        if not (0 <= val <= 10_000_000):
            return 0
        return round(val)
    except ValueError:
        return 0


def _get_markup_percent() -> float:
    raw = os.environ.get("MARKUP_PERCENT", "").strip()
    if not raw:
        return 10.0
    try:
        val = float(raw)
        if not (0 <= val <= 500):
            return 10.0
        return val
    except ValueError:
        return 10.0


def _digits_only(value: str) -> str:
    return "".join(ch for ch in value if ch.isdigit())


def _format_number_spaced(raw: str) -> str:
    digits = _digits_only(raw)
    if len(digits) == 10:
        return f"{digits[:5]} {digits[5:]}"
    if len(digits) == 12 and digits.startswith("91"):
        local = digits[2:]
        return f"{local[:5]} {local[5:]}"
    return raw


def _format_inr(price: int) -> str:
    s = str(int(price))
    if len(s) <= 3:
        return f"₹{s}"
    last3 = s[-3:]
    rest = s[:-3]
    groups = []
    while len(rest) > 2:
        groups.append(rest[-2:])
        rest = rest[:-2]
    if rest:
        groups.append(rest)
    groups.reverse()
    return f"₹{','.join(groups)},{last3}"


def _digit_totals(d: str) -> Tuple[int, int]:
    total = sum(ord(ch) - 48 for ch in d if "0" <= ch <= "9")
    root = total
    while root >= 10:
        root = sum(int(c) for c in str(root))
    return total, root


def _has_consecutive_run(d: str, length: int) -> bool:
    if len(d) < length:
        return False
    run_asc = 1
    run_desc = 1
    for i in range(1, len(d)):
        prev_c = ord(d[i - 1])
        curr_c = ord(d[i])
        if curr_c == prev_c + 1:
            run_asc += 1
            run_desc = 1
        elif curr_c == prev_c - 1:
            run_desc += 1
            run_asc = 1
        else:
            run_asc = 1
            run_desc = 1
        if run_asc >= length or run_desc >= length:
            return True
    return False


def _has_full_mirror(d: str) -> bool:
    for length in range(10, 5, -2):
        if len(d) < length:
            continue
        for i in range(len(d) - length + 1):
            sub = d[i : i + length]
            if sub == sub[::-1] and len(set(sub)) >= 2:
                return True
    return False


def _has_abba(d: str) -> bool:
    for i in range(len(d) - 3):
        if d[i] == d[i + 3] and d[i + 1] == d[i + 2] and d[i] != d[i + 1]:
            return True
    return False


def _has_semi_mirror(d: str) -> bool:
    for i in range(len(d) - 5):
        a, b = d[i : i + 3], d[i + 3 : i + 6]
        if a == b and len(set(a)) >= 2:
            return True
    for i in range(len(d) - 4):
        sub = d[i : i + 5]
        if sub == sub[::-1] and sub[0] != sub[2] and len(set(sub)) >= 2:
            return True
    return False


def _has_abab(d: str) -> bool:
    for i in range(len(d) - 3):
        if d[i] == d[i + 2] and d[i + 1] == d[i + 3] and d[i] != d[i + 1]:
            return True
    return False


def _has_aabb(d: str) -> bool:
    for i in range(len(d) - 3):
        if d[i] == d[i + 1] and d[i + 2] == d[i + 3] and d[i] != d[i + 2]:
            return True
    return False


def analyze_mobile_number(raw: str) -> dict:
    all_digits = _digits_only(raw)
    d = all_digits[2:] if len(all_digits) == 12 and all_digits.startswith("91") else all_digits
    patterns: Set[str] = set()
    tags: List[str] = []
    vip_score = 0

    m5 = re.search(r"(\d)\1{4,}", d)
    m4 = re.search(r"(\d)\1{3}", d)
    m3 = re.search(r"(\d)\1{2}", d)
    if m5:
        patterns.update(("quad", "triple"))
        tags.append(f"Penta {m5.group(1)}")
        vip_score += 90
    elif m4:
        patterns.update(("quad", "triple"))
        tags.append(f"Quad {m4.group(1)}")
        vip_score += 65
    elif m3:
        patterns.add("triple")
        tags.append(f"Triple {m3.group(1)}")
        vip_score += 35

    if d.endswith("000"):
        patterns.add("ending_00")
        tags.append("Ends 000")
        vip_score += 45
    elif d.endswith("00"):
        patterns.add("ending_00")
        tags.append("Ends 00")
        vip_score += 22

    if "786" in d:
        patterns.add("lucky_786")
        tags.append("786")
        vip_score += 40

    is_full_mirror = _has_full_mirror(d)
    is_abba = _has_abba(d)
    if is_full_mirror or is_abba:
        patterns.add("mirror")
        tags.append("Mirror")
        vip_score += 48 if is_full_mirror else 30

    if _has_semi_mirror(d):
        patterns.add("semi_mirror")
        if not is_full_mirror and not is_abba:
            tags.append("Semi-Mirror")
        vip_score += 26

    if _has_abab(d):
        patterns.add("abab")
        tags.append("ABAB")
        vip_score += 28

    if _has_aabb(d):
        patterns.add("pairs")
        tags.append("Pairs")
        vip_score += 24

    if _has_consecutive_run(d, 4):
        patterns.add("sequential")
        tags.append("Run 4+")
        vip_score += 42
    elif _has_consecutive_run(d, 3):
        patterns.add("sequential")
        tags.append("Sequence")
        vip_score += 20

    if "4" not in d and "8" not in d:
        patterns.add("no_4_8")
        vip_score += 6

    total_sum, digit_sum = _digit_totals(d)
    primary_category = tags[0] if tags else "VIP"
    return {
        "digits": d,
        "display": _format_number_spaced(raw),
        "category": primary_category,
        "tags": tags[:3],
        "patterns": sorted(patterns),
        "vip_score": vip_score,
        "digit_sum": digit_sum,
        "total_sum": total_sum,
    }


def _transform_payload(data: object, markup_inr: int, markup_percent: float = 10.0) -> Tuple[str, List[dict]]:
    if not isinstance(data, dict) or not isinstance(data.get("numbers"), list):
        raise ValueError("Invalid upstream inventory format.")

    raw_curr = data.get("currency")
    currency = raw_curr.strip() if isinstance(raw_curr, str) and CURRENCY_RE.match(raw_curr.strip()) else "INR"

    seen: Set[str] = set()
    items: List[dict] = []

    for entry in data["numbers"]:
        if not isinstance(entry, dict):
            continue
        raw_num = entry.get("mobile_number")
        raw_price = entry.get("price")
        if not isinstance(raw_num, str):
            continue
        mobile = raw_num.strip()
        if not MOBILE_RE.match(mobile):
            continue
        if isinstance(raw_price, bool) or not isinstance(raw_price, (int, float)) or raw_price < 0:
            continue
        if mobile in seen:
            continue
        seen.add(mobile)

        selling_price = round((float(raw_price) * (1.0 + markup_percent / 100.0)) + markup_inr)
        analysis = analyze_mobile_number(mobile)
        items.append(
            {
                "mobile_number": mobile,
                "number_display": analysis["display"],
                "price": selling_price,
                "price_label": _format_inr(selling_price),
                "category": analysis["category"],
                "tags": analysis["tags"],
                "patterns": analysis["patterns"],
                "vip_score": analysis["vip_score"],
                "digit_sum": analysis["digit_sum"],
                "total_sum": analysis["total_sum"],
            }
        )

    # Sort best VIP score first by default for storefront showcase
    items.sort(key=lambda x: (-x["vip_score"], x["price"], x["mobile_number"]))
    return currency, items


def sync_live_numbers(force_refresh: bool = False) -> dict:
    token = _get_reseller_token()
    markup = _get_markup_inr()
    markup_pct = _get_markup_percent()

    if not token:
        with _lock:
            _state["last_status"] = "missing_token"
            _state["last_error"] = "Live number inventory token is not configured."
            return _build_response(cooldown=False)

    now = time.monotonic()
    with _lock:
        last_synced_mono = float(_state["last_synced_mono"])
        last_attempt_mono = float(_state["last_attempt_mono"])
        has_snapshot = _state["last_synced_at"] is not None

        if not force_refresh and has_snapshot and (now - last_synced_mono) < AUTO_CACHE_TTL_S:
            return _build_response(cooldown=False)

        if force_refresh and has_snapshot and (now - last_attempt_mono) < SYNC_COOLDOWN_S:
            return _build_response(cooldown=True)

        _state["last_attempt_mono"] = now

    req = urllib.request.Request(
        UPSTREAM_URL,
        method="GET",
        headers={
            "Authorization": f"Bearer {token}",
            "Accept": "application/json",
            "User-Agent": "CrateviaStudio/1.0",
        },
    )

    try:
        with _opener.open(req, timeout=UPSTREAM_TIMEOUT_S) as resp:
            raw_body = resp.read(5 * 1024 * 1024)
            data = json.loads(raw_body.decode("utf-8"))
        currency, items = _transform_payload(data, markup, markup_pct)
        with _lock:
            _state["currency"] = currency
            _state["numbers"] = items
            _state["last_synced_at"] = datetime.now(timezone.utc).isoformat()
            _state["last_synced_mono"] = time.monotonic()
            _state["last_status"] = "ok"
            _state["last_error"] = None
            return _build_response(cooldown=False)
    except urllib.error.HTTPError as exc:
        code = exc.code
        with _lock:
            if code in (401, 403):
                _state["last_status"] = "unauthorized"
                _state["last_error"] = "Live inventory is temporarily unavailable."
            else:
                _state["last_status"] = "upstream_error"
                _state["last_error"] = "Unable to refresh live numbers right now."
            logger.warning("Live numbers sync failed with HTTP %s", code)
            return _build_response(cooldown=False)
    except Exception:
        with _lock:
            _state["last_status"] = "upstream_error"
            _state["last_error"] = "Unable to reach live numbers inventory. Showing last snapshot if available."
            logger.warning("Live numbers sync failed (network or parse error).")
            return _build_response(cooldown=False)


def _build_response(cooldown: bool) -> dict:
    has_snapshot = _state["last_synced_at"] is not None
    status = str(_state["last_status"])
    return {
        "status": status,
        "stale": has_snapshot and status != "ok",
        "cooldown": cooldown,
        "message": _state["last_error"],
        "currency": _state["currency"],
        "count": len(_state["numbers"]),  # type: ignore[arg-type]
        "last_synced_at": _state["last_synced_at"],
        "numbers": _state["numbers"],
    }
