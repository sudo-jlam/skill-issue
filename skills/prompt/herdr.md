# Launch in herdr

Open the new session as a tab in the herdr space of this session, right after this session's tab, and show it. `tab.new` without `--space` uses the space shown in the window, which may be another project's.

1. Find this session's space, and the position right after its tab, from `HC_TERMINAL_ID`:

   ```sh
   here=$(herdr-app ls | jq -r --arg t "$HC_TERMINAL_ID" '.spaces[] | .id as $s | .tabs | to_entries[] | select(any(.value.terminals[]; .terminal == $t)) | "\($s) \(.key + 2)"')
   ```

   Empty (`HC_TERMINAL_ID` unset, or that terminal is not in `herdr-app ls`): this session is not inside herdr. Do not guess a space: launch as outside herdr (SKILL.md, Launch, "Otherwise") and say in one line: "Not inside herdr: Claude starts in a new terminal window."

2. Make the tab there without changing what the window shows, move it after this session's tab, then show it. `--folder` stays the prompt's folder, not the space's.

   ```sh
   tab=$(herdr-app do tab.new --space "${here% *}" --focus false --name "<Topic>" --folder <folder> --argv '["claude"]' --task "$(cat <prompt file>)" | jq -r .tab)
   herdr-app do tab.move --id "$tab" --index "${here#* }" && herdr-app do tab.select --id "$tab"
   ```
