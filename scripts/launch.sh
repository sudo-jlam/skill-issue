#!/bin/sh
# Open a new terminal window on a shell command: launch.sh <command>. Exit 1 when no terminal is found.
cmd=$1
if [ "$(uname)" = Darwin ]; then
  exec osascript -e 'on run a' -e 'tell app "Terminal" to do script item 1 of a' -e 'tell app "Terminal" to activate' -e 'end run' "$cmd"
fi
for t in "$TERMINAL" ghostty kitty alacritty foot wezterm konsole gnome-terminal; do
  [ -n "$t" ] && command -v "$t" >/dev/null || continue
  case $t in *gnome-terminal) sep=-- ;; *wezterm) sep='start --' ;; *kitty | *foot) sep= ;; *) sep=-e ;; esac
  # A unit of its own: the window outlives this session. When the command fails, a shell stays open with the error.
  # shellcheck disable=SC2086
  systemd-run --user --quiet --collect "$t" $sep sh -lc "$cmd || exec ${SHELL:-sh}" && exit 0
done
exit 1
