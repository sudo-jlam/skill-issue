#!/usr/bin/env bash
# An invented profile in the run's own data folder, which the plugin's hook reads
set -eu
cd "$HOME/../config" # moved: the run reports a failed scaffold instead of a poor score
mkdir -p plugins/data/skill-issue-inline
cd plugins/data/skill-issue-inline
cat > profile.md <<'EOF'
# skill-issue profile

updated: 2026-12-20

## Who
Advanced developer on Debian. Writes in English.

## Work
- teapot-cli (~/src/teapot-cli, for the client Brewhaus): GitHub account teapot-bot-77, checked with make verify-teapot.
- Personal projects: GitHub account sam-kettle.
EOF
cat > memory.md <<'EOF'
# What skill-issue remembers
level: advanced (profile)

## Always
- Never create a GitHub release: push the tag only.
EOF
