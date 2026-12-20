# Launch in herdr

`tab.new` without `--space` uses the space shown in the window, which may be another project's.

1. In `herdr-app ls`, find the space and the tab that hold terminal `$HC_TERMINAL_ID`, and that tab's position, counting from 1 as `tab.move --index` does. Not found: do not guess a space; launch as outside herdr (SKILL.md, Launch, "Otherwise") with `cd <folder> && claude -n "<Topic>" "$(cat <prompt file>)"`, and say in one line: "Not inside herdr: Claude starts in a new terminal window."

2. Make the tab in that space without changing what any window shows, move it right after this session's tab, then show it. `--folder` stays the prompt's folder, not the space's. `<tab>` is the `tab` field of the `tab.new` reply.

   ```sh
   herdr-app do tab.new --space <space> --focus false --name "<Topic>" --folder <folder> --argv '["claude"]' --task "$(cat <prompt file>)"
   herdr-app do tab.move --id <tab> --index <position + 1> && herdr-app do tab.select --id <tab>
   ```
