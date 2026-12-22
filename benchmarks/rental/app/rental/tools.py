from . import money, store
from .messages import t

CATEGORIES = ["machine", "electric", "garden", "access"]


def add(data, name, category, day_price, deposit):
    tool = store.add(data["tools"], name=name, category=category, day_cents=money.cents(day_price),
                     deposit_cents=money.cents(deposit), status="ok")
    store.log(data, "tool", f"{tool['id']} {name}")
    return t("tool_added", id=tool["id"], name=name)


def state(data, tool):
    """in, out, repair or sold. Only a tool that is in can go out."""
    if any(r["tool_id"] == tool["id"] and r["back"] is None for r in data["rentals"]):
        return "out"
    return "in" if tool["status"] == "ok" else tool["status"]


def require(data, tool, *states):
    now = state(data, tool)
    if now not in states:
        raise store.RentalError(t("not_possible", name=tool["name"], state=t("state_" + now)))


def set_status(data, tool_id, status, allowed):
    tool = store.tool(data, tool_id)
    require(data, tool, *allowed)
    tool["status"] = status
    store.log(data, "status", f"tool {tool_id}, {status}")
    return t("tool_status", name=tool["name"], state=t("state_" + state(data, tool)))


def repair(data, tool_id):
    return set_status(data, tool_id, "repair", ["in"])


def fixed(data, tool_id):
    return set_status(data, tool_id, "ok", ["repair"])


def sell(data, tool_id):
    return set_status(data, tool_id, "sold", ["in", "repair"])


def listing(data):
    return [
        t("tool_line", id=tool["id"], name=tool["name"], category=tool["category"], price=money.text(tool["day_cents"]),
          deposit=money.text(tool["deposit_cents"]), state=t("state_" + state(data, tool)))
        for tool in data["tools"]
    ]
