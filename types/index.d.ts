// The values skill-issue keeps in the session state, read by its progress band.
export type Bar = { step: number; total: number; label: string }
export type Run = { skills?: number; questions: number; used?: string[]; files?: number; target?: string }

declare module 'claude-code' {
  interface PluginState {
    'skill-issue': { bar: Bar | null; fill: number; run: Run }
  }
}
