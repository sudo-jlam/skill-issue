// The values skill-issue keeps in the session state, read by the band above the prompt box.
export type Bar = { step: number; total: number; label: string }
export type Run = { skills?: number; questions: number; used?: string[]; files?: number; target?: string }
// The finished prompt and what the buttons under it need
export type Ready = {
  text: string
  path: string
  name: string
  // Set for a prompt that runs in Claude Code
  folder?: string
  effort?: string
  model?: string
  isPlanMode?: boolean
  skill?: string
  plan?: { path: string; text: string }
  // The request names the app the prompt is for
  isAppNamed?: boolean
  // Its folder is not the one this session runs in
  isElsewhere?: boolean
  // From /cook: where the project stands, whether chapters are left after this one, whether the work
  // stops between two, and whether its text is a version that was never started
  cook?: { hasMore: boolean; hasStops: boolean; isStarted: boolean; isNew: boolean; chapter: number; chapters: number }
  // A plugin was installed for it: only a new session has it
  isNewOnly?: boolean
}
// The /cook that is running: its map, and its chapters for the line above the box
export type Dish = { title: string; map: string; next: string; chapters: { name: string; steps: { mark: ' ' | 'x' | '~' | '!'; name: string; kind: 'check' | 'look' | 'ask'; check: string }[] }[] }

declare module 'claude-code' {
  interface PluginState {
    'skill-issue': { bar: Bar | null; fill: number; run: Run; ready: Ready | null; dish: Dish | null; view: 'columns' | 'tree' }
  }
}
