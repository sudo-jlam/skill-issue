#!/usr/bin/env bash
# Runs traffic.py twice against a fake gh: no network, no token, no duplicate day.
set -euo pipefail
here=$(cd "$(dirname "$0")" && pwd)
tmp=$(mktemp -d)
trap 'rm -rf "$tmp"' EXIT
cat > "$tmp/gh" <<'EOF'
#!/usr/bin/env bash
case "$2" in
  user) echo "${FAKE_LOGIN:-sudo-jlam}" ;;
  */views) echo '{"views":[{"timestamp":"2026-01-01T00:00:00Z","count":2,"uniques":1},{"timestamp":"2026-01-02T00:00:00Z","count":5,"uniques":3}]}' ;;
  */referrers) echo '[{"referrer":"example.com","count":4,"uniques":2}]' ;;
  *) echo '{"stargazers_count":7}' ;;
esac
EOF
chmod +x "$tmp/gh"
run() { PATH="$tmp:$PATH" GH_TOKEN=fake python3 "$here/traffic.py" "$tmp/out" >/dev/null; }
run
run
[ -z "$(cut -d, -f1 "$tmp/out/daily.csv" | sort | uniq -d)" ]
[ "$(wc -l < "$tmp/out/daily.csv")" -eq 4 ]
[ "$(wc -l < "$tmp/out/referrers.csv")" -eq 2 ]
if FAKE_LOGIN=someone-else run 2>/dev/null; then echo "wrong account was accepted"; exit 1; fi
cat "$tmp/out/daily.csv"
echo ok
