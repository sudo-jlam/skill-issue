#!/bin/sh
# Open a new terminal window on a shell command: launch.sh <command>. Exit 1 when no terminal is found.
cmd=$1
if [ "$(uname)" = Darwin ]; then
  exec osascript -e 'on run a' -e 'tell app "Terminal" to do script item 1 of a' -e 'tell app "Terminal" to activate' -e 'end run' "$cmd"
fi
for t in "$TERMINAL" ghostty kitty alacritty foot wezterm konsole ptyxis gnome-terminal; do
  [ -n "$t" ] && command -v "$t" >/dev/null || continue
  case $t in *gnome-terminal | *ptyxis) sep=-- ;; *wezterm) sep='start --' ;; *kitty | *foot) sep= ;; *) sep=-e ;; esac
  # A unit of its own: the window outlives this session. When the command fails, a shell stays open with the error.
  # shellcheck disable=SC2086
  unit=skill-issue-$$-${t##*/}
  systemd-run --user --quiet --unit="$unit" ${CLAUDE_CONFIG_DIR:+"--setenv=CLAUDE_CONFIG_DIR=$CLAUDE_CONFIG_DIR"} "$t" $sep sh -lc "$cmd || exec ${SHELL:-sh}" || continue
  # A terminal that dies at once is no window: try the next one
  sleep 1
  systemctl --user is-failed --quiet "$unit" || exit 0
  systemctl --user reset-failed "$unit"
done
exit 1
