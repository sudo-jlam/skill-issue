from . import clock, store
from .messages import t


def listing(data):
    """Who to call: the tools that should have been back before today."""
    today = clock.today().isoformat()
    customers = {c["id"]: c for c in data["customers"]}
    lines = []
    for r in data["rentals"]:
        if r["back"] is None and r["due"] < today:
            c = customers[r["customer_id"]]
            tool = store.tool(data, r["tool_id"])
            lines.append(t("overdue", name=c["name"], phone=c["phone"], tool=tool["name"], due=r["due"]))
    return lines
