"""Server-side Paper Bag Price Calculator engine.

PRIVACY: Vendor rates and the per-bag markup MUST remain strictly server-side
and must NEVER be returned in any API response, quote text, or error message.
"""

from __future__ import annotations

import math
from typing import Any, Dict, List, Optional, Tuple

_ADD = 3.0
DEFAULT_BUFFER = 2.5
BLOCK_CHARGE = 1850
MIN_QTY = 500
CUSTOM_SIZE = "Custom size"
PRESET_QUANTITIES = [500, 1000, 2000, 5000, 10000]

# (size, type, vendor_rate, min_qty, screen_charge, gold_printed)
_PRICE_LIST: List[Tuple[str, str, float, int, int, bool]] = [
    ("8x8x3", "Screen printed", 11.10, 500, 500, False),
    ("9x8x4", "Multi colour, 120 gsm", 10.50, 500, 0, False),
    ("9x8x4", "Multi colour, 190 gsm", 14.0, 500, 0, False),
    ("10x12x4", "Screen printed", 12.0, 500, 700, False),
    ("10x12x4", "Multi colour, 120 gsm", 13.50, 500, 0, False),
    ("10x12x4", "Multi colour, 190 gsm", 16.50, 500, 0, False),
    ("13x13x4", "Multi colour, 120 gsm", 14.30, 500, 0, False),
    ("14x10x4", "Multi colour, 120 gsm", 17.0, 500, 0, False),
    ("14x10x4", "Multi colour glossy, 190 gsm", 17.0, 500, 0, False),
    ("15x12x4", "Multi colour, 120 gsm", 16.50, 500, 0, False),
    ("15x12x4", "Multi colour, 190 gsm", 21.0, 500, 0, False),
    ("15x12x4", "Off-white with gold printing", 27.0, 500, 0, True),
    ("27x12x38 cm", "Laminated, 200 gsm", 24.60, 500, 0, False),
    ("27x12x38 cm", "Laminated, 250 gsm board", 27.50, 500, 0, False),
]


# --- Exact area-based estimate functions copied from Paper_Bag_Price_Calculator.html ---
def area(w: float, h: float, g: float) -> float:
    return 2 * (w + g) * (h + g)


A = {
    "s8": area(8, 8, 3),
    "s9": area(9, 8, 4),
    "s10": area(10, 12, 4),
    "s13": area(13, 13, 4),
    "s15": area(15, 12, 4),
    "lam": area(27 / 2.54, 38 / 2.54, 12 / 2.54),
}

# (type, known points [paper area in sq inch, vendor rate], has_screen_charge, gold_printed)
_CUSTOM_TYPES: List[Tuple[str, List[Tuple[float, float]], bool, bool]] = [
    ("Screen printed", [(A["s8"], 11.10), (A["s10"], 12.0)], True, False),
    ("Multi colour, 120 gsm", [(A["s9"], 10.50), (A["s10"], 13.50), (A["s13"], 14.30), (A["s15"], 16.50)], False, False),
    ("Multi colour, 190 gsm", [(A["s9"], 14.0), (A["s10"], 16.50), (A["s15"], 21.0)], False, False),
    ("Off-white with gold printing", [(A["s15"], 27.0)], False, True),
    ("Laminated, 200 gsm", [(A["lam"], 24.60)], False, False),
    ("Laminated, 250 gsm board", [(A["lam"], 27.50)], False, False),
]


# straight line between known sizes; never below the smallest known rate
def est(pts: List[Tuple[float, float]], x: float) -> float:
    f = pts[0]
    l = pts[-1]
    slope = (l[1] - f[1]) / (l[0] - f[0]) if len(pts) > 1 else (21 - 14) / (A["s15"] - A["s9"])
    # above the largest known size, never use a flatter rise than the 190 gsm rates show
    v = f[1] if x <= f[0] else l[1] + max(slope, (21 - 14) / (A["s15"] - A["s9"])) * (x - l[0])
    for i in range(1, len(pts)):
        a = pts[i - 1]
        b = pts[i]
        if x > f[0] and x > a[0] and x <= b[0]:
            v = a[1] + (b[1] - a[1]) * (x - a[0]) / (b[0] - a[0])
    return math.ceil(v * 2 - 1e-6) / 2


def format_inr(value: float) -> str:
    n = round(float(value), 2)
    neg = n < 0
    n = abs(n)
    has_frac = abs(n - int(n)) > 1e-9
    int_part = int(n)
    s = str(int_part)
    if len(s) > 3:
        last3 = s[-3:]
        rest = s[:-3]
        groups: List[str] = []
        while len(rest) > 2:
            groups.insert(0, rest[-2:])
            rest = rest[:-2]
        if rest:
            groups.insert(0, rest)
        formatted = ",".join(groups) + "," + last3
    else:
        formatted = s
    if has_frac:
        frac = f"{n:.2f}".split(".")[1]
        return f"{'-' if neg else ''}₹{formatted}.{frac}"
    return f"{'-' if neg else ''}₹{formatted}"


def format_int_in(value: int) -> str:
    return format_inr(value).replace("₹", "")


def _selling_price(vendor_rate: float, buffer_per_bag: float = 0.0) -> float:
    return round(vendor_rate + _ADD + max(0.0, float(buffer_per_bag or 0.0)), 2)


def get_public_meta(buffer_per_bag: float = DEFAULT_BUFFER) -> Dict[str, Any]:
    """Return size choices and selling-only price list (no vendor rates, no markup)."""
    buf = min(10.0, max(0.0, float(buffer_per_bag if buffer_per_bag is not None else DEFAULT_BUFFER)))
    seen: List[str] = []
    public_rows: List[Dict[str, Any]] = []
    for size, bag_type, vendor_rate, min_qty, screen_charge, gold_printed in _PRICE_LIST:
        if size not in seen:
            seen.append(size)
        public_rows.append(
            {
                "size": size,
                "type": bag_type,
                "selling_price": _selling_price(vendor_rate, buf),
                "min_qty": min_qty,
                "screen_charge": screen_charge,
                "gold_printed": gold_printed,
            }
        )
    return {
        "sizes": seen,
        "custom_size_label": CUSTOM_SIZE,
        "preset_quantities": PRESET_QUANTITIES,
        "min_qty": MIN_QTY,
        "block_charge": BLOCK_CHARGE,
        "default_buffer": DEFAULT_BUFFER,
        "buffer_per_bag": buf,
        "price_list": public_rows,
    }


def _format_dim(value: float) -> str:
    return str(int(value)) if abs(value - int(value)) < 1e-9 else f"{value:g}"


def calculate_estimate(
    *,
    size: str,
    qty: int,
    gold: bool = False,
    color_print: bool = True,
    buffer_per_bag: float = DEFAULT_BUFFER,
    unit: str = "inch",
    width: Optional[float] = None,
    height: Optional[float] = None,
    gusset: Optional[float] = None,
    selected_index: int = 0,
) -> Dict[str, Any]:
    """Compute selling prices and totals strictly on the server."""
    is_custom = size == CUSTOM_SIZE
    unit_clean = "cm" if unit == "cm" else "inch"
    qty_clean = max(0, int(qty or 0))
    ok_qty = qty_clean >= MIN_QTY
    buf = min(10.0, max(0.0, float(buffer_per_bag if buffer_per_bag is not None else DEFAULT_BUFFER)))

    rows: List[Tuple[str, str, float, int, int, bool]] = []
    sized = True
    size_label = size

    if is_custom:
        w = max(0.0, float(width or 0.0))
        h = max(0.0, float(height or 0.0))
        g = max(0.0, float(gusset or 0.0))
        sized = w > 0 and h > 0 and g > 0
        if sized:
            divisor = 2.54 if unit_clean == "cm" else 1.0
            x = area(w / divisor, h / divisor, g / divisor)
            size_label = f"{_format_dim(w)}x{_format_dim(h)}x{_format_dim(g)} {unit_clean}"
            for bag_type, pts, has_screen, gold_printed in _CUSTOM_TYPES:
                screen_charge = (500 if x <= A["s8"] else 700) if has_screen else 0
                rows.append((CUSTOM_SIZE, bag_type, est(pts, x), MIN_QTY, screen_charge, gold_printed))
    else:
        rows = [row for row in _PRICE_LIST if row[0] == size]

    options: List[Dict[str, Any]] = []
    for idx, (_sz, bag_type, vendor_rate, min_qty, screen_charge, gold_printed) in enumerate(rows):
        sell = _selling_price(vendor_rate, buf)
        effective_screen = screen_charge if color_print else 0
        block = BLOCK_CHARGE if (gold_printed or gold) else 0
        bags_subtotal = round(sell * qty_clean, 2)
        total = round(bags_subtotal + effective_screen + block, 2)
        options.append(
            {
                "index": idx,
                "type": bag_type,
                "selling_price": sell,
                "bags_subtotal": bags_subtotal,
                "screen_charge": effective_screen,
                "gold_block": block,
                "gold_printed": gold_printed,
                "min_qty": min_qty,
                "total": total,
            }
        )

    sel_idx = selected_index if 0 <= selected_index < len(options) else 0
    selected = options[sel_idx] if options else None

    quote_text = ""
    if selected and ok_qty:
        print_suffix = "" if color_print else ", plain (no color print)"
        gold_suffix = ", golden foiling" if (gold and not selected["gold_printed"]) else ""
        lines = [
            f"Paper bag {size_label}, {selected['type']}{print_suffix}{gold_suffix}",
            f"Bags: {format_int_in(qty_clean)} × {format_inr(selected['selling_price'])} = {format_inr(selected['bags_subtotal'])}",
        ]
        if selected["screen_charge"]:
            lines.append(f"Screen charges: {format_inr(selected['screen_charge'])}")
        if selected["gold_block"]:
            lines.append(f"Golden foiling block: {format_inr(selected['gold_block'])}")
        header = "Approximate estimate" if is_custom else "Estimate"
        note_line = "\nNote: No color print selected (screen charge waived)." if not color_print else ""
        quote_text = f"{header}\n" + "\n".join(lines) + f"\nTotal: {format_inr(selected['total'])}{note_line}"

    return {
        "size": size,
        "size_label": size_label,
        "is_custom": is_custom,
        "is_approximate": is_custom,
        "qty": qty_clean,
        "min_qty": MIN_QTY,
        "ok_qty": ok_qty,
        "sized": sized,
        "gold": bool(gold),
        "color_print": bool(color_print),
        "buffer_per_bag": buf,
        "block_charge_value": BLOCK_CHARGE,
        "options": options,
        "selected": selected,
        "quote_text": quote_text,
    }
