"""Server-side Cloth Bags Price Calculator engine.

PRIVACY: Base/cost prices and the owner markup per bag MUST remain strictly
server-side and MUST NEVER be returned to regular admins or customers.
"""

from __future__ import annotations

from typing import Any, Dict, List, Tuple

from paper_bag_pricing import format_inr, format_int_in

MIN_QTY = 50
BOARD_CHARGE = 500
PRESET_QUANTITIES = [50, 100, 250, 500, 1000]
COURIER_NOTE = "Courier charge added when bags are ready"

# (id, size_group, size_label, variant_label, cost_price, print_group)
# print_group "ABC": single=5, multi=20  |  "D": single=3, multi=8
_CLOTH_ITEMS: List[Tuple[str, str, str, str, float, str]] = [
    ("a-gusset", "A", "22x25x10 cm", "Plain bag with side gusset", 30.0, "ABC"),
    ("b-8x10-good", "B", "8x10", "Good quality", 13.0, "ABC"),
    ("b-8x10-med", "B", "8x10", "Medium quality", 11.0, "ABC"),
    ("b-11x14-good", "B", "11x14", "Good quality", 16.0, "ABC"),
    ("b-11x14-med", "B", "11x14", "Medium quality", 13.0, "ABC"),
    ("b-14x16-good", "B", "14x16", "Good quality", 19.0, "ABC"),
    ("b-14x16-med", "B", "14x16", "Medium quality", 16.0, "ABC"),
    ("b-17x17-good", "B", "17x17", "Good quality", 22.0, "ABC"),
    ("b-17x17-med", "B", "17x17", "Medium quality", 19.0, "ABC"),
    ("c-14x16-180", "C", "14x16 (GSM)", "180 GSM", 30.0, "ABC"),
    ("c-14x16-220", "C", "14x16 (GSM)", "220 GSM", 45.0, "ABC"),
    ("c-14x16-300", "C", "14x16 (GSM)", "300 GSM", 60.0, "ABC"),
    ("d-4x4", "D", "4x4", "Plain bag", 12.0, "D"),
]

_PRINT_RATES: Dict[str, Dict[str, float]] = {
    "ABC": {"none": 0.0, "single": 5.0, "multi": 20.0},
    "D": {"none": 0.0, "single": 3.0, "multi": 8.0},
}


def _print_label(print_type: str, sides: int) -> str:
    if sides <= 0 or print_type == "none":
        return "No print (Plain)"
    kind = "Single colour" if print_type == "single" else "Multi colour"
    return f"{kind}, {sides} {'side' if sides == 1 else 'sides'}"


def get_cloth_meta(markup_per_bag: float = 0.0, buffer_per_bag: float = 0.0) -> Dict[str, Any]:
    """Return size choices and selling-only price list (NO cost prices, NO markup)."""
    mk = max(0.0, float(markup_per_bag or 0.0))
    buf = min(10.0, max(0.0, float(buffer_per_bag or 0.0)))

    seen_sizes: List[str] = []
    public_rows: List[Dict[str, Any]] = []
    for item_id, group, size_label, variant_label, cost_price, print_group in _CLOTH_ITEMS:
        if size_label not in seen_sizes:
            seen_sizes.append(size_label)
        rates = _PRINT_RATES[print_group]
        selling_base = round(cost_price + mk + buf, 2)
        public_rows.append(
            {
                "id": item_id,
                "group": group,
                "size": size_label,
                "variant": variant_label,
                "selling_price": selling_base,
                "single_colour_per_side": rates["single"],
                "multi_colour_per_side": rates["multi"],
                "min_qty": MIN_QTY,
            }
        )

    return {
        "sizes": seen_sizes,
        "preset_quantities": PRESET_QUANTITIES,
        "min_qty": MIN_QTY,
        "board_charge": BOARD_CHARGE,
        "courier_note": COURIER_NOTE,
        "buffer_per_bag": buf,
        "price_list": public_rows,
    }


def calculate_cloth_estimate(
    *,
    size: str,
    qty: int,
    variant_index: int = 0,
    print_type: str = "single",
    sides: int = 1,
    markup_per_bag: float = 0.0,
    buffer_per_bag: float = 0.0,
) -> Dict[str, Any]:
    """Compute cloth bag selling prices and totals strictly on the server."""
    mk = max(0.0, float(markup_per_bag or 0.0))
    buf = min(10.0, max(0.0, float(buffer_per_bag or 0.0)))
    qty_clean = max(0, int(qty or 0))
    ok_qty = qty_clean >= MIN_QTY

    pt = print_type.strip().lower()
    if pt not in ("none", "single", "multi"):
        pt = "none"
    sides_clean = 0 if pt == "none" else (2 if int(sides or 0) >= 2 else (1 if int(sides or 0) == 1 else 0))
    if sides_clean == 0:
        pt = "none"
    printed = pt != "none" and sides_clean > 0

    rows = [item for item in _CLOTH_ITEMS if item[2] == size]
    if not rows:
        rows = [_CLOTH_ITEMS[0]]
        size = rows[0][2]

    options: List[Dict[str, Any]] = []
    for idx, (item_id, group, size_label, variant_label, cost_price, print_group) in enumerate(rows):
        rates = _PRINT_RATES[print_group]
        print_per_side = rates[pt]
        print_per_bag = print_per_side * sides_clean
        bag_selling = round(cost_price + mk + buf, 2)
        unit_total = round(bag_selling + print_per_bag, 2)
        board = BOARD_CHARGE if printed else 0
        bags_subtotal = round(unit_total * qty_clean, 2)
        total = round(bags_subtotal + board, 2)
        options.append(
            {
                "index": idx,
                "id": item_id,
                "group": group,
                "size": size_label,
                "variant": variant_label,
                "bag_price": bag_selling,
                "print_per_side": print_per_side,
                "print_per_bag": print_per_bag,
                "unit_total": unit_total,
                "bags_subtotal": bags_subtotal,
                "board_charge": board,
                "total": total,
            }
        )

    sel_idx = variant_index if 0 <= variant_index < len(options) else 0
    selected = options[sel_idx]

    quote_text = ""
    if ok_qty and selected:
        p_label = _print_label(pt, sides_clean)
        lines = [
            f"Cloth bag {selected['size']}, {selected['variant']}, {p_label}",
            f"Bags: {format_int_in(qty_clean)} × {format_inr(selected['unit_total'])} = {format_inr(selected['bags_subtotal'])}",
        ]
        if selected["board_charge"]:
            lines.append(f"Board charge: {format_inr(selected['board_charge'])}")
        lines.append(f"Total: {format_inr(selected['total'])}")
        lines.append(COURIER_NOTE)
        quote_text = "Estimate\n" + "\n".join(lines)

    return {
        "size": size,
        "qty": qty_clean,
        "min_qty": MIN_QTY,
        "ok_qty": ok_qty,
        "print_type": pt,
        "sides": sides_clean,
        "printed": printed,
        "buffer_per_bag": buf,
        "board_charge_value": BOARD_CHARGE,
        "courier_note": COURIER_NOTE,
        "options": options,
        "selected": selected,
        "quote_text": quote_text,
    }
