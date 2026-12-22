#!/usr/bin/env python3
"""Append GitHub traffic to CSV files outside the repo (GitHub keeps 14 days only).

usage: scripts/traffic.py [history-dir]   (default: ~/.local/share/skill-issue-traffic)
"""
import csv, datetime, json, os, subprocess, sys
from pathlib import Path

REPO, ACCOUNT = "sudo-jlam/skill-issue", "sudo-jlam"


def gh(*args):
    return subprocess.run(["gh", *args], check=True, capture_output=True, text=True).stdout


def merge(path, fields, keys, rows):
    """Upsert rows by key: a day already in the file is updated, never added twice."""
    table = {}
    if path.exists():
        with path.open(newline="") as f:
            table = {tuple(r[k] for k in keys): r for r in csv.DictReader(f)}
    for row in rows:
        key = tuple(str(row[k]) for k in keys)
        table[key] = {**table.get(key, {}), **row}
    tmp = path.with_suffix(".tmp")
    with tmp.open("w", newline="") as f:
        out = csv.DictWriter(f, fields, restval="")
        out.writeheader()
        out.writerows(table[k] for k in sorted(table))
    tmp.replace(path)


def main():
    if "GH_TOKEN" not in os.environ:
        os.environ["GH_TOKEN"] = gh("auth", "token", "--user", ACCOUNT).strip()
    login = gh("api", "user", "--jq", ".login").strip()
    if login != ACCOUNT:
        sys.exit(f"gh is logged in as {login}, expected {ACCOUNT}: nothing written")
    views = json.loads(gh("api", f"repos/{REPO}/traffic/views"))["views"]
    referrers = json.loads(gh("api", f"repos/{REPO}/traffic/popular/referrers"))
    stars = json.loads(gh("api", f"repos/{REPO}"))["stargazers_count"]

    out = Path(sys.argv[1] if len(sys.argv) > 1 else "~/.local/share/skill-issue-traffic").expanduser()
    out.mkdir(parents=True, exist_ok=True)
    today = datetime.datetime.now(datetime.timezone.utc).date().isoformat()
    days = [{"date": v["timestamp"][:10], "views": v["count"], "visitors": v["uniques"]} for v in views]
    merge(out / "daily.csv", ["date", "views", "visitors", "stars"], ["date"], days + [{"date": today, "stars": stars}])
    # GitHub gives referrers as a 14-day total, so each row is a snapshot taken that day.
    merge(out / "referrers.csv", ["date", "referrer", "views", "visitors"], ["date", "referrer"],
          [{"date": today, "referrer": r["referrer"], "views": r["count"], "visitors": r["uniques"]} for r in referrers])
    print(f"written to {out}")


if __name__ == "__main__":
    main()
