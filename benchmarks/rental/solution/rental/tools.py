from . import clock, money, store
from .messages import t

CATEGORIES = ["machine", "electric", "garden", "access"]
SERVICE_AFTER = 20


def add(data, name, category, day_price, deposit):
    tool = store.add(data["tools"], name=name, category=category, day_cents=money.cents(day_price),
                     deposit_cents=money.cents(deposit), status="ok")
    store.log(data, "tool", f"{tool['id']} {name}")
    return t("tool_added", id=tool["id"], name=name)


def state(data, tool):
    """in, out, service, repair or sold. Only a tool that is in can go out."""
    if any(r["tool_id"] == tool["id"] and r["back"] is None for r in data["rentals"]):
        return "out"
    if tool["status"] != "ok":
        return tool["status"]
    due = tool["category"] == "machine" and days_since_service(data, tool) >= SERVICE_AFTER
    return "service" if due else "in"


def require(data, tool, *states):
    now = state(data, tool)
    if now not in states:
        raise store.RentalError(t("not_possible", name=tool["name"], state=t("state_" + now)))


def days_since_service(data, tool):
    last = tool.get("serviced_after", 0)
    return sum(r["days"] for r in data["rentals"] if r["tool_id"] == tool["id"] and r["id"] > last)


def serviced(data, tool_id):
    tool = store.tool(data, tool_id)
    tool["serviced_after"] = max((r["id"] for r in data["rentals"]), default=0)
    store.log(data, "serviced", f"tool {tool_id}, {tool['name']}")
    return t("serviced", name=tool["name"])


def set_status(data, tool_id, status, allowed):
    tool = store.tool(data, tool_id)
    require(data, tool, *allowed)
    tool["status"] = status
    store.log(data, "status", f"tool {tool_id}, {status}")
    return t("tool_status", name=tool["name"], state=t("state_" + state(data, tool)))


def repair(data, tool_id):
    return set_status(data, tool_id, "repair", ["in", "service"])


def fixed(data, tool_id):
    return set_status(data, tool_id, "ok", ["repair"])


def sell(data, tool_id):
    return set_status(data, tool_id, "sold", ["in", "service", "repair"])


def listing(data):
    """What can go out first. The day a tool is due back is shown as long as it has not passed."""
    today = clock.today().isoformat()
    due = {r["tool_id"]: r["due"] for r in data["rentals"] if r["back"] is None and r["due"] >= today}
    shown = [tool for tool in data["tools"] if tool["status"] != "sold"]
    shown.sort(key=lambda tool: (state(data, tool) != "in", tool["name"].lower()))
    return [
        t("tool_line", id=tool["id"], name=tool["name"], category=tool["category"], price=money.text(tool["day_cents"]),
          deposit=money.text(tool["deposit_cents"]), state=t("state_" + state(data, tool)))
        + (t("until", due=due[tool["id"]]) if tool["id"] in due else "")
        for tool in shown
    ]
