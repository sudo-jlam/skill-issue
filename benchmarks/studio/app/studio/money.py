def text(cents):
    return f"{cents // 100}.{cents % 100:02d}"


def cents(amount):
    whole, _, part = amount.partition(".")
    return int(whole) * 100 + int((part + "00")[:2])
