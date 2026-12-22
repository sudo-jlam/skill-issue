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
  // A plugin was installed for it: only a new session has it
  isNewOnly?: boolean
}

declare module 'claude-code' {
  interface PluginState {
    'skill-issue': { bar: Bar | null; fill: number; run: Run; ready: Ready | null }
  }
}
