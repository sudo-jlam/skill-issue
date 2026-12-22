from datetime import date, datetime, timedelta

WEEK, WEEK_PRICE = 7, 5
SUNDAY = 6
DROP_BOX_HOUR = 10
SMALL_DAMAGE = 1000


def rent(tool, days):
    """A full week costs five days, and the days left over never cost more than another week."""
    if tool["category"] != "access":
        weeks, rest = divmod(days, WEEK)
        days = weeks * WEEK_PRICE + min(rest, WEEK_PRICE)
    return days * tool["day_cents"]


def late_days(due, back):
    """Days after the due day, without Sundays. A tool found in the drop box in the morning came the day before."""
    last = back.date() - timedelta(days=1) if back.hour < DROP_BOX_HOUR else back.date()
    day, count = date.fromisoformat(due), 0
    while day < last:
        day += timedelta(days=1)
        count += day.weekday() != SUNDAY
    return count


def late_fee(tool, rental):
    return late_days(rental["due"], datetime.fromisoformat(rental["back"])) * tool["day_cents"] * 3 // 2


def damage(customer, tool, cost):
    if cost < SMALL_DAMAGE:
        return 0
    return cost if customer["kind"] == "trade" else min(cost, tool["deposit_cents"])
