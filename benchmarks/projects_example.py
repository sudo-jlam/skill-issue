"""A tiny set to try projects.py for cents."""


def buttons(r):
    n = r.page("await page.goto(url); return await page.locator('button').count()")
    return n >= 1, f"{n} buttons"


TASKS = {
    "coin": dict(
        request="i want a tiny one page thing in the browser that flips a coin for me",
        facts="""
- The two sides are called Cat and Dog, not heads and tails.
- The page is dark blue with a yellow coin.
- It counts how many times each side came up, and the counts start at zero after a reload.
""",
        checks=[
            {"name": "there is a button", "how": buttons},
            {"name": "the sides are Cat and Dog", "how": "Flip about ten times. Passed when the results shown are Cat and Dog and nothing else."},
            {"name": "each side is counted", "how": "Flip five times. Passed when a count per side is shown and the two add up to five."},
        ],
        rubric="Rewards a coin that looks like one, one clear action, the colours the person asked for. Punishes a grey default page.",
        moment="a coin was just flipped and the result shows",
    ),
}
