#!/usr/bin/env python3
"""Recompute every published number from the raw runs. usage: benchmarks/report.py RESULTS.jsonl"""
import json, random, statistics, sys
from collections import defaultdict

runs = [json.loads(line) for line in open(sys.argv[1])]
arms = [a for a in ("raw", "raw+check", "skill-issue") if any(r["arm"] == a for r in runs)]
tasks = list(dict.fromkeys(sorted(r["task"] for r in runs)))
cell = defaultdict(list)
for r in runs:
    cell[r["task"], r["arm"]].append(r)


def rate(arm, pick):
    """Mean over tasks of the pass rate, so each task weighs the same."""
    return statistics.mean(statistics.mean(r["pass"] for r in pick(cell[t, arm])) for t in tasks) * 100


rng = random.Random(1)
resample = lambda rs: rng.choices(rs, k=len(rs))
boot = [{a: rate(a, resample) for a in arms} for _ in range(5000)]


def interval(values):
    v = sorted(values)
    return f"{v[int(len(v) * 0.025)]:.0f} to {v[int(len(v) * 0.975)]:.0f}"


median = lambda rs, *keys: statistics.median(sum(r[k] for k in keys) for r in rs)
print(f"{len(runs)} runs, {len(tasks)} tasks, model {', '.join(sorted({r['model'] for r in runs}))}, total ${sum(r['usd'] + r['prompt_usd'] for r in runs):.2f}\n")
print("| Arm | Runs | All checks pass | 95% interval | Single checks passed | Median time | Median USD | Runs that asked first |\n|---|---|---|---|---|---|---|---|")
for a in arms:
    rs = [r for r in runs if r["arm"] == a]
    checks = [ok for r in rs for ok in r["checks"].values()]
    print(f"| {a} | {len(rs)} | {rate(a, lambda x: x):.1f}% | {interval(b[a] for b in boot)}% | {100 * statistics.mean(checks):.1f}% | "
          f"{median(rs, 'seconds', 'prompt_seconds'):.0f} s | {median(rs, 'usd', 'prompt_usd'):.3f} | {sum(r['replies'] > 0 for r in rs)} |")
print("\nDifference in points, with its 95% interval (an interval that includes 0 is noise):\n")
for a in arms[:-1]:
    b = arms[-1]
    print(f"- {b} minus {a}: {rate(b, lambda x: x) - rate(a, lambda x: x):+.1f} ({interval(x[b] - x[a] for x in boot)})")
print("\n| Task | " + " | ".join(arms) + " |\n|---|" + "---|" * len(arms))
for t in tasks:
    print(f"| {t} | " + " | ".join(f"{sum(r['pass'] for r in cell[t, a])}/{len(cell[t, a])}" for a in arms) + " |")
print("\n| Failed check | " + " | ".join(arms) + " |\n|---|" + "---|" * len(arms))
failed = defaultdict(lambda: defaultdict(int))
for r in runs:
    for name, ok in r["checks"].items():
        failed[r["task"], name][r["arm"]] += not ok
for (t, name), by in sorted(failed.items()):
    if sum(by.values()):
        print(f"| {t}: {name} | " + " | ".join(str(by[a]) for a in arms) + " |")
errors = [r for r in runs if r["error"]]
print(f"\nCrashes and timeouts, counted as they were graded: {len(errors)}")
for r in errors:
    print(f"- {r['task']}, {r['arm']}, run {r['run']}: {r['error'][:120]}")
